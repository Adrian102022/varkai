"use client";

import { ReceiptDownload } from "./receipt-download";

import Link from "next/link";
import { useCallback, useState, useSyncExternalStore } from "react";
import { financialDate } from "@/components/debts/debt-display";
import { FinancialMotionStatus } from "@/components/motion/feedback";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";
import { paymentDisplayState } from "@/lib/payments/refresh";
import type { PaymentRequest, readRequest } from "@/lib/payments/requests";

const labels: Record<string, string> = {
  pending: "Esperando pago", processing: "Pago recibido", confirmed: "Pago verificado", failed: "Fallido",
  expired: "Pago vencido", cancelled: "Cancelado", review: "Error de conciliación",
};
const reasons: Record<string, string> = {
  unknown_reference: "Referencia sin solicitud", already_confirmed: "Solicitud ya liquidada",
  request_not_open: "Solicitud cerrada", request_identity: "Identificador de solicitud discrepante o ausente",
  recipient: "Cuenta receptora discrepante o ausente", currency: "Moneda discrepante",
  concept: "Concepto discrepante",
  amount: "Importe discrepante", payment_time: "Pago fuera de la ventana permitida", balance_changed: "El saldo disponible cambió",
};

function PaymentState({ request, state, announce = false }: { request: PaymentRequest; state: string; announce?: boolean }) {
  if (state === "confirmed") return <FinancialMotionStatus state="confirmed" announce={announce}
    label={request.provider === "local" ? "Confirmado · Simulación local" : labels.confirmed} />;
  if (state === "cancelled") return <StatusBadge>Cancelado</StatusBadge>;
  if (state === "processing" || state === "failed" || state === "expired" || state === "review") {
    return <FinancialMotionStatus state={state} label={labels[state]} announce={announce} />;
  }
  return <FinancialMotionStatus state="pending" label={labels.pending} announce={announce} />;
}

export function CopyReference({ reference }: { reference: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Silently fail - browser clipboard may be unavailable
    }
  };
  return (
    <div className="flex items-center gap-2">
      <code className="bg-canvas px-2 py-0.5 rounded text-xs font-mono text-ink break-all [overflow-wrap:anywhere] md:break-all">{reference}</code>
      <button
        type="button"
        onClick={handleCopy}
        className="ui-button ui-button-ghost size-11 shrink-0 p-0 sm:w-auto sm:px-2.5"
        aria-label="Copiar referencia"
      >
        {copied ? (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
            <path d="M2 8l3 3 8-8" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
            <rect x="3" y="3" width="10" height="10" rx="2" />
            <line x1="3" y1="7" x2="13" y2="7" />
          </svg>
        )}
        <span className="hidden sm:inline">{copied ? "Copiado" : "Copiar"}</span>
      </button>
    </div>
  );
}

export function VerifyHistory({ rows, business, page, more, observedAt }: {
  rows: PaymentRequest[]; business: string; page: number; more: boolean; observedAt: number;
}) {
  return (
    <SectionCard>
      {rows.length ? <ul className="divide-y divide-line" aria-label="Historial de pagos">
        {rows.map(request => <li key={request.id} className="vark-payment-row p-4 hover:bg-subtle sm:px-6">
            <div className="min-w-0">
              <CopyReference reference={request.reference} />
              <p className="text-sm text-muted">{request.customer?.name ?? "Sin cliente"} · {request.provider === "local" ? "Simulación local" : "CoDi Pey"}</p>
              <time className="text-xs text-muted" dateTime={request.created_at}>{financialDate(request.created_at)}</time>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="space-y-1 text-right"><p className="font-semibold tabular-nums">{mxn(request.amount)}</p>
                <PaymentState request={request} state={paymentDisplayState(request.state, observedAt >= Date.parse(request.expires_at))} /></div>
              <Link href={checkoutUrl(business, { pago: request.id })} className="ui-button ui-button-ghost"
                aria-label={"Ver pago " + request.reference}>Ver pago</Link>
            </div>
        </li>)}
      </ul> : <div className="p-4"><EmptyState title="Aún no hay solicitudes de pago" /></div>}
      {(page > 1 || more) && <nav aria-label="Páginas de pagos" className="flex justify-end gap-2 border-t border-line p-2">
        {page > 1 && <Link className="ui-button ui-button-ghost" href={checkoutUrl(business, { vista: "pagos", pagina: String(page - 1) })}>Anterior</Link>}
        {more && <Link className="ui-button ui-button-ghost" href={checkoutUrl(business, { vista: "pagos", pagina: String(page + 1) })}>Siguiente</Link>}
      </nav>}
    </SectionCard>
  );
}

function formatPaymentDate(request: PaymentRequest, state: string, expiresAt: string) {
  if (state === "pending") {
    return (
      <span>Vence el <time dateTime={expiresAt}>{financialDate(expiresAt)}</time></span>
    );
  }
  if (state === "confirmed" && request.confirmed_at) {
    return (
      <span>Confirmado el <time dateTime={request.confirmed_at}>{financialDate(request.confirmed_at)}</time></span>
    );
  }
  if (state === "failed" && request.confirmed_at) {
    return (
      <span>Fallido el <time dateTime={request.confirmed_at}>{financialDate(request.confirmed_at)}</time></span>
    );
  }
  if (state === "expired") {
    return (
      <span>Venció el <time dateTime={expiresAt}>{financialDate(expiresAt)}</time></span>
    );
  }
  return null;
}

