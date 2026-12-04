"use client";

import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { MotionAmount, MotionSpinner } from "@/components/motion/feedback";
import { VerifyDraft, type VerifyDebtOption, type VerifyMode } from "./verify-draft";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { CheckoutDraft } from "@/lib/ai/contracts";
import { submitCheckout } from "@/lib/domain/checkout/actions";
import { checkoutMethods, checkoutTotal, decimalFromCents, lineSubtotal, maxCheckoutItems,
  moneyFromCents, prepareCheckout, toCents, type CheckoutLine, type CheckoutMethod } from "@/lib/domain/checkout/rules";

type Line = CheckoutLine & { id: number; exiting?: boolean };
type State = Awaited<ReturnType<typeof submitCheckout>> | null;
const field = "ui-input mt-1.5 block w-full min-w-0";
const blank = { concept: "", unit_price: "", quantity: "1" };

function CheckoutTotal({ total, className }: { total: bigint | null; className: string }) {
  return <div className={"min-w-0 rounded-panel bg-ink p-4 text-paper " + className}>
    <h2 className="text-sm font-semibold text-on-dark">Total de la operación</h2>
    <p aria-live="polite" className="text-2xl font-semibold tracking-tight text-mint tabular-nums [overflow-wrap:anywhere] xl:mt-1 xl:text-3xl"><MotionAmount value={total === null ? "—" : moneyFromCents(total)} /></p>
  </div>;
}

