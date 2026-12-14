"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { VarkConfirm } from "@/components/confirm/vark-confirm";
import { prepareConfirmationCue } from "@/components/confirm/confirmation-cue";
import { cancelOffer, confirmOffer, requestAgreementReview } from "@/lib/ai/actions";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { cents, decimal, frequencies, maxInstallments, type Frequency, type Installment, type ScheduleKind } from "@/lib/domain/agreements/rules";
import { mxn, paymentMethods, type Debt } from "@/lib/domain/debts/rules";
import type { Agreement, AgreementInstallment } from "@/lib/domain/agreements/store";
import { DraftNotice, useWorkspaceDraft } from "@/components/resilience/draft";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";

type DebtOption = Pick<Debt, "id" | "client_name" | "concept" | "pending_amount">;
type Action = "create" | "reschedule" | "cancel" | "payment";
const entries = (items: AgreementInstallment[]) => items.flatMap(item => cents(item.amount) > cents(item.paid)
  ? [{ due: item.due_on, amount: decimal(cents(item.amount) - cents(item.paid)) }] : []);

type AgreementFields = {
  operation: Action; kind: ScheduleKind; frequency: Frequency; debt: string; draft: Installment[];
  amount: string; due: string; notes: string; count: string; paidAmount: string; method: string;
};

