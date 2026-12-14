"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { SectionCard } from "@/components/ui/section-card";
import { CheckoutSummary } from "./checkout-summary";
import { checkoutTotal, moneyFromCents, toCents, type CheckoutLine } from "@/lib/domain/checkout/rules";
import { createLocalRequest } from "@/lib/payments/actions";
import { cancelOffer, confirmOffer, requestTraditionalCodiReview } from "@/lib/ai/actions";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { VarkConfirm } from "@/components/confirm/vark-confirm";
import { mxn } from "@/lib/domain/debts/rules";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { DraftNotice, useWorkspaceDraft } from "@/components/resilience/draft";
import { RecoveryNotice, useOperationRecovery } from "@/components/resilience/recovery";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";
import { mexicanPhone, normalizePublicConcept, payChannels, publicConceptLimit, type PayChannel } from "@/lib/payments/presentation";

export type VerifyDebtOption = { id: string; concept: string; client_name: string; pending_amount: string };
const zero = BigInt(0);

export type VerifyMode = "local" | "pey";

type CodiDraft = { debtId: string; amount: string; client: string; notes: string; channel: PayChannel; concept: string };
function readCodiDraft(value: unknown): CodiDraft | undefined {
  if (!value || typeof value !== "object") return;
  const draft = value as CodiDraft;
  if (!Object.hasOwn(payChannels, draft.channel) || ![draft.debtId, draft.amount, draft.client, draft.notes, draft.concept]
    .every(field => typeof field === "string" && field.length <= 500)) return;
  return draft;
}