export function CheckoutForm({ businessId, draftKey, initialRequest, customers, history, newCustomer, verifyDebts, verifyMode, selectedDebt, assistantDraft }: {
  businessId: string;
  draftKey: string;
  initialRequest: string;
  customers: { id: string; name: string; contact: string | null }[];
  history: string;
  newCustomer: string;
  verifyDebts?: VerifyDebtOption[];
  verifyMode?: VerifyMode;
  selectedDebt?: string;
  assistantDraft?: CheckoutDraft | null;
}) {
  const router = useRouter();
  const nextLine = useRef(1);
  const request = useRef(initialRequest);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const returningToDraft = useRef(false);
  const lineList = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | null>(null);
  const [rows, setRows] = useState<Line[]>([assistantDraft && !assistantDraft.debtOnly
    ? { id: 0, concept: assistantDraft.concept, unit_price: assistantDraft.amount, quantity: "1" } : { id: 0, ...blank }]);
  const lines = rows.filter(line => !line.exiting);
  const [method, setMethod] = useState<CheckoutMethod>(assistantDraft?.method === "codi" || (selectedDebt && verifyDebts) ? "codi" : "cash");
  const [clientId, setClient] = useState(assistantDraft?.customer ?? "");
  const [received, setReceived] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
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
    try {
      request.current = sessionStorage.getItem(draftKey) ?? request.current;
      sessionStorage.setItem(draftKey, request.current);
    } catch {
      // The in-memory request also protects retries when storage is unavailable.
    }
    form.set("request", request.current);
    return await submitCheckout(businessId, form);
  }, null);

  const receipt = state && "href" in state ? state.href : undefined;
  useEffect(() => {
    if (!receipt) return;
    try {
      if (sessionStorage.getItem(draftKey) === request.current) sessionStorage.removeItem(draftKey);
    } catch {
      // Storage can be disabled by the browser.
    }
    router.replace(receipt);
  }, [draftKey, receipt, router]);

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
              <span className="min-w-0 [overflow-wrap:anywhere]">{line.quantity} × {line.concept}</span>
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
            {state?.conflict && <Link href={history} className="ui-button ui-button-secondary" onClick={() => {
              try { sessionStorage.removeItem(draftKey); } catch { /* Storage can be disabled. */ }
            }}>Abrir historial y cerrar borrador</Link>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={pending || Boolean(receipt) || Boolean(state?.conflict)} className="ui-button ui-button-primary">
                {pending || receipt ? <><MotionSpinner /> Guardando…</> : review.modality === "cash" ? "Confirmar efectivo recibido" : "Confirmar fiado"}
              </button>
              <button type="button" disabled={pending || Boolean(receipt)} className="ui-button ui-button-secondary" onClick={() => {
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

  return (
    <div onChange={() => setValidation("")} className="grid items-start gap-4 min-[72rem]:grid-cols-[minmax(0,1.55fr)_minmax(18rem,1fr)] xl:gap-5">
      <CheckoutTotal total={total} className="flex flex-wrap items-baseline justify-between gap-2 min-[72rem]:hidden" />
      <SectionCard>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-4 sm:px-6">
          <h2 className="text-lg font-semibold tracking-tight">Conceptos</h2>
          <span className="text-sm text-muted">{lines.length} {lines.length === 1 ? "concepto" : "conceptos"}</span>
        </header>
        <div ref={lineList} className="divide-y divide-line">
          {rows.map(line => {
            const index = lines.findIndex(item => item.id === line.id);
            const subtotal = lineSubtotal(line);
            return (
              <fieldset key={line.id} data-checkout-line={line.id} inert={line.exiting}
                className={"min-w-0 px-4 py-3 sm:px-6 " + (line.exiting ? "vark-motion-exit" : line.id > 0 ? "vark-motion-enter" : "")}
                onAnimationEnd={line.exiting ? event => {
                  if (event.target === event.currentTarget && event.animationName === "vark-exit") {
                    setRows(current => current.filter(item => item.id !== line.id));
                  }
                } : undefined}>
                <legend className="sr-only">Concepto {index + 1}</legend>
                <div className="grid grid-cols-[minmax(0,1fr)_minmax(4.5rem,0.57fr)] items-end gap-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(6.25rem,0.7fr)_minmax(4.5rem,0.45fr)]">
                  <label className="col-span-2 block min-w-0 text-sm font-semibold lg:col-auto">Concepto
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
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted">Subtotal <strong className="text-ink tabular-nums"><MotionAmount value={subtotal === null ? "—" : moneyFromCents(subtotal)} /></strong></p>
                  {(lines.length > 1 || line.exiting) && <button type="button" aria-label={"Quitar concepto " + (index + 1)} className="ui-button ui-button-ghost text-error-text" onClick={() => removeLine(line.id, index)}>Quitar</button>}
                </div>
              </fieldset>
            );
          })}
        </div>
        <div className="border-t border-line px-4 py-3 sm:px-6">
          <button type="button" disabled={lines.length >= maxCheckoutItems} onClick={() => {
            const id = nextLine.current++;
            pendingFocus.current = id;
            setValidation("");
            setRows(current => [...current, { id, ...blank }]);
          }} className="ui-button ui-button-secondary"><WorkspaceGlyph name="nuevo" size={16} /> Agregar concepto</button>
        </div>
      </SectionCard>

      <SectionCard className="space-y-4 p-4 sm:p-5">
        <CheckoutTotal total={total} className="hidden min-[72rem]:block" />
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Modalidad</legend>
          <div className="grid grid-cols-3 gap-2">
            {(Object.entries(checkoutMethods) as [CheckoutMethod, string][]).map(([value, label]) => (
              <label key={value} className="min-w-0">
                <input type="radio" name="checkout-mode" value={value} checked={method === value} onChange={() => { setMethod(value); setValidation(""); }} className="peer sr-only" />
                <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-field px-1 text-center text-sm font-semibold hover:bg-subtle peer-checked:border-action peer-checked:bg-mist peer-checked:text-action peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-action">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div key={method} className="vark-motion-fade space-y-4">
        {method === "codi" ? (
          verifyDebts && verifyMode ? <VerifyDraft business={businessId} mode={verifyMode} initialRequest={initialRequest} lines={lines} debts={verifyDebts}
            customers={customers} preselected={selectedDebt} initialAllocation={assistantDraft?.allocation} initialClient={assistantDraft?.customer}
            storageKey={draftKey + ":pay"} /> :
            <EmptyState title="Cobros CoDi en preparación" description="Las solicitudes del proveedor se habilitarán en una etapa posterior." />
        ) : (
          <>
            <label className="block text-sm font-semibold">{method === "credit" ? "Cliente" : "Cliente (opcional)"}
              <select value={clientId} onChange={event => setClient(event.target.value)} className={field}>
                <option value="">{method === "credit" ? "Selecciona un cliente" : "Sin cliente"}</option>
                {customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
              </select>
            </label>
            {method === "credit" && !customers.length && <p className="text-sm text-muted"><Link href={newCustomer} className="ui-button ui-button-ghost">Registrar un cliente</Link></p>}
            {method === "credit" ? (
              <label className="block text-sm font-semibold">Fecha de vencimiento<input value={dueDate} onChange={event => setDueDate(event.target.value)} type="date" className={field} /></label>
            ) : (
              <div className="grid grid-cols-2 items-end gap-2">
                <label className="block min-w-0 text-sm font-semibold">Efectivo recibido<input value={received} onChange={event => setReceived(event.target.value)} inputMode="decimal" placeholder="0.00" className={field} /></label>
                <p className="min-w-0 rounded-control bg-canvas px-3 py-2 text-xs text-muted">Cambio <strong className="block text-sm text-ink tabular-nums [overflow-wrap:anywhere]"><MotionAmount value={change === null ? "—" : moneyFromCents(change)} /></strong></p>
              </div>
            )}
            <details className="vark-disclosure rounded-control border border-line px-3">
              <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold text-action">Agregar notas (opcional)</summary>
              <label className="block pb-3 text-sm font-semibold">Notas<textarea value={notes} onChange={event => setNotes(event.target.value)} maxLength={500} rows={2} className={field} /></label>
            </details>
            {validation && <p role="alert" className="ui-alert ui-alert-error">{validation}</p>}
            <button ref={reviewButton} type="button" className="ui-button ui-button-primary w-full" onClick={openReview}>Revisar operación</button>
          </>
        )}
        {method === "cash" && <p className="text-xs text-muted"><StatusBadge>Registro manual</StatusBadge></p>}
        </div>
      </SectionCard>
    </div>
  );
}
