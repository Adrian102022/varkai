"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { VarkConfirm } from "@/components/confirm/vark-confirm";
import { prepareConfirmationCue } from "@/components/confirm/confirmation-cue";
import { cancelOffer, confirmOffer, requestAgreementReview } from "@/lib/ai/actions";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { cents, decimal, maxInstallments, type Frequency, type Installment, type ScheduleKind } from "@/lib/domain/agreements/rules";
import { mxn, paymentMethods, type Debt } from "@/lib/domain/debts/rules";
import type { Agreement, AgreementInstallment } from "@/lib/domain/agreements/store";

type DebtOption = Pick<Debt, "id" | "client_name" | "concept" | "pending_amount">;
type Action = "create" | "reschedule" | "cancel" | "payment";
const entries = (items: AgreementInstallment[]) => items.flatMap(item => cents(item.amount) > cents(item.paid)
  ? [{ due: item.due_on, amount: decimal(cents(item.amount) - cents(item.paid)) }] : []);

export function AgreementForm({ business, businessName, today, debts, agreement, installments = [], selected }: {
  business: string; businessName: string; today: string; debts: DebtOption[]; agreement?: Agreement;
  installments?: AgreementInstallment[]; selected?: string;
}) {
  const router = useRouter();
  const reviewed = useRef<HTMLButtonElement>(null);
  const lock = useRef(false);
  const [operation, setOperation] = useState<Action>(agreement ? "reschedule" : "create");
  const existing = entries(installments);
  const [kind, setKind] = useState<ScheduleKind>(agreement ? (existing.length > 1 ? "plan" : "promise") : "promise");
  const [frequency, setFrequency] = useState<Frequency>(agreement ? "custom" : "weekly");
  const [debt, setDebt] = useState(agreement?.debt_id ?? selected ?? debts[0]?.id ?? "");
  const [draft, setDraft] = useState<Installment[]>(() => existing.length > 1 ? existing : [{ due: "", amount: "" }, { due: "", amount: "" }]);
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
    prepareConfirmationCue();
    lock.current = true;
    setError(undefined);
    const form = new FormData(event.currentTarget);
    start(async () => {
      try {
        const response = await requestAgreementReview(business, form);
        if (response.reply.offer && response.scope) {
          setResult(undefined);
          setOffer({ scope: response.scope, proposal: response.reply.offer });
        } else setError(response.reply.message);
      } catch { setError("No se pudo preparar la revisión. Vuelve a intentarlo."); }
      finally { lock.current = false; }
    });
  }

  function finish(confirmation = false) {
    if (!offer || lock.current) return;
    lock.current = true;
    start(async () => {
      try {
        const reply = confirmation
          ? await confirmOffer(business, offer.scope, offer.proposal.id, offer.proposal.digest)
          : await cancelOffer(business, offer.scope, offer.proposal.id);
        if (confirmation) setResult(reply);
        else {
          setOffer(undefined);
          setResult(undefined);
          if (reply.error) setError(reply.message);
          requestAnimationFrame(() => reviewed.current?.focus());
        }
      } catch { setResult({ error: true, message: "No se recibió una respuesta. Revisa el estado antes de volver a intentar." }); }
      finally { lock.current = false; }
    });
  }

  function close() {
    setOffer(undefined);
    if (result?.link && offer?.proposal.kind === "agreement") router.push(result.link.href);
    router.refresh();
    requestAnimationFrame(() => reviewed.current?.focus());
  }

  return (
    <>
      <form method="post" onSubmit={prepare} className="space-y-4">
        {agreement ? <>
          <input type="hidden" name="agreement" value={agreement.id} />
          <input type="hidden" name="debt" value={agreement.debt_id} />
          <label className="block text-sm font-medium">Acción
            <select name="operation" className="ui-input mt-1" value={operation} onChange={event => setOperation(event.target.value as Action)}>
              <option value="reschedule">Reprogramar o cambiar importe</option>
              <option value="payment">Registrar abono recibido</option>
              <option value="cancel">Cancelar acuerdo</option>
            </select>
          </label>
        </> : <>
          <input type="hidden" name="operation" value="create" />
          <label className="block text-sm font-medium">Cliente y adeudo
            <select name="debt" className="ui-input mt-1" value={debt} onChange={event => setDebt(event.target.value)} required>
              {debts.map(item => <option key={item.id} value={item.id}>{item.client_name} · {item.concept} · {mxn(item.pending_amount)}</option>)}
            </select>
          </label>
        </>}
        {balance && <p className="text-sm text-muted">Saldo actual <strong className="ml-1 tabular-nums text-ink">{mxn(balance)}</strong></p>}
        {scheduling && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">Tipo de acuerdo
              <select name="kind" className="ui-input mt-1" value={kind} onChange={event => setKind(event.target.value as ScheduleKind)}>
                <option value="promise">Promesa de pago</option><option value="plan">Plan de abonos</option>
              </select>
            </label>
            {kind === "plan" && <label className="block text-sm font-medium">Frecuencia
              <select name="frequency" className="ui-input mt-1" value={frequency} onChange={event => setFrequency(event.target.value as Frequency)}>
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
              <input className="ui-input mt-1" name="amount" inputMode="decimal" maxLength={15} defaultValue={agreement?.outstanding ?? ""} required />
            </label>
            <label className="text-sm font-medium">{kind === "promise" ? "Fecha prometida" : "Primera fecha"}
              <input className="ui-input mt-1" name="due" type="date" min={today} defaultValue={existing[0]?.due ?? ""} required />
            </label>
            {kind === "plan" && <label className="text-sm font-medium">Número de cuotas
              <input className="ui-input mt-1" name="count" type="number" min="2" max={maxInstallments} defaultValue="4" required />
            </label>}
          </div>}
          <label className="block text-sm font-medium">Notas <span className="font-normal text-muted">(opcional)</span>
            <textarea className="ui-input mt-1 resize-y" name="notes" rows={2} maxLength={500} defaultValue={agreement?.notes ?? ""} />
          </label>
        </>}
        {operation === "payment" && <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">Importe recibido<input className="ui-input mt-1" name="amount" inputMode="decimal" maxLength={15} required /></label>
          <label className="text-sm font-medium">Método<select className="ui-input mt-1" name="method" defaultValue="" required>
            <option value="" disabled>Elige el método</option>
            {Object.entries(paymentMethods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>}
        {operation === "cancel" && <p className="text-sm text-muted">Las cuotas dejarán de aparecer en la agenda activa. El saldo real y el historial se conservan.</p>}
        {error && <p role="alert" className="ui-alert ui-alert-error">{error}</p>}
        <button ref={reviewed} className="ui-button ui-button-primary" type="submit" disabled={pending || !debt}>{pending ? "Preparando revisión…" : "Revisar en VARK Confirm"}</button>
      </form>
      <VarkConfirm offer={offer?.proposal ?? null} business={businessName} pending={pending} result={result}
        onAuthorize={() => finish(true)} onCorrect={() => finish()} onCancel={() => finish()} onClose={close} />
    </>
  );
}
