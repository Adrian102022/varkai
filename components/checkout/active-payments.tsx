"use client";

import Link from "next/link";
import { useRef, useSyncExternalStore } from "react";
import { FinancialMotionStatus } from "@/components/motion/feedback";
import { SectionCard } from "@/components/ui/section-card";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { mxn } from "@/lib/domain/debts/rules";
import { payChannels } from "@/lib/payments/presentation";
import { paymentDisplayState, remainingLabel } from "@/lib/payments/refresh";
import type { ActivePaymentItem } from "@/lib/payments/requests";
import { PaymentSyncObserver } from "./payment-sync";
import { CopyReference } from "./verify-records";

function subscribeClock(callback: () => void) {
  const timer = window.setInterval(callback, 1000);
  return () => window.clearInterval(timer);
}
const readClock = () => Math.floor(Date.now() / 1000) * 1000;
const serverClock = () => null;

const stateLabels: Record<string, string> = {
  pending: "Esperando pago",
  processing: "Pago recibido",
  confirmed: "Pago verificado",
  failed: "Fallido",
  expired: "Pago vencido",
  cancelled: "Cancelado",
  review: "Error de conciliación",
};

function QrFullDialog({
  source,
  simulated,
  amount,
  concept,
}: {
  source: string;
  simulated: boolean;
  amount: string;
  concept: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="ui-button ui-button-secondary px-3 py-1.5 text-xs"
      >
        Ampliar QR
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Código QR para pagar"
        onClick={event => {
          if (event.target === dialogRef.current) dialogRef.current.close();
        }}
        className="m-auto w-[min(92vw,32rem)] rounded-panel border border-line bg-paper p-5 text-ink backdrop:bg-ink/70"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-base font-semibold">
              {simulated ? "Simulación sin validez bancaria" : "Escanea con tu banco (CoDi)"}
            </p>
            <p className="text-sm text-muted">
              {amount} · {concept}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="ui-button ui-button-ghost"
          >
            Cerrar
          </button>
        </div>
        <div className="mx-auto mt-4 w-full max-w-sm rounded-panel border border-line bg-white p-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR generado en el servidor */}
          <img
            src={source}
            alt={simulated ? "QR de simulación sin validez bancaria" : "Código QR para pagar con CoDi"}
            width={384}
            height={384}
            className="block h-auto w-full [image-rendering:pixelated]"
          />
        </div>
      </dialog>
    </>
  );
}

function ActivePaymentCard({
  business,
  item,
  now,
  compact,
}: {
  business: string;
  item: ActivePaymentItem;
  now: number;
  compact: boolean;
}) {
  const { request, attempt, presentation, qrImage, deadline } = item;
  const expired = request.state === "pending" && Number.isFinite(deadline) && now >= deadline;
  const display = paymentDisplayState(request.state, expired);
  const simulated = request.provider === "local";
  const channel = presentation?.channel ?? (attempt ? "qr" : undefined);
  const channelLabel = channel ? payChannels[channel] : "CoDi";
  const concept = attempt?.concept ?? presentation?.concept ?? "Cobro CoDi";
  const stateLabel = display === "confirmed" && simulated ? "Confirmado · Simulación local" : (stateLabels[display] ?? "Esperando pago");
  const motionState = (display === "processing" || display === "confirmed" || display === "failed" || display === "expired" || display === "review")
    ? display
    : "pending";
  const amountText = mxn(request.amount);
  const showQr = display === "pending" && Boolean(qrImage);

  return (
    <article
      className="flex flex-col gap-3 rounded-panel border border-line bg-paper p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
      data-testid={"active-payment-" + request.id}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <FinancialMotionStatus state={motionState} label={stateLabel} announce={false} />
          <span className="text-xs font-medium text-muted">
            {channelLabel}
            {simulated ? " · Simulación local" : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <p className="text-lg font-semibold text-ink tabular-nums">{amountText}</p>
          <p className="min-w-0 truncate text-sm font-medium text-ink">{concept}</p>
          {request.customer?.name && (
            <p className="text-xs text-muted">· {request.customer.name}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span>Ref. {request.reference}</span>
          {display === "pending" && Number.isFinite(deadline) && (
            <span className="font-medium text-ink tabular-nums">
              Vigencia: {remainingLabel(deadline, now)}
            </span>
          )}
          {display === "processing" && (
            <span className="text-ink">Esperando confirmación de VARK Verify…</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Link
            href={checkoutUrl(business, { pago: request.id })}
            className="ui-button ui-button-primary px-3 py-1.5 text-xs"
          >
            {showQr ? "Ver QR y seguimiento" : "Ver detalle del pago"}
          </Link>
          <CopyReference reference={request.reference} />
          {showQr && qrImage && (
            <QrFullDialog source={qrImage} simulated={simulated} amount={amountText} concept={concept} />
          )}
        </div>
      </div>

      {showQr && qrImage && !compact && (
        <div className="shrink-0 self-start rounded-control border border-line bg-white p-2 sm:self-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- QR generado en el servidor */}
          <img
            src={qrImage}
            alt={simulated ? "QR de simulación sin validez bancaria" : "Código QR para pagar con CoDi"}
            width={116}
            height={116}
            className="block size-28 [image-rendering:pixelated]"
          />
        </div>
      )}
    </article>
  );
}

export function ActivePaymentsPanel({
  business,
  items,
  observedAt,
  initialFingerprint,
  compact = false,
}: {
  business: string;
  items: ActivePaymentItem[];
  observedAt: number;
  initialFingerprint: string;
  compact?: boolean;
}) {
  const clientNow = useSyncExternalStore(subscribeClock, readClock, serverClock);
  const now = clientNow ?? observedAt;

  if (!items.length) {
    return (
      <PaymentSyncObserver
        business={business}
        initialFingerprint={initialFingerprint}
        showStatus={false}
      />
    );
  }

  return (
    <SectionCard className="space-y-3" id="cobros-activos">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">
            {items.length === 1 ? "Cobro CoDi activo" : "Cobros CoDi activos"}
          </h2>
          <p className="text-xs text-muted">
            Visible al instante en cualquier dispositivo autorizado de este negocio.
          </p>
        </div>
        <PaymentSyncObserver
          business={business}
          initialFingerprint={initialFingerprint}
          showStatus
        />
      </div>
      <div className="space-y-2.5">
        {items.map(item => (
          <ActivePaymentCard
            key={item.request.id}
            business={business}
            item={item}
            now={now}
            compact={compact}
          />
        ))}
      </div>
    </SectionCard>
  );
}
