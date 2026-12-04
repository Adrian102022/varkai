"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership, type WorkspacePath } from "@/lib/businesses/server";
import { agreementUrl, cents, decimal, divideSchedule, frequencies, maxInstallments, type ScheduleKind } from "@/lib/domain/agreements/rules";
import { prepareAgreement, prepareAgreementPayment } from "@/lib/domain/agreements/prepare";
import { listAgreements, readAgreement, readAgreementZone, readInstallments } from "@/lib/domain/agreements/store";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readCustomer } from "@/lib/domain/customers/store";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { customerUrl, isCustomerId } from "@/lib/domain/customers/rules";
import { debtUrl, paymentMethods, textValue } from "@/lib/domain/debts/rules";
import { readDebt, readReversiblePayment } from "@/lib/domain/debts/store";
import { issueCodiQrForConfirmedDraft } from "@/lib/payments/codi-issue";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { readAiCheckoutDraft } from "./checkout";
import type { AssistantContext, OfferKind, Prepared, Reply, Slots } from "./contracts";
import { parseAssistantContext } from "./context";
import { appendConversationTurns, composeGroundedGlmReply, interpretWithGlmBrain } from "./glm-brain";
import { maxInstruction, mexicoDay, operations, resolveContextualFollowup, type Operation } from "./language";
import { classifyRisk, offerRisk } from "./risk";
import { runTool } from "./tools";

type Turn = { actor: string; session: string; turn: number; slots: Slots };
type Confirmed = { kind: OfferKind; id: string; debt?: string | null; method?: string | null; action?: string; replayed?: boolean };
const baseError: Reply = { error: true, message: "No pude completar la solicitud. Intenta de nuevo." };
const blockedReply: Reply = { blocked: true, message: "VARK bloqueó esta instrucción. No ejecuta operaciones prohibidas, cambios de privilegios " +
  "ni autorizaciones por texto o voz. Las operaciones se autorizan solo desde VARK Confirm." };
