"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { StatusBadge } from "@/components/ui/status-badge";
import { canAuthorize, confirmWarnings, countdown, operationLabel, secondsLeft } from "@/lib/ai/confirm";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { mxn } from "@/lib/domain/debts/rules";
import { dateLabel } from "@/lib/domain/agreements/rules";
import { AuthorizeControl } from "./authorize-control";
import { RecoveryNotice, useOperationRecovery } from "@/components/resilience/recovery";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";
import { playConfirmationCue } from "./confirmation-cue";

const subscribe = (tick: () => void) => {
  const timer = window.setInterval(tick, 1000);
  return () => window.clearInterval(timer);
};
const clock = () => Math.floor(Date.now() / 1000) * 1000;
const subscribeIdle = () => () => {};
const idleClock = () => 0;

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex min-h-11 items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-b-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={"text-right tabular-nums [overflow-wrap:anywhere] " + (strong ? "font-semibold text-ink" : "text-ink")}>{value}</dd>
    </div>
  );
}

/**
 * VARK Confirm: revisión visual a pantalla completa de una operación de riesgo alto o medio.
 * Es la única superficie que puede autorizar. El texto y la voz nunca llegan aquí.
 */
export function VarkConfirm({ offer, business, simulation = false, pending, result, audio, onAuthorize, onCorrect, onCancel, onClose, onRecovered }: {
  offer: Proposal | null;
  business: string;
  simulation?: boolean;
  pending: boolean;
  result?: Reply;
  audio?: ReactNode;
  onAuthorize: () => void;
  onCorrect: () => void;
  onCancel: () => void;
  onClose: () => void;
  onRecovered?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const outcome = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const detailId = useId();
  const now = useSyncExternalStore(offer ? subscribe : subscribeIdle, offer ? clock : idleClock, idleClock);
  const connection = useWorkspaceConnection();
  const recovery = useOperationRecovery("confirm:" + (offer?.id ?? ""), connection.business, "offer", offer?.id ?? "");
  const [checked, setChecked] = useState<{ id: string; state: "authorized" | "review" | "closed"; original?: Reply }>();
  const verified = checked?.id === offer?.id && checked?.original === result ? checked?.state : undefined;
  const clearRecovery = recovery.clear;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (offer && !element.open) {
      element.showModal();
      // El foco inicial va al título, no al botón de autorizar: Enter nunca autoriza por accidente.
      heading.current?.focus();
      playConfirmationCue();
    } else if (!offer && element.open) element.close();
  }, [offer]);
  useEffect(() => {
    if (result) outcome.current?.focus();
  }, [result]);
  useEffect(() => {
    if (result && !result.error && offer && recovery.waiting) queueMicrotask(clearRecovery);
  }, [clearRecovery, offer, recovery.waiting, result]);

  if (!offer) return <dialog ref={dialog} className="hidden" aria-hidden="true" />;
  const left = now ? secondsLeft(offer.expiresAt, now) : null;
  const expired = left === 0;
  const authorizable = (!result || verified === "review") && !pending && !recovery.waiting && connection.canSend
    && Boolean(now && canAuthorize(offer, now));
  const warnings = now ? confirmWarnings(offer, now) : [];
  const done = (result && !result.error) || verified === "authorized";
  const redirecting = Boolean(done && result?.redirectTo);
  const canRetry = Boolean(
    result?.error &&
    !pending && !recovery.waiting && connection.canSend && !verified &&
      !expired &&
      offer.kind === "checkout" &&
      !/venció|canceló|sesión|cambió/i.test(result.message),
  );
  function authorize() {
    if (!canSendNow(connection.canSend) || recovery.waiting || !offer || !canAuthorize(offer, Date.now())) return;
    recovery.start();
    setChecked(undefined);
    onAuthorize();
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} aria-describedby={detailId}
      onCancel={event => { event.preventDefault(); if (!pending) (done || recovery.waiting || !connection.canSend ? onClose : onCancel)(); }}
      className="vark-dialog vark-confirm fixed inset-0 m-auto overflow-hidden border border-line bg-petrol p-0 text-petrol-ink">
      <div className="flex h-full w-full flex-col">
        <header className="shrink-0 border-b border-on-dark/20">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <span className="flex shrink-0 items-center gap-2 text-sm font-bold">
              <span aria-hidden="true" className="grid size-8 place-items-center rounded-control bg-mint text-mint-ink">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m12 3 7 3v5c0 4.7-3 7.5-7 10-4-2.5-7-5.3-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" />
                </svg>
              </span>
              VARK Confirm
            </span>
            <div className="min-w-0 text-right">
              <p className="text-xs text-on-dark">Negocio activo</p>
              <p className="text-sm font-semibold [overflow-wrap:anywhere]">{business}</p>
            </div>
          </div>
        </header>

        <div role="region" aria-label="Resumen de la operación" tabIndex={0}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-offset-[-3px] focus-visible:outline-mint">
          <div className="mx-auto grid max-w-5xl items-start gap-4 px-4 py-4 sm:px-6 sm:py-8 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] md:gap-6">
            <section aria-labelledby={titleId} className="min-w-0 space-y-3">
              <h2 ref={heading} id={titleId} tabIndex={-1} className="ui-page-title rounded-control focus-visible:outline-mint">
                {operationLabel(offer)}
              </h2>
              <p id={detailId} className="max-w-[42ch] text-sm leading-relaxed text-on-dark sm:text-base">Revisa el efecto de la operación antes de autorizarla.</p>
              <div className="border-y border-on-dark/25 py-3 sm:py-5">
                {offer.amount && <p className="text-[clamp(2rem,1.5rem+2vw,3.25rem)] leading-tight font-semibold tracking-tight text-mint tabular-nums [overflow-wrap:anywhere]">{mxn(offer.amount)}</p>}
                <p className="text-base text-petrol-ink [overflow-wrap:anywhere]">{offer.concept}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={offer.risk === "high" ? "warning" : "info"}>
                  {offer.risk === "high" ? "Riesgo alto · requiere tu autorización" : "Riesgo medio · requiere tu autorización"}
                </StatusBadge>
                {simulation && <StatusBadge tone="neutral">Simulación · datos ficticios</StatusBadge>}
              </div>
              {!done && <p className="flex items-center gap-2 text-sm text-on-dark">
                <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="8" cy="8" r="6" /><path d="M8 5v3l2 1" /></svg>
                {expired ? "La propuesta venció" : left === null ? "Comprobando vigencia…" : "Vigente durante " + countdown(left)}
              </p>}
              <p role="status" className="sr-only">{expired && !done ? "La propuesta venció. Pídela de nuevo para revisar los datos actuales." : ""}</p>
            </section>

            <section aria-label="Datos de la operación" className="vark-confirm-summary min-w-0 space-y-4 rounded-panel bg-paper p-4 text-ink sm:p-5">
              {warnings.length > 0 && !done && (
                <ul className="space-y-2" aria-label="Advertencias">
                  {warnings.map(warning => <li key={warning} className="ui-alert bg-warning-bg text-warning-ink">{warning}</li>)}
                </ul>
              )}
              <dl className="border-y border-line">
                <Row label="Cliente" value={offer.customer ?? "Sin cliente"} strong />
                <Row label="Método" value={offer.method} />
                {offer.details && !offer.breakdown?.length && <Row label="Detalle" value={offer.details} />}
              </dl>

              {offer.breakdown?.length ? (
                <section aria-label="Desglose">
                  <h3 className="text-sm font-semibold">Desglose</h3>
                  <dl>
                    {offer.breakdown.map((item, index) => <Row key={index} label={item.label} value={mxn(item.amount)} />)}
                    {offer.amount && <Row label="Total" value={mxn(offer.amount)} strong />}
                  </dl>
                </section>
              ) : null}

              {offer.schedule?.length ? (
                <section aria-label="Calendario del acuerdo">
                  <h3 className="text-sm font-semibold">Calendario del acuerdo</h3>
                  <dl>{offer.schedule.map(item => <Row key={item.due} label={dateLabel(item.due)} value={mxn(item.amount)} />)}</dl>
                </section>
              ) : null}

              {(offer.current !== undefined || offer.estimate !== undefined) && (
                <dl className="grid grid-cols-2 gap-2">
                  {offer.current !== undefined && <div className="rounded-control bg-mist p-3"><dt className="text-xs text-muted">Saldo actual</dt>
                    <dd className="mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">{mxn(offer.current)}</dd></div>}
                  {offer.estimate !== undefined && <div className="rounded-control bg-mist p-3"><dt className="text-xs text-muted">Saldo resultante estimado</dt>
                    <dd className="mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">{mxn(offer.estimate)}</dd></div>}
                </dl>
              )}

              {result && (
                <div ref={outcome} tabIndex={-1} role="status" className="vark-motion-enter space-y-3 rounded-control">
                  {done && <StatusBadge tone="success">Operación autorizada</StatusBadge>}
                  <p className={result.error ? "ui-alert ui-alert-error" : "text-sm text-ink"}>{result.message}</p>
                  {result.link && <Link href={result.link.href} onClick={onClose} className="ui-button ui-button-secondary">{result.link.label}</Link>}
                </div>
              )}
              {audio}
            </section>
          </div>
        </div>

        <footer className="vark-confirm-footer shrink-0 border-t border-line bg-paper text-ink">
          <div className="mx-auto max-w-5xl px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-3">
            {!done && <RecoveryNotice waiting={!pending && recovery.waiting} looking={recovery.looking} message={recovery.message} verify={() => void recovery.verify(outcome => {
              if (outcome.state === "authorized" || outcome.state === "review" || outcome.state === "closed") {
                setChecked({ id: offer.id, state: outcome.state, original: result });
                recovery.clear();
                if (outcome.state === "authorized") onRecovered?.();
              }
            })} />}
            {verified === "authorized" && <p role="status" className="mb-2 text-sm">La autorización está registrada. Consulta el historial para ver el resultado.</p>}
            {verified === "closed" && <p role="status" className="mb-2 text-sm">La propuesta ya no está vigente. Vuelve a revisar los datos.</p>}
            {redirecting ? (
              <p role="status" className="flex min-h-12 items-center gap-2 text-sm font-semibold text-ink">
                <MotionSpinner /> Abriendo código QR CoDi…
              </p>
            ) : done ? (
              <button type="button" onClick={onClose} className="ui-button ui-button-primary w-full">Listo</button>
            ) : (
              <div className="grid items-start gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-5">
                {authorizable ? (
                  <AuthorizeControl key={offer.id} amount={offer.amount ? mxn(offer.amount) : undefined} onAuthorize={authorize} />
                ) : (
                  <p role="status" className="flex min-h-12 items-center gap-2 text-sm font-semibold text-muted">
                    {pending ? <><MotionSpinner /> Procesando solicitud…</> : !connection.canSend ? "Se requiere conexión para autorizar." : expired ? "Propuesta vencida" : result ? "Revisa el resultado." : "Revisa la propuesta."}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  {canRetry && (
                    <button type="button" onClick={authorize} disabled={pending} className="ui-button ui-button-primary">Reintentar</button>
                  )}
                  {recovery.waiting || !connection.canSend || verified === "closed"
                    ? <button type="button" onClick={onClose} disabled={pending} className="ui-button ui-button-ghost">Cerrar revisión</button>
                    : <>
                      <button type="button" onClick={onCancel} disabled={pending} className="ui-button ui-button-ghost">Cancelar</button>
                      <button type="button" onClick={onCorrect} disabled={pending} className="ui-button ui-button-secondary">Corregir</button>
                    </>}
                </div>
              </div>
            )}
          </div>
        </footer>
      </div>
    </dialog>
  );
}

/** Bloqueo de riesgo crítico. No hay botón para eludirlo. */
export function CriticalBlock({ message }: { message: string }) {
  return (
    <div role="alert" className="flex gap-3 rounded-panel border border-error-text/30 bg-error-bg p-4 text-error-text">
      <svg aria-hidden="true" className="mt-0.5 size-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="4" y="9" width="12" height="8" rx="1.5" /><path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
      </svg>
      <div className="space-y-1">
        <p className="text-sm font-semibold">Operación bloqueada · riesgo crítico</p>
        <p className="text-sm">{message}</p>
      </div>
    </div>
  );
}