function decodeAgreement(value: unknown): AgreementFields | undefined {
  if (!value || typeof value !== "object") return;
  const data = value as AgreementFields;
  if (!["create", "reschedule", "cancel", "payment"].includes(data.operation) || !["promise", "plan"].includes(data.kind)
    || !frequencies.includes(data.frequency) || !Array.isArray(data.draft) || data.draft.length > maxInstallments
    || !data.draft.every(item => item && typeof item.due === "string" && item.due.length <= 10 && typeof item.amount === "string" && item.amount.length <= 15)
    || ![data.debt, data.amount, data.due, data.notes, data.count, data.paidAmount, data.method].every(item => typeof item === "string" && item.length <= 500)) return;
  return data;
}
export function AgreementForm({ business, businessName, today, debts, agreement, installments = [], selected }: {
  business: string; businessName: string; today: string; debts: DebtOption[]; agreement?: Agreement;
  installments?: AgreementInstallment[]; selected?: string;
}) {
  const router = useRouter();
  const reviewed = useRef<HTMLButtonElement>(null);
  const lock = useRef(false);
  const { canSend, check } = useWorkspaceConnection();
  const existing = entries(installments);
  const stored = useWorkspaceDraft("agreement:" + (agreement?.id ?? "new"), decodeAgreement);
  const base: AgreementFields = {
    operation: agreement ? "reschedule" : "create",
    kind: agreement && existing.length > 1 ? "plan" : "promise",
    frequency: agreement ? "custom" : "weekly",
    debt: agreement?.debt_id ?? selected ?? debts[0]?.id ?? "",
    draft: existing.length > 1 ? existing : [{ due: "", amount: "" }, { due: "", amount: "" }],
    amount: agreement?.outstanding ?? "", due: existing[0]?.due ?? "", notes: agreement?.notes ?? "",
    count: "4", paidAmount: "", method: "",
  };
  const fields = stored.value ?? base;
  const { kind, frequency, draft } = fields;
  const operation = agreement && fields.operation !== "create" ? fields.operation : base.operation;
  const debt = agreement?.debt_id ?? (debts.some(item => item.id === fields.debt) ? fields.debt : base.debt);
  const patch = (next: Partial<AgreementFields>) => stored.save({ ...fields, ...next });
  const setDraft = (next: (previous: Installment[]) => Installment[]) => patch({ draft: next(draft) });
  const [pending, start] = useTransition();
  const [offer, setOffer] = useState<{ scope: string; proposal: Proposal }>();
  const [result, setResult] = useState<Reply>();
  const [error, setError] = useState<string>();
  const balance = agreement?.balance ?? debts.find(item => item.id === debt)?.pending_amount;
  const scheduling = operation === "create" || operation === "reschedule";
  const custom = kind === "plan" && frequency === "custom";

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    if (!canSendNow(canSend)) { setError(needsConnection); return; }
    prepareConfirmationCue();
    lock.current = true;
    setError(undefined);
    const form = new FormData(event.currentTarget);
    start(async () => {
      try {
        const response = await withDeadline(requestAgreementReview(business, form));
        if (response.reply.offer && response.scope) {
          setResult(undefined);
          setOffer({ scope: response.scope, proposal: response.reply.offer });
        } else setError(response.reply.message);
      } catch { check(); setError("Se interrumpió la revisión. El borrador sigue disponible."); }
      finally { lock.current = false; }
    });
  }

  function finish(confirmation = false) {
    if (!offer || lock.current || !canSendNow(canSend)) return;
    lock.current = true;
    start(async () => {
      try {
        const reply = confirmation
          ? await withDeadline(confirmOffer(business, offer.scope, offer.proposal.id, offer.proposal.digest))
          : await cancelOffer(business, offer.scope, offer.proposal.id);
        if (confirmation) {
          if (!reply.error) stored.clear();
          setResult(reply);
        }
        else {
          setOffer(undefined);
          setResult(undefined);
          if (reply.error) setError(reply.message);
          requestAnimationFrame(() => reviewed.current?.focus());
        }
      } catch { check(); setResult({ error: true, message: waitingForReceipt }); }
      finally { lock.current = false; }
    });
  }

  function close() {
    setOffer(undefined);
    if (result?.link && offer?.proposal.kind === "agreement") router.push(result.link.href);
    if (canSendNow(canSend)) router.refresh();
    requestAnimationFrame(() => reviewed.current?.focus());
  }

  return (
    <>
      <form method="post" onSubmit={prepare} className="space-y-4">
        {agreement ? <>
          <input type="hidden" name="agreement" value={agreement.id} />
          <input type="hidden" name="debt" value={agreement.debt_id} />
          <label className="block text-sm font-medium">Acción
            <select name="operation" className="ui-input mt-1" value={operation} onChange={event => patch({ operation: event.target.value as Action })}>
              <option value="reschedule">Reprogramar o cambiar importe</option>
              <option value="payment">Registrar abono recibido</option>
              <option value="cancel">Cancelar acuerdo</option>
            </select>
          </label>
        </> : <>
          <input type="hidden" name="operation" value="create" />
          <label className="block text-sm font-medium">Cliente y adeudo
            <select name="debt" className="ui-input mt-1" value={debt} onChange={event => patch({ debt: event.target.value })} required>
              {debts.map(item => <option key={item.id} value={item.id}>{item.client_name} · {item.concept} · {mxn(item.pending_amount)}</option>)}
            </select>
          </label>
        </>}
        {balance && <p className="text-sm text-muted">Saldo actual <strong className="ml-1 tabular-nums text-ink">{mxn(balance)}</strong></p>}
        {scheduling && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">Tipo de acuerdo
              <select name="kind" className="ui-input mt-1" value={kind} onChange={event => patch({ kind: event.target.value as ScheduleKind })}>
                <option value="promise">Promesa de pago</option><option value="plan">Plan de abonos</option>
              </select>
            </label>
            {kind === "plan" && <label className="block text-sm font-medium">Frecuencia
              <select name="frequency" className="ui-input mt-1" value={frequency} onChange={event => patch({ frequency: event.target.value as Frequency })}>
                <option value="weekly">Semanal · cada 7 días</option><option value="quincenal">Quincenal · cada 15 días</option>
                <option value="monthly">Mensual</option><option value="custom">Fechas e importes personalizados</option>
              </select>
            </label>}
          </div>
          {custom ? <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">Cuotas del calendario</legend>
            {draft.map((item, index) => <div key={index} className="grid grid-cols-1 gap-2 rounded-control border border-line p-3 sm:grid-cols-2">
              <label className="text-sm">Fecha de cuota {index + 1}
                <input className="ui-input mt-1" name="due" type="date" min={today} value={item.due}
                  onChange={event => setDraft(previous => previous.map((entry, i) => i === index ? { ...entry, due: event.target.value } : entry))} required />
              </label>
              <label className="text-sm">Importe de cuota {index + 1}
                <input className="ui-input mt-1" name="amount" inputMode="decimal" maxLength={15} value={item.amount}
                  onChange={event => setDraft(previous => previous.map((entry, i) => i === index ? { ...entry, amount: event.target.value } : entry))} required />
              </label>
            </div>)}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="ui-button ui-button-secondary" disabled={draft.length >= maxInstallments} onClick={() => setDraft(values => [...values, { amount: "", due: "" }])}>Agregar cuota</button>
              <button type="button" className="ui-button ui-button-ghost" disabled={draft.length <= 2} onClick={() => setDraft(values => values.slice(0, -1))}>Quitar última cuota</button>
            </div>
          </fieldset> : <div className="grid gap-3 sm:grid-cols-2" key={kind}>
            <label className="text-sm font-medium">{kind === "promise" ? "Importe comprometido" : "Importe total"}
              <input className="ui-input mt-1" name="amount" inputMode="decimal" maxLength={15} value={fields.amount} onChange={event => patch({ amount: event.target.value })} required />
            </label>
            <label className="text-sm font-medium">{kind === "promise" ? "Fecha prometida" : "Primera fecha"}
              <input className="ui-input mt-1" name="due" type="date" min={today} value={fields.due} onChange={event => patch({ due: event.target.value })} required />
            </label>
            {kind === "plan" && <label className="text-sm font-medium">Número de cuotas
              <input className="ui-input mt-1" name="count" type="number" min="2" max={maxInstallments} value={fields.count} onChange={event => patch({ count: event.target.value })} required />
            </label>}
          </div>}
          <label className="block text-sm font-medium">Notas <span className="font-normal text-muted">(opcional)</span>
            <textarea className="ui-input mt-1 resize-y" name="notes" rows={2} maxLength={500} value={fields.notes} onChange={event => patch({ notes: event.target.value })} />
          </label>
        </>}
        {operation === "payment" && <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Importe recibido<input className="ui-input mt-1" name="amount" inputMode="decimal" maxLength={15} value={fields.paidAmount} onChange={event => patch({ paidAmount: event.target.value })} required /></label>
          <label className="text-sm font-medium">Método<select className="ui-input mt-1" name="method" value={fields.method} onChange={event => patch({ method: event.target.value })} required>
            <option value="" disabled>Elige el método</option>
            {Object.entries(paymentMethods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>}
        {operation === "cancel" && <p className="text-sm text-muted">Las cuotas dejarán de aparecer en la agenda activa. El saldo real y el historial se conservan.</p>}
        <DraftNotice available={Boolean(stored.value)} saved={stored.saved} disabled={pending} discard={stored.clear} />
        {error && <p role="alert" className="ui-alert ui-alert-error">{error}</p>}
        <button ref={reviewed} className="ui-button ui-button-primary" type="submit" disabled={pending || !debt || !canSend}>{pending ? "Preparando revisión…" : "Revisar en VARK Confirm"}</button>
      </form>
      <VarkConfirm offer={offer?.proposal ?? null} business={businessName} pending={pending} result={result}
        onAuthorize={() => finish(true)} onCorrect={() => finish()} onCancel={() => finish()} onClose={close} onRecovered={stored.clear} />
    </>
  );
}