const outOfScope: Reply = { error: true, reopen: true, message: "La conversación cambió de negocio o venció. Abre una conversación nueva." };
const workspacePaths = new Set(["/app", "/app/clientes", "/app/adeudos", "/app/acuerdos", "/app/cobros", "/app/inteligencia", "/app/negocio"]);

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
  if (!isCustomerId(scope) || typeof instruction !== "string" || !instruction.trim() || instruction.length > maxInstruction) {
    return { error: true, message: "Escribe una instrucción de hasta 500 caracteres." };
  }
  const routeContext = parseAssistantContext(context);
  const { supabase, user, active } = await authorize(business);
  if (!active) return outOfScope;
  const server = createSupabaseAdmin();
  if (!server) return { error: true, message: "Intelligence requiere la configuración administrativa de Supabase en el servidor." };
  const started = await supabase.rpc("ai_take_turn", { p_business: business, p_scope: scope });
  if (started.error?.code === "PT429") return { error: true, message: "Llegaste al límite de consultas. Espera un minuto e intenta de nuevo." };
  if (started.error?.code === "PT409") return outOfScope;
  const turn = started.data as Turn | null;
  if (started.error || !turn || turn.actor !== user.id || !isCustomerId(turn.session)) return baseError;
  const zone = await readAgreementZone(supabase, business);
  const day = mexicoDay(new Date(), zone.data?.agreement_time_zone);
  const simulation = localVerifyEnabled();
  const activeCustomerRes = turn.slots.customer
    ? await readCustomer(supabase, business, turn.slots.customer)
    : null;
  const activeCustomerName = activeCustomerRes?.data?.name
    ?? turn.slots.pending?.customer
    ?? turn.slots.review?.customer;

  let brainResult;
  try {
    brainResult = await interpretWithGlmBrain({
      instruction,
      day,
      section: routeContext?.section,
      activeCustomerName,
      slots: turn.slots,
      simulation,
    });
    if (brainResult.budgetExhausted) {
      await server.rpc("ai_complete_turn", {
        p_business: business,
        p_actor: user.id,
        p_session: turn.session,
        p_scope: scope,
        p_turn: turn.turn,
        p_slots: turn.slots,
        p_kind: null,
        p_payload: null,
      });
      console.info("[intelligence] glm unavailable", brainResult.telemetry);
      return {
        error: true,
        message: "El servicio inteligente alcanzó su límite autorizado y no está disponible por ahora. No se realizó ninguna operación.",
      };
    }
    if (brainResult.telemetry.mode === "fallback" && (turn.slots.selection || brainResult.plan.kind === "unsupported")) {
      brainResult = {
        ...brainResult,
        plan: resolveContextualFollowup(instruction, day, turn.slots),
      };
    }
  } catch {
    return { error: true, message: "El intérprete no está disponible. Tu instrucción no se ejecutó." };
  }

  const plan = brainResult.plan;
  const readOnlyOps = new Set<Operation>(operations.filter(op => !["customers", "debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"].includes(op)));

  try {
    const { reply: rawReply, slots, prepared } = await runTool(
      { supabase, business, day, slots: turn.slots, section: routeContext?.section },
      plan,
    );
    if (prepared && offerRisk[prepared.kind] !== classifyRisk(plan, turn.slots)) return baseError;

    let reply = rawReply;
    if (!prepared && !rawReply.error && !rawReply.blocked && !rawReply.choose
      && plan.kind === "intent" && readOnlyOps.has(plan.intent.operation)
      && brainResult.telemetry.mode === "glm") {
      const composed = await composeGroundedGlmReply({
        instruction,
        reply: rawReply,
        turns: turn.slots.turns ?? [],
        simulation,
        hasPendingDraft: Boolean(slots.pending || slots.review),
      });
      reply = { ...rawReply, message: composed.message };
    }

    const opTag = plan.kind === "intent" ? plan.intent.operation : plan.kind;
    const nextSlots = appendConversationTurns(slots, instruction, reply.message, opTag);
    const saved = await server.rpc("ai_complete_turn", {
      p_business: business, p_actor: user.id, p_session: turn.session, p_scope: scope,
      p_turn: turn.turn, p_slots: nextSlots, p_kind: prepared?.kind ?? null, p_payload: prepared?.payload ?? null,
    });
    if (saved.error?.code === "PT409") return outOfScope;
    if (saved.error) return baseError;
    console.info("[intelligence] glm turn", {
      mode: brainResult.telemetry.mode,
      op: opTag,
      ms: brainResult.telemetry.ms ?? null,
      cost: brainResult.telemetry.cost ?? null,
      prompt: brainResult.telemetry.prompt ?? null,
      output: brainResult.telemetry.output ?? null,
      retries: brainResult.telemetry.retries ?? 0,
      ...(brainResult.telemetry.error ? { fallbackReason: brainResult.telemetry.error } : {}),
    });
    // Riesgo crítico: operaciones prohibidas, privilegios y autorizaciones por texto o voz. Sin forma de continuar.
    if (classifyRisk(plan, turn.slots) === "critical" && plan.kind === "blocked") return blockedReply;
    if (!prepared) return reply;
    const offer = proposalFrom(prepared, saved.data);
    return offer ? { ...reply, offer } : baseError;
  } catch {
    return { error: true, message: "No pude consultar los datos del negocio. Intenta de nuevo." };
  }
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
            href: issued.href ?? checkoutUrl(business, { borrador: outcome.id }),
            label: issued.href ? "Revisar estado en Cobros" : "Abrir borrador en Cobros",
          },
        };
      }
      revalidatePath("/app/cobros");
      revalidatePath("/app");
      return {
        message: "Solicitud CoDi confirmada. Abriendo código QR…" + again,
        redirectTo: issued.href,
        link: { href: issued.href, label: "Ver QR CoDi" },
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