export function VerifyDraft({ business, businessName, mode, pilotMaxAmount, initialRequest, lines, debts, customers, preselected, storageKey, initialAllocation, initialClient, onRecorded, modality }: {
  business: string; businessName: string; mode: VerifyMode; pilotMaxAmount?: string | null; initialRequest: string; lines: CheckoutLine[]; debts: VerifyDebtOption[];
  customers: {id: string; name: string; contact: string | null}[]; preselected?: string; storageKey: string;
  initialAllocation?: string; initialClient?: string; onRecorded: () => void; modality: ReactNode;
}) {
  const live = mode === "pey";
  const { canSend, check } = useWorkspaceConnection();
  const recovery = useOperationRecovery(storageKey, business, "codi", initialRequest, storageKey);
  const saved = useWorkspaceDraft(storageKey, readCodiDraft);
  const lock = useRef(false);
  const fields = saved.value ?? {
    debtId: preselected ?? "", amount: initialAllocation ?? "", client: initialClient ?? "", notes: "", channel: "qr" as const, concept: "",
  };
  const { amount, notes, channel, concept } = fields;
  const debtId = debts.some(item => item.id === fields.debtId) ? fields.debtId : "";
  const client = customers.some(item => item.id === fields.client) ? fields.client : "";
  const patch = (next: Partial<CodiDraft>) => saved.save({ ...fields, ...next });
  const [phone, setPhone] = useState("");
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const returningToDraft = useRef(false);
  const [review, setReview] = useState<{ items: string; total: string; breakdown: string }>();
  const [codiReview, setCodiReview] = useState<{ offer: Proposal; scope: string }>();
  const [codiResult, setCodiResult] = useState<Reply>();
  const [codiBusy, setCodiBusy] = useState(false);
  const [codiError, setCodiError] = useState("");
  function recorded(href: string) {
    recovery.clear();
    saved.clear();
    onRecorded();
    window.location.assign(href);
  }
  const [state, submit, pending] = useActionState<{ error?: string; href?: string }, FormData>(async (previous, form) => {
    if (lock.current || recovery.waiting || previous.href) return previous;
    if (!canSendNow(canSend)) return { error: needsConnection };
    lock.current = true;
    recovery.start();
    form.set("request", recovery.id);
    try {
      const result = await withDeadline(createLocalRequest(business, previous, form));
      if (result.href) recorded(result.href);
      return result;
    } catch {
      check();
      return { error: waitingForReceipt };
    } finally {
      lock.current = false;
    }
  }, {});
  const href = state.href;
  useEffect(() => {
    if (review) reviewHeading.current?.focus();
    else if (returningToDraft.current) {
      reviewButton.current?.focus();
      returningToDraft.current = false;
    }
  }, [review, codiReview]);

  const items = lines.length === 1 && !lines[0].concept.trim() && !lines[0].unit_price.trim() && lines[0].quantity === "1" ? [] : lines;
  const sale = items.length ? checkoutTotal(items) : zero;
  const allocation = debtId ? toCents(amount) : zero;
  const selected = debts.find(debt => debt.id === debtId);
  const total = sale !== null && allocation !== null ? sale + allocation : null;
  const serialized = JSON.stringify(items.map(({ concept, unit_price, quantity }) => ({ concept, unit_price, quantity })));
  const recipient = channel === "push" ? mexicanPhone(phone) : null;
  const publicConcept = normalizePublicConcept(concept, channel === "qr");
  const pilotCap = live && pilotMaxAmount ? toCents(pilotMaxAmount) : null;
  const exceedsPilotCap = total !== null && pilotCap !== null && total > pilotCap;
  const ready = !exceedsPilotCap && total !== null && total > zero && total <= BigInt("99999999999999") && publicConcept !== null && (channel !== "push" || Boolean(recipient))
    && (!debtId || (selected && allocation !== null && allocation <= (toCents(selected.pending_amount) ?? zero)));

  const fieldsDisabled = Boolean(review) || Boolean(codiReview) || codiBusy || pending || Boolean(href);

  async function prepareCodiReview() {
    if (lock.current || recovery.waiting || !ready || !canSendNow(canSend)) return;
    lock.current = true;
    setCodiBusy(true);
    setCodiError("");
    setCodiResult(undefined);
    try {
      const form = new FormData();
      for (const [key, value] of Object.entries({ request: recovery.id, items: serialized, client: debtId ? "" : client,
        debt: debtId, debt_amount: debtId ? amount : "", notes, pay_channel: "qr", pay_concept: publicConcept ?? "" })) {
        form.set(key, value);
      }
      const { reply, scope } = await withDeadline(requestTraditionalCodiReview(business, form));
      if (reply.offer && scope) setCodiReview({ offer: reply.offer, scope });
      else setCodiError(reply.message);
    } catch {
      check();
      setCodiError("No se pudo preparar la revisión. Vuelve a intentarlo.");
    } finally {
      lock.current = false;
      setCodiBusy(false);
    }
  }

  async function finishCodiReview(authorize: boolean) {
    if (!codiReview || lock.current) return;
    lock.current = true;
    setCodiBusy(true);
    try {
      const { offer, scope } = codiReview;
      if (authorize) recovery.start();
      const result = await withDeadline(authorize ? confirmOffer(business, scope, offer.id, offer.digest) : cancelOffer(business, scope, offer.id));
      if (result.redirectTo) recorded(result.redirectTo);
      if (authorize || result.error) setCodiResult(result);
      else closeCodiReview();
    } catch {
      check();
      setCodiResult({ error: true, message: waitingForReceipt });
    } finally {
      lock.current = false;
      setCodiBusy(false);
    }
  }

  function closeCodiReview() {
    returningToDraft.current = true;
    setCodiReview(undefined);
    setCodiResult(undefined);
  }

  return (
    <>
      <div className="vark-checkout-panels">
        <SectionCard labelledBy="checkout-data-title" className="space-y-3 p-4 sm:p-5">
          <h2 id="checkout-data-title" className="text-lg font-semibold tracking-tight">Datos del cobro</h2>
          <fieldset disabled={fieldsDisabled} className="min-w-0 space-y-3">
            <legend className="sr-only">Cliente y datos de la solicitud</legend>
            <label className="block text-sm font-semibold">Adeudo anterior
              <select className="ui-input mt-1" value={debtId} onChange={event => patch({ debtId: event.target.value, amount: "" })}>
                <option value="">Sin adeudo anterior</option>
                {debts.map(debt => <option value={debt.id} key={debt.id}>{debt.concept} · {debt.client_name}</option>)}
              </select>
            </label>
            {selected ? (
              <label className="block text-sm font-semibold">Importe al adeudo
                <input className="ui-input mt-1" inputMode="decimal" value={amount} onChange={event => patch({ amount: event.target.value })} />
                <span className="mt-1 block text-xs text-muted">Saldo disponible {mxn(selected.pending_amount)}</span>
              </label>
            ) : (
              <label className="block text-sm font-semibold">Cliente (opcional)
                <select className="ui-input mt-1" value={client} onChange={event => {
                  const value = event.target.value;
                  const contact = customers.find(customer => customer.id === value)?.contact;
                  patch({ client: value });
                  setPhone(contact ? mexicanPhone(contact) ?? "" : "");
                }}>
                  <option value="">Sin cliente</option>
                  {customers.map(customer => <option value={customer.id} key={customer.id}>{customer.name}</option>)}
                </select>
              </label>
            )}
            <label className="block text-sm font-semibold">Concepto visible al cliente{channel === "qr" ? " (opcional)" : ""}
              <input className="ui-input mt-1" value={concept} maxLength={publicConceptLimit} onChange={event => patch({ concept: event.target.value })} />
            </label>
            <label className="block text-sm font-semibold">Notas (opcional)
              <input className="ui-input mt-1" value={notes} maxLength={500} onChange={event => patch({ notes: event.target.value })} />
            </label>
          </fieldset>
        </SectionCard>
        <SectionCard labelledBy="checkout-mode-title" className="space-y-3 p-4 sm:p-5">
          {modality}
          <div className="space-y-3 border-t border-line pt-3">
            <h3 className="font-semibold">VARK Pay</h3>
            {live
              ? <p className="ui-alert bg-info-bg text-info-text">Cobro real con CoDi. El dinero llega a la cuenta autorizada del negocio cuando el cliente paga.</p>
              : <p className="ui-alert bg-warning-bg text-warning-ink">Simulación local · Sin operaciones bancarias</p>}
            <fieldset disabled={fieldsDisabled} className="min-w-0 space-y-3">
              <legend className="sr-only">Configuración de VARK Pay</legend>
              <fieldset className="flex min-w-0 flex-wrap gap-2">
                <legend className="mb-2 text-sm font-semibold">Forma de solicitud</legend>
                {(live ? ["qr"] as const : ["qr", "push", "link"] as const).map(method => (
                  <label key={method} className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-control border border-field px-3 text-sm font-semibold has-checked:border-action has-checked:bg-mist has-disabled:cursor-not-allowed">
                    <input type="radio" name="vark-pay-method" value={method} checked={channel === method} onChange={() => patch({ channel: method })} className="size-4 shrink-0 accent-action" />
                    {payChannels[method]}
                  </label>
                ))}
              </fieldset>
              {channel === "push" && <label className="block text-sm font-semibold">Celular del destinatario
                <input type="tel" inputMode="tel" autoComplete="off" maxLength={35} className="ui-input mt-1" value={phone}
                  aria-invalid={phone.length > 0 && !recipient} aria-describedby="vark-pay-phone-help" onChange={event => setPhone(event.target.value)} />
                <span id="vark-pay-phone-help" className="mt-1 block text-xs text-muted">Ingresa un número mexicano de 10 dígitos.</span>
              </label>}
            </fieldset>
          </div>
        </SectionCard>
      </div>
      {live && pilotMaxAmount && (
        <p role={exceedsPilotCap ? "status" : undefined} className="text-sm text-muted">
          El límite por cobro CoDi es {mxn(pilotMaxAmount)}.
        </p>
      )}
      {review ? (
        <form action={submit} aria-label="Confirmar solicitud pendiente" className="vark-motion-enter ui-surface space-y-3 p-4 sm:p-5">
          <input type="hidden" name="request" value={recovery.id} />
          <input type="hidden" name="items" value={review.items} />
          <input type="hidden" name="client" value={debtId ? "" : client} />
          <input type="hidden" name="debt" value={debtId} />
          <input type="hidden" name="debt_amount" value={debtId ? amount : ""} />
          <input type="hidden" name="notes" value={notes} />
          <input type="hidden" name="pay_channel" value={channel} />
          <input type="hidden" name="pay_concept" value={publicConcept ?? ""} />
          {recipient && <input type="hidden" name="pay_phone" value={recipient} />}
          <div className="rounded-control bg-mist p-3 text-sm">
            <h2 ref={reviewHeading} tabIndex={-1} className="font-semibold">Confirmar {payChannels[channel]}</h2>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{review.total}</p>
            <p>{publicConcept || "Sin concepto"}</p>
            {recipient && <p className="font-semibold">Destinatario {recipient}</p>}
            <p>{review.breakdown}</p>
            <p className="text-muted">{live
              ? "Se generará un código QR real de Pey. El saldo cambia solo cuando Pey confirma el pago."
              : "La solicitud inicia pendiente y el saldo se conserva hasta conciliar."}</p>
          </div>
          {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
          {review.items !== serialized && <p role="status" className="text-sm text-muted">Los conceptos cambiaron. Edita y revisa la solicitud de nuevo.</p>}
          <button type="submit" disabled={pending || Boolean(href) || !ready || review.items !== serialized || recovery.waiting || !canSend} className="ui-button ui-button-primary">
            {pending ? <><MotionSpinner /> Preparando solicitud…</> : live ? "Generar QR CoDi" : "Crear solicitud de prueba"}
          </button>
          <button type="button" disabled={pending || Boolean(href)} onClick={() => {
            returningToDraft.current = true;
            setReview(undefined);
          }} className="ui-button ui-button-ghost">Editar</button>
        </form>
      ) : (
        <CheckoutSummary method="codi" count={items.length} total={total !== null && total > zero ? moneyFromCents(total) : "—"}>
          <button ref={reviewButton} type="button" className="ui-button ui-button-primary" disabled={!ready || !canSend || recovery.waiting || codiBusy} onClick={() => {
            if (channel === "qr") { void prepareCodiReview(); return; }
            if (total !== null && sale !== null && allocation !== null) setReview({
              items: serialized, total: moneyFromCents(total),
              breakdown: "Conceptos " + moneyFromCents(sale) + " · Adeudo " + moneyFromCents(allocation),
            });
          }}>{codiBusy && !codiReview ? "Preparando revisión…" : "Revisar solicitud"}</button>
        </CheckoutSummary>
      )}
      {codiError && <p role="alert" className="ui-alert ui-alert-error">{codiError}</p>}
      <VarkConfirm offer={codiReview?.offer ?? null} business={businessName} simulation={!live} pending={codiBusy} result={codiResult}
        onAuthorize={() => void finishCodiReview(true)} onCorrect={() => void finishCodiReview(false)}
        onCancel={() => void finishCodiReview(false)} onClose={closeCodiReview} />
      <RecoveryNotice waiting={!pending && recovery.waiting} looking={recovery.looking} message={recovery.message}
        verify={() => void recovery.verify(result => recorded(checkoutUrl(business, { pago: result.id })))} />
      <DraftNotice available={Boolean(saved.value)} saved={saved.saved} disabled={pending || recovery.waiting || codiBusy || Boolean(codiReview)}
        discard={() => { saved.clear(); setPhone(""); setReview(undefined); }} />
    </>
  );
}