export function VerifyReceipt({ business, payment, balance, deadline, observedAt }: {
  business: string; payment: Awaited<ReturnType<typeof readRequest>>; balance?: string; deadline: number; observedAt: number;
}) {
  const request = payment.request.data;
  const pending = request?.state === "pending";
  const subscribe = useCallback((notify: () => void) => {
    const remaining = deadline - Date.now();
    if (!pending || !Number.isFinite(remaining) || remaining <= 0) return () => {};
    const timer = window.setTimeout(notify, remaining);
    return () => window.clearTimeout(timer);
  }, [pending, deadline]);
  const expired = useSyncExternalStore(subscribe, () => Date.now() >= deadline, () => observedAt >= deadline);
  if (!request) return null;
  const state = paymentDisplayState(request.state, expired);
  const expiresAt = Number.isFinite(deadline) ? new Date(deadline).toISOString() : request.expires_at;
  const paymentDateInfo = formatPaymentDate(request, state, expiresAt);
  // Un QR admite varios pagos: cualquier evidencia en revisión sobre una solicitud liquidada es dinero a revisar, nunca un ingreso duplicado.
  const extraEvidence = request.state === "confirmed" && (payment.events.data ?? []).some(event => event.outcome === "review");

  return (
    <div className="vark-motion-enter vark-verification-layout">
      <SectionCard className="space-y-4 p-4 sm:p-6">
        <header className="space-y-2 border-b border-line pb-3">
          <h2 className="text-lg font-semibold tracking-tight">VARK Verify</h2>
          <PaymentState request={request} state={state} announce />
          <p className="text-sm font-medium text-muted">{request.confirmed_at ? "Comprobante interno" : "Solicitud de pago"}</p>
          {payment.presentation.data?.concept && <p className="break-words text-sm font-semibold">{payment.presentation.data.concept}</p>}
          <CopyReference reference={request.reference} />
          <p className="text-sm text-muted">{request.customer?.name ?? "Sin cliente"} · {request.provider === "local" ? "Simulación local" : "CoDi Pey"} · Sin validez fiscal</p>
          {paymentDateInfo && <p className="text-sm text-muted">{paymentDateInfo}</p>}
        </header>
        {extraEvidence && <p role="alert" className="ui-alert bg-warning-bg text-warning-ink">
          {request.provider === "local"
            ? "Hay evidencia simulada en revisión. Se guardó aparte y el saldo se conserva."
            : "Llegó otro pago o un pago con diferencias. Se guardó aparte y el saldo se conserva. Revisa la evidencia en el portal de Pey."}
        </p>}
        <dl className="grid grid-cols-2 gap-4 py-2 text-sm [overflow-wrap:anywhere]">
          <div><dt className="text-muted">Solicitado</dt><dd className="font-semibold tabular-nums">{mxn(request.amount)}</dd></div>
          <div><dt className="text-muted">Confirmado</dt><dd className="font-semibold tabular-nums">{request.state === "confirmed" ? mxn(request.amount) : "—"}</dd></div>
          <div><dt className="text-muted">Venta o servicio</dt><dd className="tabular-nums">{mxn(request.sale_amount)}</dd></div>
          <div><dt className="text-muted">Al adeudo</dt><dd className="tabular-nums">{mxn(request.debt_amount)}</dd></div>
          {balance && <div><dt className="text-muted">Saldo actual del adeudo</dt><dd className="font-semibold tabular-nums">{mxn(balance)}</dd></div>}
        </dl>
        {request.state === "confirmed" && payment.receiptEvidence.data && (
          <ReceiptDownload key={business + ":" + request.id} business={business} payment={request.id} />
        )}
        <div className="flex flex-wrap gap-2">
          {request.operation_id && <Link href={checkoutUrl(business, { folio: request.operation_id })} className="ui-button ui-button-secondary">Ver conceptos</Link>}
          {request.debt_id && <Link href={debtUrl(business, { folio: request.debt_id })} className="ui-button ui-button-secondary">Ver adeudo</Link>}
        </div>
      </SectionCard>
      <SectionCard className="min-w-0 space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Historial del pago</h2>
        {payment.history.error ? <p role="alert" className="text-sm">No se pudo cargar el historial.</p> : <ol className="vark-payment-timeline">
          {payment.history.data.map((event, index) => <li className="flex flex-wrap justify-between gap-1 py-2 text-sm" key={index}>
            <span className="font-semibold">{labels[event.state] ?? event.state}</span>
            <time className="text-muted" dateTime={event.changed_at}>{financialDate(event.changed_at)}</time>
          </li>)}
        </ol>}
        <h2 className="border-t border-line pt-4 text-lg font-semibold">Evidencia de conciliación</h2>
        {payment.events.error ? <p role="alert" className="text-sm">No se pudo cargar la evidencia.</p> : payment.events.data.length ?
          <ul className="space-y-2">{payment.events.data.map(event => <li className="rounded-control bg-canvas p-3 text-sm" key={event.transaction_id}>
            <p className="font-semibold">{event.outcome === "applied" ? "Aplicado" : "Revisión"} · {event.currency === "MXN" ? mxn(event.amount) : event.amount + " " + event.currency}</p>
            <p className="mt-1 break-all text-muted">Transacción {event.transaction_id}</p>
            <time className="text-muted" dateTime={event.paid_at}>{financialDate(event.paid_at)}</time>
            {event.reason && <p>{reasons[event.reason] ?? event.reason}</p>}
          </li>)}</ul> : <EmptyState title="Aún no hay evidencia" />}
      </SectionCard>
    </div>
  );
}
