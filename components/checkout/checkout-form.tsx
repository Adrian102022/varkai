"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { MotionAmount, MotionSpinner } from "@/components/motion/feedback";
import { CheckoutSummary } from "./checkout-summary";
import { VerifyDraft, type VerifyDebtOption, type VerifyMode } from "./verify-draft";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { CheckoutDraft } from "@/lib/ai/contracts";
import { submitCheckout } from "@/lib/domain/checkout/actions";
import { DraftNotice, useWorkspaceDraft } from "@/components/resilience/draft";
import { RecoveryNotice, useOperationRecovery } from "@/components/resilience/recovery";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { checkoutMethods, checkoutTotal, decimalFromCents, lineSubtotal, maxCheckoutItems,
  moneyFromCents, prepareCheckout, toCents, type CheckoutLine, type CheckoutMethod } from "@/lib/domain/checkout/rules";

type Line = CheckoutLine & { id: number; exiting?: boolean };
type State = Awaited<ReturnType<typeof submitCheckout>> | null;
const field = "ui-input mt-1.5 block w-full min-w-0";
const blank = { concept: "", unit_price: "", quantity: "1" };

type CheckoutFields = { rows: Line[]; method: CheckoutMethod; clientId: string; received: string; dueDate: string; notes: string };
function readCheckoutDraft(value: unknown): CheckoutFields | undefined {
  if (!value || typeof value !== "object") return;
  const fields = value as CheckoutFields;
  if (!Object.hasOwn(checkoutMethods, fields.method) || !Array.isArray(fields.rows) || fields.rows.length < 1 || fields.rows.length > maxCheckoutItems
    || !fields.rows.every(row => row && Number.isSafeInteger(row.id) && ["concept", "unit_price", "quantity"].every(key =>
      typeof row[key as keyof CheckoutLine] === "string" && String(row[key as keyof CheckoutLine]).length <= 120))
    || ![fields.clientId, fields.received, fields.dueDate, fields.notes].every(item => typeof item === "string" && item.length <= 500)) return;
  return fields;
}
export function CheckoutForm({ businessId, businessName, draftKey, initialRequest, customers, newCustomer, verifyDebts, verifyMode, pilotMaxAmount, coDiUnavailableReason, selectedDebt, selectedCustomer, assistantDraft }: {
  businessId: string;
  businessName: string;
  draftKey: string;
  initialRequest: string;
  customers: { id: string; name: string; contact: string | null }[];
  newCustomer: string;
  verifyDebts?: VerifyDebtOption[];
  verifyMode?: VerifyMode;
  pilotMaxAmount?: string | null;
  coDiUnavailableReason?: string;
  selectedDebt?: string;
  selectedCustomer?: string;
  assistantDraft?: CheckoutDraft | null;
}) {
  const router = useRouter();
  const { canSend, check } = useWorkspaceConnection();
  const recovery = useOperationRecovery(draftKey, businessId, "checkout", initialRequest, draftKey);
  const savedDraft = useWorkspaceDraft(draftKey, readCheckoutDraft);
  const lock = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const returningToDraft = useRef(false);
  const lineList = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | null>(null);
  const pendingMethodFocus = useRef<CheckoutMethod | null>(null);
  const defaults: CheckoutFields = {
    rows: [assistantDraft && !assistantDraft.debtOnly
      ? { id: 0, concept: assistantDraft.concept, unit_price: assistantDraft.amount, quantity: "1" } : { id: 0, ...blank }],
    method: assistantDraft?.method === "codi" || (selectedDebt && verifyDebts) ? "codi" : "cash",
    clientId: assistantDraft?.customer ?? selectedCustomer ?? "", received: "", dueDate: "", notes: "",
  };
  const fields = savedDraft.value ?? defaults;
  const { rows, method, received, dueDate, notes } = fields;
  const clientId = customers.some(customer => customer.id === fields.clientId) ? fields.clientId : "";
  const lines = rows.filter(line => !line.exiting);
  const patch = (next: Partial<CheckoutFields>) => savedDraft.save({ ...fields, ...next });
  const setRows = (next: (current: Line[]) => Line[]) => patch({ rows: next(rows) });
  const [validation, setValidation] = useState("");
  const [review, setReview] = useState<NonNullable<ReturnType<typeof prepareCheckout>["data"]>>();
  useEffect(() => {
    if (review) reviewHeading.current?.focus();
    else if (returningToDraft.current) {
      reviewButton.current?.focus();
      returningToDraft.current = false;
    }
  }, [review]);
  const [state, action, pending] = useActionState<State, FormData>(async (_previous, form) => {
    if (lock.current || recovery.waiting || _previous?.href) return _previous;
    if (!canSendNow(canSend)) return { error: needsConnection };
    lock.current = true;
    recovery.start();
    form.set("request", recovery.id);
    try {
      const result = await withDeadline(submitCheckout(businessId, form));
      if (result.href) {
        savedDraft.clear();
        recovery.clear();
        router.replace(result.href);
      } else if (!result.uncertain && !result.conflict) recovery.ready();
      return result;
    } catch {
      check();
      return { error: waitingForReceipt, uncertain: true };
    } finally {
      lock.current = false;
    }
  }, null);
  const receipt = state?.href;

  const outcome = <RecoveryNotice waiting={!pending && recovery.waiting} looking={recovery.looking} message={recovery.message}
    verify={() => void recovery.verify(result => {
      savedDraft.clear();
      recovery.clear();
      router.replace(checkoutUrl(businessId, { folio: result.id }));
    })} />;
  const total = checkoutTotal(lines);
  const cash = toCents(received);
  const change = total !== null && cash !== null && cash >= total ? cash - total : null;

  function updateLine(id: number, name: keyof CheckoutLine, value: string) {
    setRows(current => current.map(line => line.id === id ? { ...line, [name]: value } : line));
  }

  function removeLine(id: number, index: number) {
    if (lines.length < 2) return;
    const next = lines[index + 1] ?? lines[index - 1];
    lineList.current?.querySelector<HTMLInputElement>(`[data-checkout-line="${next.id}"] input`)?.focus({ preventScroll: true });
    setValidation("");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRows(current => current.filter(line => line.id !== id));
      return;
    }
    setRows(current => current.map(line => line.id === id ? { ...line, exiting: true } : line));
  }

  function openReview() {
    if (!canSendNow(canSend)) { setValidation(needsConnection); return; }
    const result = prepareCheckout({ modality: method, items: lines, clientId, dueDate, received, notes });
    setValidation(result.error ?? "");
    if (result.data) setRows(current => current.filter(line => !line.exiting));
    setReview(result.data);
  }

  if (review) {
    return (
      <SectionCard className="vark-motion-enter ui-elevated max-w-3xl">
        <header className="rounded-t-[inherit] border-b border-line bg-receipt p-4 sm:p-6">
          <h2 ref={reviewHeading} tabIndex={-1} className="text-xl font-semibold tracking-tight">Revisa la operación</h2>
          <p className="mt-1 text-sm text-muted">{checkoutMethods[review.modality]} · {customers.find(customer => customer.id === review.clientId)?.name ?? "Sin cliente"}</p>
        </header>
        <ul className="divide-y divide-line px-4 sm:px-6" aria-label="Conceptos a confirmar">
          {review.items.map((line, index) => (
            <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 py-3 text-sm">
              <span className="min-w-0 [overflow-wrap:anywhere]">{line.quantity} × {line.concept || "Sin concepto"}</span>
              <strong className="tabular-nums">{moneyFromCents(lineSubtotal(line)!)}</strong>
            </li>
          ))}
        </ul>
        <div className="space-y-2 border-t border-line p-4 sm:p-6">
          <p className="flex flex-wrap items-baseline justify-between gap-2 rounded-control bg-mist px-4 py-3 font-semibold"><span>Total</span><strong className="text-xl text-action tabular-nums">{moneyFromCents(review.total)}</strong></p>
          {review.received !== null ? (
            <p className="text-sm text-muted">Recibido {moneyFromCents(review.received)} · Cambio <strong className="text-ink">{moneyFromCents(review.received - review.total)}</strong></p>
          ) : <p className="text-sm text-muted">Vencimiento <time dateTime={review.dueDate ?? undefined}>{review.dueDate}</time> · Quedará como saldo por cobrar.</p>}
          {review.notes && <p className="whitespace-pre-wrap text-sm text-muted [overflow-wrap:anywhere]">{review.notes}</p>}
          <form action={action} aria-busy={pending || Boolean(receipt)} className="space-y-3 pt-2">
            <input type="hidden" name="modality" value={review.modality} />
            <input type="hidden" name="items" value={JSON.stringify(review.items)} />
            <input type="hidden" name="client" value={review.clientId} />
            <input type="hidden" name="received" value={review.received === null ? "" : decimalFromCents(review.received)} />
            <input type="hidden" name="due_date" value={review.dueDate ?? ""} />
            <input type="hidden" name="notes" value={review.notes} />
            {state?.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
            {outcome}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={pending || Boolean(receipt) || Boolean(state?.conflict) || !canSend || recovery.waiting} className="ui-button ui-button-primary">
                {pending || receipt ? <><MotionSpinner /> Guardando…</> : review.modality === "cash" ? "Confirmar efectivo recibido" : "Confirmar fiado"}
              </button>
              <button type="button" disabled={pending || Boolean(receipt) || recovery.waiting} className="ui-button ui-button-secondary" onClick={() => {
                returningToDraft.current = true;
                setReview(undefined);
              }}>Volver a editar</button>
              <span role="status" className="sr-only">{pending || receipt ? "Guardando la operación…" : ""}</span>
            </div>
          </form>
        </div>
      </SectionCard>
    );
  }

  const modality = (
    <fieldset>
      <legend id="checkout-mode-title" className="mb-3 text-lg font-semibold tracking-tight">Modalidad</legend>
      <div className="grid grid-cols-3 gap-2">
        {(Object.entries(checkoutMethods) as [CheckoutMethod, string][]).map(([value, label]) => (
          <label key={value} className="relative min-w-0">
            <input type="radio" name="checkout-mode" value={value} checked={method === value} className="peer sr-only"
              ref={node => {
                if (node && pendingMethodFocus.current === value) {
                  pendingMethodFocus.current = null;
                  node.focus();
                }
              }} onChange={event => {
                if ((method === "codi" || value === "codi") && document.activeElement === event.currentTarget) {
                  pendingMethodFocus.current = value;
                }
                patch({ method: value });
                setValidation("");
              }} />
            <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-field px-1 text-center text-sm font-semibold hover:bg-subtle peer-checked:border-action peer-checked:bg-mist peer-checked:text-action peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-action">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  const formattedTotal = total === null ? "—" : moneyFromCents(total);

  return (
    <div onChange={() => setValidation("")} className="vark-checkout-layout">
      {recovery.waiting && outcome}
      <SectionCard labelledBy="checkout-detail-title">
        <header className="border-b border-line px-4 py-3 sm:px-5 sm:py-4">
          <h2 id="checkout-detail-title" className="text-lg font-semibold tracking-tight">Detalle del cobro</h2>
        </header>
        <div ref={lineList} className="divide-y divide-line">
          {rows.map(line => {
            const index = lines.findIndex(item => item.id === line.id);
            const subtotal = lineSubtotal(line);
            return (
              <fieldset key={line.id} data-checkout-line={line.id} inert={line.exiting}
                className={"min-w-0 px-4 py-3 sm:px-5 " + (line.exiting ? "vark-motion-exit" : line.id > 0 ? "vark-motion-enter" : "")}
                onAnimationEnd={line.exiting ? event => {
                  if (event.target === event.currentTarget && event.animationName === "vark-exit") {
                    setRows(current => current.filter(item => item.id !== line.id));
                  }
                } : undefined}>
                <legend className="sr-only">Concepto {index + 1}</legend>
                <div className="vark-checkout-line-fields">
                  <label className="vark-checkout-line-concept block min-w-0 text-sm font-semibold">Concepto{method === "credit" ? "" : " (opcional)"}
                    <input value={line.concept} maxLength={120} placeholder="Ej. Reparación de celular" className={field}
                      ref={node => {
                        if (node && pendingFocus.current === line.id) {
                          node.focus();
                          pendingFocus.current = null;
                        }
                      }} onChange={event => updateLine(line.id, "concept", event.target.value)} />
                  </label>
                  <label className="block min-w-0 text-sm font-semibold">Precio unitario
                    <input value={line.unit_price} inputMode="decimal" placeholder="0.00" className={field} onChange={event => updateLine(line.id, "unit_price", event.target.value)} />
                  </label>
                  <label className="block min-w-0 text-sm font-semibold">Cantidad
                    <input value={line.quantity} inputMode="numeric" className={field} onChange={event => updateLine(line.id, "quantity", event.target.value)} />
                  </label>
                  <div className="vark-checkout-line-amount">
                    <p className="min-w-0 text-xs text-muted">Subtotal <strong className="block text-sm text-ink tabular-nums [overflow-wrap:anywhere]"><MotionAmount value={subtotal === null ? "—" : moneyFromCents(subtotal)} /></strong></p>
                    {(lines.length > 1 || line.exiting) && <button type="button" aria-label={"Quitar concepto " + (index + 1)} className="ui-button ui-button-ghost text-error-text" onClick={() => removeLine(line.id, index)}>Quitar</button>}
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
          <button type="button" disabled={lines.length >= maxCheckoutItems} onClick={() => {
            const id = Math.max(0, ...rows.map(row => row.id)) + 1;
            pendingFocus.current = id;
            setValidation("");
            setRows(current => [...current, { id, ...blank }]);
          }} className="ui-button ui-button-secondary"><span aria-hidden="true">+</span> Agregar concepto</button>
          <p className="min-w-0 text-sm text-muted">Total de conceptos <strong className="ml-2 text-ink tabular-nums [overflow-wrap:anywhere]"><MotionAmount value={formattedTotal} /></strong></p>
        </div>
      </SectionCard>

      {method === "codi" ? (
        verifyDebts && verifyMode ? <VerifyDraft business={businessId} businessName={businessName} mode={verifyMode} pilotMaxAmount={pilotMaxAmount} initialRequest={initialRequest} lines={lines} debts={verifyDebts}
            customers={customers} preselected={selectedDebt} initialAllocation={assistantDraft?.allocation} initialClient={assistantDraft?.customer ?? selectedCustomer}
            storageKey={draftKey + ":pay"} onRecorded={savedDraft.clear} modality={modality} /> : (
          <>
            <div className="vark-checkout-panels">
              <SectionCard labelledBy="checkout-data-title" className="space-y-3 p-4 sm:p-5">
                <h2 id="checkout-data-title" className="text-lg font-semibold tracking-tight">Datos del cobro</h2>
                <EmptyState title="QR CoDi no disponible" description={coDiUnavailableReason ?? "Vuelve a abrir Cobros para consultar el estado de CoDi."} />
              </SectionCard>
              <SectionCard labelledBy="checkout-mode-title" className="p-4 sm:p-5">{modality}</SectionCard>
            </div>
            <CheckoutSummary method={method} count={lines.length} total={formattedTotal} />
          </>
        )
      ) : (
        <>
          <div className="vark-checkout-panels">
            <SectionCard labelledBy="checkout-data-title" className="space-y-3 p-4 sm:p-5">
              <h2 id="checkout-data-title" className="text-lg font-semibold tracking-tight">Datos del cobro</h2>
              <label className="block text-sm font-semibold">{method === "credit" ? "Cliente" : "Cliente (opcional)"}
                <select value={clientId} onChange={event => patch({ clientId: event.target.value })} className={field}>
                  <option value="">{method === "credit" ? "Selecciona un cliente" : "Sin cliente"}</option>
                  {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
                </select>
              </label>
              {method === "credit" && !customers.length && <p className="text-sm text-muted"><Link href={newCustomer} className="ui-button ui-button-ghost">Registrar un cliente</Link></p>}
              <details className="vark-disclosure border-t border-line">
                <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-action">Agregar notas (opcional)</summary>
                <label className="block pb-2 text-sm font-semibold">Notas<textarea value={notes} onChange={event => patch({ notes: event.target.value })} maxLength={500} rows={2} className={field} /></label>
              </details>
            </SectionCard>
            <SectionCard labelledBy="checkout-mode-title" className="space-y-3 p-4 sm:p-5">
              {modality}
              <div key={method} className="vark-motion-fade space-y-3 border-t border-line pt-3">
                {method === "credit" ? (
                  <label className="block text-sm font-semibold">Fecha de vencimiento<input value={dueDate} onChange={event => patch({ dueDate: event.target.value })} type="date" className={field} /></label>
                ) : (
                  <div className="grid grid-cols-2 items-end gap-2">
                    <label className="block min-w-0 text-sm font-semibold">Efectivo recibido<input value={received} onChange={event => patch({ received: event.target.value })} inputMode="decimal" placeholder="0.00" className={field} /></label>
                    <p className="min-w-0 rounded-control bg-canvas px-3 py-2 text-xs text-muted">Cambio <strong className="block text-sm text-ink tabular-nums [overflow-wrap:anywhere]"><MotionAmount value={change === null ? "—" : moneyFromCents(change)} /></strong></p>
                  </div>
                )}
                {method === "cash" && <p className="text-xs text-muted"><StatusBadge>Registro manual</StatusBadge></p>}
              </div>
            </SectionCard>
          </div>
          {validation && <p role="alert" className="ui-alert ui-alert-error">{validation}</p>}
          <CheckoutSummary method={method} count={lines.length} total={formattedTotal}>
            <button ref={reviewButton} type="button" className="ui-button ui-button-primary" disabled={!canSend || recovery.waiting} onClick={openReview}>Revisar operación</button>
          </CheckoutSummary>
        </>
      )}
      <DraftNotice available={Boolean(savedDraft.value)} saved={savedDraft.saved} disabled={recovery.waiting} discard={savedDraft.clear} />
    </div>
  );
}
