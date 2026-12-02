"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { MotionAmount, MotionSpinner } from "@/components/motion/feedback";
import { checkoutTotal, moneyFromCents, toCents, type CheckoutLine } from "@/lib/domain/checkout/rules";
import { createLocalRequest } from "@/lib/payments/actions";
import { createPeyRequest } from "@/lib/payments/pey-actions";
import { mxn } from "@/lib/domain/debts/rules";
import { mexicanPhone, normalizePublicConcept, payChannels, publicConceptLimit, type PayChannel } from "@/lib/payments/presentation";

export type VerifyDebtOption = { id: string; concept: string; client_name: string; pending_amount: string };
const zero = BigInt(0);

export type VerifyMode = "local" | "pey";

export function VerifyDraft({ business, mode, initialRequest, lines, debts, customers, preselected, storageKey, initialAllocation, initialClient }: {
  business: string; mode: VerifyMode; initialRequest: string; lines: CheckoutLine[]; debts: VerifyDebtOption[];
  customers: {id: string; name: string; contact: string | null}[]; preselected?: string; storageKey: string;
  initialAllocation?: string; initialClient?: string;
}) {
  const live = mode === "pey";
  const [debtId, setDebtId] = useState(preselected ?? "");
  const [amount, setAmount] = useState(initialAllocation ?? "");
  const [client, setClient] = useState(initialClient ?? "");
  const [notes, setNotes] = useState("");
  const [channel, setChannel] = useState<PayChannel>("qr");
  const [concept, setConcept] = useState("Cobro CoDi");
  const [phone, setPhone] = useState("");
  const request = useRef(initialRequest);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const [review, setReview] = useState<{ items: string; total: string; breakdown: string; request: string }>();
  const [state, submit, pending] = useActionState<{ error?: string; href?: string }, FormData>((live ? createPeyRequest : createLocalRequest).bind(null, business), {});
  const href = state.href;
  useEffect(() => {
    if (!href) return;
    try {
      if (sessionStorage.getItem(storageKey) === request.current) sessionStorage.removeItem(storageKey);
    } catch { /* El navegador puede bloquear sessionStorage. */ }
    window.location.assign(href);
  }, [href, storageKey]);
  useEffect(() => { if (review) reviewHeading.current?.focus(); }, [review]);

  const items = lines.length === 1 && !lines[0].concept.trim() && !lines[0].unit_price.trim() && lines[0].quantity === "1" ? [] : lines;
  const sale = items.length ? checkoutTotal(items) : zero;
  const allocation = debtId ? toCents(amount) : zero;
  const selected = debts.find(debt => debt.id === debtId);
  const total = sale !== null && allocation !== null ? sale + allocation : null;
  const serialized = JSON.stringify(items.map(({ concept, unit_price, quantity }) => ({ concept, unit_price, quantity })));
  const recipient = channel === "push" ? mexicanPhone(phone) : null;
  const publicConcept = normalizePublicConcept(concept);
  const ready = total !== null && total > zero && total <= BigInt("99999999999999") && items.every(line => line.concept.trim())
    && Boolean(publicConcept) && (channel !== "push" || Boolean(recipient))
    && (!debtId || (selected && allocation !== null && allocation <= (toCents(selected.pending_amount) ?? zero)));

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold tracking-tight">VARK Pay</h3>
      {live
        ? <p className="ui-alert bg-info-bg text-info-text">Cobro real con CoDi. El dinero llega a la cuenta autorizada del negocio cuando el cliente paga.</p>
        : <p className="ui-alert bg-warning-bg text-warning-ink">Simulación local · Sin operaciones bancarias</p>}
      <fieldset disabled={Boolean(review) || pending || Boolean(href)} className="space-y-3">
        <fieldset className="grid gap-2 sm:grid-cols-3">
          <legend className="mb-2 text-sm font-semibold">Modalidad</legend>
          {(live ? ["qr"] as const : ["qr", "push", "link"] as const).map(method => (
            <label key={method} className="flex min-h-12 items-center gap-2 rounded-control border border-line px-3 text-sm font-semibold has-checked:border-action has-checked:bg-info-bg">
              <input type="radio" name="vark-pay-method" value={method} checked={channel === method} onChange={() => setChannel(method)} className="size-4 accent-action" />
              {payChannels[method]}
            </label>
          ))}
        </fieldset>
        <label className="block text-sm font-semibold">Adeudo anterior
          <select className="ui-input mt-1" value={debtId} onChange={event => { setDebtId(event.target.value); setAmount(""); }}>
            <option value="">Sin adeudo anterior</option>
            {debts.map(debt => <option value={debt.id} key={debt.id}>{debt.concept} · {debt.client_name}</option>)}
          </select>
        </label>
        {selected ? (
          <label className="block text-sm font-semibold">Importe al adeudo
            <input className="ui-input mt-1" inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} />
            <span className="mt-1 block text-xs text-muted">Saldo disponible {mxn(selected.pending_amount)}</span>
          </label>
        ) : (
          <label className="block text-sm font-semibold">Cliente (opcional)
            <select className="ui-input mt-1" value={client} onChange={event => {
              const value = event.target.value;
              const contact = customers.find(customer => customer.id === value)?.contact;
              setClient(value);
              setPhone(contact ? mexicanPhone(contact) ?? "" : "");
            }}>
              <option value="">Sin cliente</option>
              {customers.map(customer => <option value={customer.id} key={customer.id}>{customer.name}</option>)}
            </select>
          </label>
        )}
        <label className="block text-sm font-semibold">Concepto visible al cliente
          <input className="ui-input mt-1" value={concept} maxLength={publicConceptLimit} onChange={event => setConcept(event.target.value)} />
        </label>
        {channel === "push" && <label className="block text-sm font-semibold">Celular del destinatario
          <input type="tel" inputMode="tel" autoComplete="off" maxLength={35} className="ui-input mt-1" value={phone}
            aria-invalid={phone.length > 0 && !recipient} aria-describedby="vark-pay-phone-help" onChange={event => setPhone(event.target.value)} />
          <span id="vark-pay-phone-help" className="mt-1 block text-xs text-muted">Ingresa un número mexicano de 10 dígitos.</span>
        </label>}
        <label className="block text-sm font-semibold">Notas (opcional)
          <input className="ui-input mt-1" value={notes} maxLength={500} onChange={event => setNotes(event.target.value)} />
        </label>
      </fieldset>
      {review ? (
        <form action={submit} aria-label="Confirmar solicitud pendiente" className="vark-motion-enter space-y-3">
          <input type="hidden" name="request" value={review.request} />
          <input type="hidden" name="items" value={review.items} />
          <input type="hidden" name="client" value={debtId ? "" : client} />
          <input type="hidden" name="debt" value={debtId} />
          <input type="hidden" name="debt_amount" value={debtId ? amount : ""} />
          <input type="hidden" name="notes" value={notes} />
          <input type="hidden" name="pay_channel" value={channel} />
          <input type="hidden" name="pay_concept" value={publicConcept ?? ""} />
          {recipient && <input type="hidden" name="pay_phone" value={recipient} />}
          <div className="rounded-control bg-mist p-3 text-sm">
            <h4 ref={reviewHeading} tabIndex={-1} className="font-semibold">Confirmar {payChannels[channel]}</h4>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{review.total}</p>
            <p>{publicConcept}</p>
            {recipient && <p className="font-semibold">Destinatario {recipient}</p>}
            <p>{review.breakdown}</p>
            <p className="text-muted">{live
              ? "Se generará un código QR real de Pey. El saldo cambia solo cuando Pey confirma el pago."
              : "La solicitud inicia pendiente y el saldo se conserva hasta conciliar."}</p>
          </div>
          {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
          {review.items !== serialized && <p role="status" className="text-sm text-muted">Los conceptos cambiaron. Edita y revisa la solicitud de nuevo.</p>}
          <button type="submit" disabled={pending || Boolean(href) || !ready || review.items !== serialized} className="ui-button ui-button-primary">
            {pending ? <><MotionSpinner /> Preparando solicitud…</> : live ? "Generar QR CoDi" : "Crear solicitud de prueba"}
          </button>
          <button type="button" disabled={pending || Boolean(href)} onClick={() => setReview(undefined)} className="ui-button ui-button-ghost">Editar</button>
        </form>
      ) : (
        <>
          <p className="text-sm font-semibold">Total a solicitar <MotionAmount value={total !== null && total > zero ? moneyFromCents(total) : "—"} /></p>
          <button type="button" className="ui-button ui-button-primary" disabled={!ready} onClick={() => {
            try {
              request.current = sessionStorage.getItem(storageKey) ?? request.current;
              sessionStorage.setItem(storageKey, request.current);
            } catch { /* La clave en memoria aún protege los reintentos de esta pantalla. */ }
            if (total !== null && sale !== null && allocation !== null) setReview({
              request: request.current, items: serialized, total: moneyFromCents(total),
              breakdown: "Conceptos " + moneyFromCents(sale) + " · Adeudo " + moneyFromCents(allocation),
            });
          }}>Revisar solicitud</button>
        </>
      )}
    </div>
  );
}
