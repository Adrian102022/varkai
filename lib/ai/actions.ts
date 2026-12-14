"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership, type WorkspacePath } from "@/lib/businesses/server";
import { agreementUrl, cents, decimal, divideSchedule, frequencies, maxInstallments, type ScheduleKind } from "@/lib/domain/agreements/rules";
import { prepareAgreement, prepareAgreementPayment } from "@/lib/domain/agreements/prepare";
import { listAgreements, readAgreement, readAgreementZone, readInstallments } from "@/lib/domain/agreements/store";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { checkoutUrl, decimalFromCents, lineSubtotal, toCents } from "@/lib/domain/checkout/rules";
import { customerUrl, isCustomerId } from "@/lib/domain/customers/rules";
import { debtUrl, paymentMethods, textValue } from "@/lib/domain/debts/rules";
import { readDebt, readReversiblePayment } from "@/lib/domain/debts/store";
import { peyConcept } from "@/lib/integrations/pey/client";
import { parseVerifyForm } from "@/lib/payments/form";
import { parsePayPresentation } from "@/lib/payments/presentation";
import { issueCodiQrForConfirmedDraft } from "@/lib/payments/codi-issue";
import { peyLiveState, readPeyCheckoutStatus } from "@/lib/payments/pey-server";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { qrDeadline } from "@/lib/payments/refresh";
import { buildSmartCollectPrepared, validateSmartCollect } from "@/lib/payments/smart-collect-rules";
import { readAiCheckoutDraft } from "./checkout";
import type { AssistantContext, OfferKind, Prepared, Reply, Slots } from "./contracts";
import { mexicoDay } from "./language";
import { offerRisk } from "./risk";
import { executeIntelligenceTurn } from "./turn-runner";

type Turn = { actor: string; session: string; turn: number; slots: Slots };
type Confirmed = { kind: OfferKind; id: string; debt?: string | null; method?: string | null; action?: string; replayed?: boolean };
const baseError: Reply = { error: true, message: "No pude completar la solicitud. Intenta de nuevo." };
const outOfScope: Reply = { error: true, reopen: true, message: "La conversación cambió de negocio o venció. Abre una conversación nueva." };
const workspacePaths = new Set(["/app", "/app/clientes", "/app/adeudos", "/app/acuerdos", "/app/cobros", "/app/inteligencia", "/app/negocio", "/app/acerca-de"]);

async function authorize(business: string) {
  const { supabase, user } = await requireWorkspaceUser("/app/inteligencia", AbortSignal.timeout(12_000));
  const memberships = await readMemberships(supabase, user.id);
  return { supabase, user, active: isCustomerId(business) && memberships.data ? resolveActiveMembership(memberships.data, business) : undefined };
}

function proposalFrom(prepared: Prepared, data: unknown) {
  const offer = data as { id?: string; expiresAt?: string; digest?: string; risk?: string } | null;
  if (!offer || !isCustomerId(offer.id) || typeof offer.expiresAt !== "string" || !/^[0-9a-f]{64}$/.test(offer.digest ?? "")
    || offer.risk !== offerRisk[prepared.kind]) return undefined;
  return { ...prepared.card, id: offer.id, expiresAt: offer.expiresAt, digest: offer.digest as string,
    kind: prepared.kind, risk: offer.risk as "medium" | "high" };
}

export async function openConversation(business: string): Promise<{ scope?: string; error?: string }> {
  const access = await authorize(business);
  if (!access.active) return { error: "No podemos abrir el asistente para este negocio." };
  const result = await access.supabase.rpc("ai_open_workspace", { p_business: business });
  return result.error || !isCustomerId(result.data)
    ? { error: "No se pudo iniciar la conversación. Vuelve a intentar." } : { scope: result.data };
}

export async function switchWorkspaceBusiness(path: WorkspacePath, previous: string, form: FormData) {
  if (!workspacePaths.has(path)) redirect("/app");
  const { supabase, user } = await requireWorkspaceUser(path);
  const selected = form.get("negocio");
  const memberships = await readMemberships(supabase, user.id);
  if (!isCustomerId(selected) || !memberships.data || !resolveActiveMembership(memberships.data, selected)) redirect("/app");
  if (selected !== previous) await supabase.rpc("ai_open_workspace", { p_business: selected });
  redirect(path + "?" + new URLSearchParams({ negocio: selected }));
}

export async function interpretTurn(business: string, scope: string, instruction: string, context?: AssistantContext): Promise<Reply> {
  const { reply } = await executeIntelligenceTurn(business, scope, instruction, context);
  return reply;
}

export async function requestAgreementReview(business: string, form: FormData): Promise<{ reply: Reply; scope?: string }> {
  const { supabase, user } = await requireWorkspaceUser("/app/acuerdos", AbortSignal.timeout(12_000));
  const memberships = await readMemberships(supabase, user.id);
  if (!isCustomerId(business) || !memberships.data || !resolveActiveMembership(memberships.data, business)) return { reply: outOfScope };
  const field = (key: string) => textValue(form, key);
  const action = field("operation");
  const debtId = field("debt");
  const agreementId = field("agreement");
  if (!isCustomerId(debtId) || (action !== "create" && (!isCustomerId(agreementId) || !["reschedule", "cancel", "payment"].includes(action)))) {
    return { reply: { error: true, message: "Elige un adeudo y un acuerdo disponibles para esta operación." } };
  }
  const [debt, zone, agreements] = await Promise.all([
    readDebt(supabase, business, debtId), readAgreementZone(supabase, business), action === "create"
      ? listAgreements(supabase, business, { debt: debtId, mode: "active", size: 1 }) : readAgreement(supabase, business, agreementId),
  ]);
  if (debt.error || !debt.data || zone.error || !zone.data || agreements.error) return { reply: baseError };
  const current = Array.isArray(agreements.data) ? agreements.data[0] : agreements.data ?? undefined;
  let draft;
  if (action === "payment") draft = prepareAgreementPayment(debt.data, current, field("amount"), field("method"));
  else {
    const kind: ScheduleKind = field("kind") === "plan" ? "plan" : "promise";
    const frequency = frequencies.find(item => item === field("frequency"));
    const dates = form.getAll("due");
    const amounts = form.getAll("amount");
    let schedule;
    if (action === "cancel") {
      const installments = await readInstallments(supabase, business, agreementId);
      if (installments.error || !installments.data) return { reply: baseError };
      schedule = installments.data.flatMap(({ due_on, amount, paid }) => cents(amount) > cents(paid)
        ? [{ due: due_on, amount: decimal(cents(amount) - cents(paid)) }] : []);
    } else if (kind === "plan" && frequency && frequency !== "custom") {
      schedule = divideSchedule(field("amount"), field("due"), Number(field("count")), frequency);
    } else {
      schedule = dates.length === amounts.length && dates.length <= maxInstallments
        ? dates.map((due, index) => ({ due: String(due), amount: String(amounts[index]) })) : [];
    }
    draft = prepareAgreement({ action: action as "create" | "reschedule" | "cancel", debt: debt.data, agreement: current,
      kind, schedule, notes: field("notes"), today: mexicoDay(new Date(), zone.data.agreement_time_zone) });
  }
  if (!draft.prepared) return { reply: { error: true, message: draft.error ?? baseError.message } };
  return saveManualReview(supabase, user.id, business, { customer: debt.data.client_id, debt: debtId }, draft.prepared);
}

export async function requestReversalReview(business: string, debtId: string, paymentId: string, form: FormData): Promise<{ reply: Reply; scope?: string }> {
  const reason = textValue(form, "reason");
  if (!isCustomerId(business) || !isCustomerId(debtId) || !isCustomerId(paymentId) || !reason || [...reason].length > 500) {
    return { reply: { error: true, message: "Escribe un motivo de hasta 500 caracteres." } };
  }
  const { supabase, user } = await requireWorkspaceUser("/app/adeudos", AbortSignal.timeout(12_000));
  const [memberships, debt, payment] = await Promise.all([
    readMemberships(supabase, user.id), readDebt(supabase, business, debtId),
    readReversiblePayment(supabase, business, debtId, paymentId),
  ]);
  const active = memberships.data && resolveActiveMembership(memberships.data, business);
  if (!active || active.role === "staff" || !debt.data || !payment.data) {
    return { reply: { error: true, message: "Este abono manual ya no está disponible para revertir." } };
  }
  const { client_id: customer, client_name: name, concept, pending_amount: balance } = debt.data;
  const { amount, payment_method } = payment.data;
  const prepared: Prepared = {
    kind: "reversal", payload: { debt: debtId, payment: paymentId, balance, amount, reason },
    card: { title: "Revertir abono manual", customer: name, concept, amount, method: paymentMethods[payment_method],
      current: balance, estimate: decimal(cents(balance) + cents(amount)), details: reason },
  };
  return saveManualReview(supabase, user.id, business, { customer, debt: debtId }, prepared);
}

export async function requestSmartCollectReview(
  business: string,
  form: FormData,
): Promise<{ reply: Reply; scope?: string; pendingPaymentId?: string }> {
  if (!isCustomerId(business)) return { reply: outOfScope };
  const { supabase, user } = await requireWorkspaceUser("/app/cobros", AbortSignal.timeout(12_000));
  const memberships = await readMemberships(supabase, user.id);
  const active = memberships.data ? resolveActiveMembership(memberships.data, business) : undefined;
  if (!active) return { reply: outOfScope };

  const simulation = await localSimulationAvailable();
  const peyStatus = simulation ? null : await readPeyCheckoutStatus(business);
  if (!simulation && !peyStatus?.available) {
    return { reply: { error: true, message: peyStatus?.notice ?? "CoDi no está disponible en este momento." } };
  }
  const pilotMaxAmount = !simulation ? (() => {
    const live = peyLiveState();
    return live.enabled ? live.config.maxAmount : null;
  })() : null;

  const mode = textValue(form, "collect_mode") === "debt" ? "debt" : "independent";
  const customerId = textValue(form, "client");
  const debtId = textValue(form, "debt");
  const amount = textValue(form, "amount");
  const concept = textValue(form, "concept");
  const confirmReplacePending = textValue(form, "confirm_replace_pending") === "1";

  const [customerRes, debtRes] = await Promise.all([
    isCustomerId(customerId)
      ? supabase.from("customers").select("id,name,contact").eq("business_id", business).eq("id", customerId).maybeSingle()
      : null,
    mode === "debt" && isCustomerId(debtId) ? readDebt(supabase, business, debtId) : null,
  ]);
  if (customerRes?.error || debtRes?.error) return { reply: baseError };

  const customer = customerRes?.data ?? null;
  const debt = debtRes?.data ?? null;
  const validation = validateSmartCollect(
    { mode, customerId, debtId, amount, concept, pilotMaxAmount },
    customer,
    debt,
  );
  if ("error" in validation) return { reply: { error: true, message: validation.error } };

  if (validation.data.mode === "debt" && validation.data.debtId && !confirmReplacePending) {
    const existing = await supabase
      .from("payment_requests")
      .select("id,state,expires_at")
      .eq("business_id", business)
      .eq("debt_id", validation.data.debtId)
      .in("state", ["pending", "processing"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing.error) return { reply: baseError };
    if (existing.data) {
      const attempt = await supabase
        .from("pey_qr_attempts")
        .select("status,finished_at,expiration_seconds")
        .eq("business_id", business)
        .eq("request_id", existing.data.id)
        .maybeSingle();
      if (attempt.error) return { reply: baseError };
      const providerDeadline = attempt.data
        ? qrDeadline(attempt.data.finished_at, attempt.data.expiration_seconds)
        : null;
      const deadline = Math.min(Date.parse(existing.data.expires_at), providerDeadline ?? Infinity);
      const isOpen = existing.data.state === "processing"
        || (Number.isFinite(deadline) && Date.now() < deadline);
      if (isOpen && (!attempt.data || attempt.data.status === "created" || attempt.data.status === "started")) {
        return {
          reply: {
            error: true,
            message: "Ya existe un QR CoDi pendiente para este adeudo. Revísalo antes de generar otro.",
            link: { href: checkoutUrl(business, { pago: existing.data.id }), label: "Ver QR pendiente" },
          },
          pendingPaymentId: existing.data.id,
        };
      }
    }
  }

  const customerName = debt?.client_name ?? customer?.name;
  const prepared = buildSmartCollectPrepared(validation.data, customerName, debt?.concept);
  const slots: Slots = {
    ...(validation.data.customerId ? { customer: validation.data.customerId } : {}),
    ...(validation.data.debtId ? { debt: validation.data.debtId } : {}),
  };
  return saveManualReview(supabase, user.id, business, slots, prepared);
}

export async function requestTraditionalCodiReview(business: string, form: FormData): Promise<{ reply: Reply; scope?: string }> {
  if (!isCustomerId(business)) return { reply: outOfScope };
  const { supabase, user, active } = await authorize(business);
  if (!active) return { reply: outOfScope };

  const parsed = parseVerifyForm(form);
  const presentation = parsePayPresentation(form);
  if ("error" in parsed) return { reply: { error: true, message: parsed.error } };
  if ("error" in presentation || presentation.data.channel !== "qr") return { reply: baseError };
  const { request, items, client, debt, debtAmount, notes, totalCents } = parsed.data;
  if (totalCents <= BigInt(0) || totalCents > BigInt("99999999999999")) return { reply: baseError };
  const simulation = await localSimulationAvailable();
  const concept = simulation ? presentation.data.concept : peyConcept(presentation.data.concept);
  if (presentation.data.concept && !concept) return { reply: { error: true, message: "Usa letras o números en el concepto CoDi." } };
  if (!simulation) {
    const status = await readPeyCheckoutStatus(business);
    if (!status.available) return { reply: { error: true, message: status.notice ?? "CoDi no está disponible." } };
    const live = peyLiveState();
    if (!live.enabled || totalCents > cents(live.config.maxAmount)) {
      return { reply: { error: true, message: "El importe supera el límite disponible para este cobro CoDi." } };
    }
  }

  const owed = debt ? await readDebt(supabase, business, debt) : null;
  if (owed && (owed.error || !owed.data || !debtAmount || cents(debtAmount) > cents(owed.data.pending_amount)
    || (client && client !== owed.data.client_id))) return { reply: { error: true, message: "Revisa el adeudo y su saldo." } };
  const customerId = owed?.data?.client_id ?? client;
  const customer = customerId ? await supabase.from("customers").select("name")
    .eq("business_id", business).eq("id", customerId).maybeSingle() : null;
  if (customer && (customer.error || !customer.data)) return { reply: { error: true, message: "El cliente no está disponible." } };

  const manualItems = JSON.stringify(items);
  const amount = decimalFromCents(totalCents);
  const payload: Record<string, string> = { method: "codi", amount, concept, manualItems, manualNotes: notes, manualRequest: request };
  if (customerId) payload.customer = customerId;
  if (debt && debtAmount && owed?.data) {
    Object.assign(payload, { debt, allocation: debtAmount, balance: owed.data.pending_amount });
    if (!items.length) payload.debtOnly = "true";
  }
  // El resumen y el envío usan las mismas partidas persistidas en la propuesta.
  const breakdown = items.map(item => ({ label: item.concept || "Partida sin concepto", amount: decimalFromCents(lineSubtotal(item)!) }));
  if (debtAmount && owed?.data) breakdown.push({ label: "Al adeudo · " + owed.data.concept, amount: debtAmount });
  return saveManualReview(supabase, user.id, business, { customer: customerId || undefined, debt: debt || undefined }, {
    kind: "checkout", payload, card: {
      title: debt && items.length ? "Preparar cobro compuesto" : "Preparar solicitud CoDi",
      customer: customer?.data?.name, concept: concept || "Sin concepto", amount, method: "CoDi · QR", breakdown,
      current: owed?.data?.pending_amount,
      estimate: owed?.data && debtAmount ? decimalFromCents(cents(owed.data.pending_amount) - (toCents(debtAmount) ?? BigInt(0))) : undefined,
      details: notes || undefined,
    },
  });
}

async function saveManualReview(
  supabase: Awaited<ReturnType<typeof requireWorkspaceUser>>["supabase"],
  actor: string, business: string, slots: Slots, prepared: Prepared,
): Promise<{ reply: Reply; scope?: string }> {
  const admin = createSupabaseAdmin();
  if (!admin) return { reply: baseError };
  const opened = await supabase.rpc("ai_open_workspace", { p_business: business });
  const scope = opened.data as unknown;
  if (opened.error || !isCustomerId(scope)) return { reply: baseError };
  const started = await supabase.rpc("ai_take_turn", { p_business: business, p_scope: scope });
  if (started.error?.code === "PT429") return { reply: { error: true, message: "Espera un minuto antes de preparar otra propuesta." } };
  const turn = started.data as Turn | null;
  if (started.error || !turn || turn.actor !== actor || !isCustomerId(turn.session)) return { reply: baseError };
  const saved = await admin.rpc("ai_complete_turn", {
    p_business: business, p_actor: actor, p_session: turn.session, p_scope: scope, p_turn: turn.turn,
    p_slots: slots, p_kind: prepared.kind, p_payload: prepared.payload,
  });
  const offer = saved.error ? undefined : proposalFrom(prepared, saved.data);
  return offer ? { reply: { offer, message: "Revisa el detalle antes de autorizar." }, scope } : { reply: baseError };
}

/** Única autorización: el botón de VARK Confirm envía la propuesta y la huella de la versión mostrada. */
export async function confirmOffer(business: string, scope: string, offer: string, digest: string): Promise<Reply> {
  if (!isCustomerId(scope) || !isCustomerId(offer) || typeof digest !== "string" || !/^[0-9a-f]{64}$/.test(digest)) return outOfScope;
  const { supabase, active } = await authorize(business);
  if (!active) return outOfScope;
  const result = await supabase.rpc("ai_confirm_reviewed", { p_business: business, p_scope: scope, p_offer: offer, p_digest: digest });
  if (result.error?.code === "PT410") return { error: true, message: "La propuesta venció o se canceló. Vuelve a pedirla para revisar los datos actuales." };
  if (result.error?.message === "Another payment agreement is open") {
    return { error: true, message: "El abono cubrió un acuerdo anterior y ya hay otro abierto. Revisa el acuerdo abierto antes de revertir." };
  }
  if (result.error?.code === "PT409") return { error: true, message: "La propuesta, el saldo o la conversación cambiaron. Vuelve a pedirla." };
  if (result.error?.code === "42501") return { error: true, message: "Esta propuesta ya no está disponible para tu sesión." };
  const outcome = result.data as Confirmed | null;
  if (result.error || !outcome || !isCustomerId(outcome.id)) return baseError;
  for (const path of ["/app", "/app/clientes", "/app/adeudos", "/app/acuerdos", "/app/cobros"]) revalidatePath(path);
  const again = outcome.replayed ? " Ya estaba autorizada; no se ejecutó de nuevo." : "";
  switch (outcome.kind) {
    case "customer": return { message: "Cliente registrado." + again, link: { href: customerUrl(business, { vista: "detalle", cliente: outcome.id }), label: "Abrir ficha" } };
    case "debt": return { message: "Adeudo registrado." + again, link: { href: debtUrl(business, { folio: outcome.id }), label: "Ver adeudo" } };
    case "payment": return { message: "Abono manual registrado." + again, link: { href: debtUrl(business, { folio: outcome.debt ?? "" }), label: "Ver saldo actualizado" } };
    case "reversal": return { message: "Abono revertido. Se actualizó el saldo." + again, link: { href: debtUrl(business, { folio: outcome.debt ?? "" }), label: "Ver saldo actualizado" } };
    case "agreement": return { message: (outcome.action === "cancel" ? "Acuerdo cancelado. El historial se conserva."
      : outcome.action === "reschedule" ? "Acuerdo reprogramado." : "Acuerdo registrado.") + again,
      link: { href: agreementUrl(business, { acuerdo: outcome.id }), label: "Ver acuerdo" } };
    case "checkout": {
      if (outcome.method !== "codi") {
        return {
          message: "El cobro está preparado. Continúa en Cobros para registrarlo." + again,
          link: { href: checkoutUrl(business, { borrador: outcome.id }), label: "Abrir borrador en Cobros" },
        };
      }
      const draft = await readAiCheckoutDraft(supabase, business, outcome.id);
      if (!draft) {
        return {
          error: true,
          message: "El borrador venció o el saldo cambió antes de generar el QR. Prepara la solicitud de nuevo.",
          link: { href: checkoutUrl(business), label: "Ir a Cobros" },
        };
      }
      const issued = await issueCodiQrForConfirmedDraft(business, outcome.id, draft);
      if (issued.error || !issued.href || issued.qrStatus === "failed") {
        return {
          error: true,
          message: issued.error ?? "No se pudo generar el QR CoDi en el proveedor. Puedes reintentar o continuar en Cobros sin duplicar solicitudes.",
          link: {
            href: issued.href ?? (draft.manualItems === undefined ? checkoutUrl(business, { borrador: outcome.id }) : checkoutUrl(business)),
            label: issued.href ? "Revisar estado en Cobros" : "Volver a Cobros",
          },
        };
      }
      revalidatePath("/app/cobros");
      revalidatePath("/app");
      return {
        message: "Solicitud CoDi confirmada. Abriendo código QR…" + again,
        redirectTo: issued.href,
        link: { href: issued.href, label: "Ver QR CoDi" },
        ...(issued.qrStatus === "created" ? { audioPhraseId: "codi_qr_generated" as const } : {}),
      };
    }
    default: return baseError;
  }
}

export async function cancelOffer(business: string, scope: string, offer: string): Promise<Reply> {
  if (!isCustomerId(scope) || !isCustomerId(offer)) return outOfScope;
  const { supabase, active } = await authorize(business);
  if (!active) return outOfScope;
  const result = await supabase.rpc("ai_cancel_proposal", { p_business: business, p_scope: scope, p_offer: offer });
  if (result.error?.code === "PT409" || result.error?.code === "42501") return outOfScope;
  if (result.error) return baseError;
  return { message: "Propuesta cancelada. No se registró nada." };
}
