"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { canRetryPeyReceipt, paymentRefreshDelay } from "@/lib/payments/refresh";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";

type Connection = "ready" | "offline" | "unavailable" | "session";
type Snapshot = { state: string; attempt: string | null; events: number };
type Reconciliation = "waiting" | "unavailable" | "conflict" | "inactive";
const verificationIntervalMs = 30_000;

export function PaymentAutoRefresh({ business, paymentId, state, attempt, expiresAt, events, provider }: Snapshot & {
  business: string; paymentId: string; expiresAt: string; provider: "pey" | "local";
}) {
  const router = useRouter();
  const { canSend, phase } = useWorkspaceConnection();
  const [connection, setConnection] = useState<Connection>("ready");
  const [reconciliation, setReconciliation] = useState<Reconciliation>();
  const [checking, setChecking] = useState(false);
  const active = useRef<AbortController | null>(null);
  const nextVerification = useRef(0);
  const firstCheck = useRef(true);
  const check = useCallback(async (manual = false, readingOnly = false) => {
    if (active.current) return;
    if (!navigator.onLine) {
      setConnection("offline");
      return;
    }
    if (!canSendNow(canSend)) return;
    const controller = new AbortController();
    active.current = controller;
    const now = Date.now();
    const eligible = canRetryPeyReceipt({ provider, state, attempt, expiresAt, now });
    const verify = eligible && !readingOnly && (manual || (phase === "online" && now >= nextVerification.current));
    if (verify) nextVerification.current = now + verificationIntervalMs;
    if (manual || verify) setChecking(true);
    const timeout = window.setTimeout(() => controller.abort("timeout"), verify ? 30_000 : 8_000);
    try {
      const params = new URLSearchParams({ negocio: business, pago: paymentId });
      const response = await fetch("/api/pay/status?" + params, {
        cache: "no-store", signal: controller.signal,
        ...(verify ? { method: "POST", headers: { "X-Vark-Reconcile": "1" } } : {}),
      });
      if (response.status === 401) {
        setConnection("session");
        return;
      }
      if (!response.ok) {
        setConnection("unavailable");
        return;
      }
      const current: Snapshot & { reconciliation?: Reconciliation } = await response.json();
      setConnection("ready");
      if (verify || current.state !== "processing") setReconciliation(current.reconciliation);
      else if (!eligible && provider === "pey" && attempt === "created") setReconciliation("inactive");
      if (manual || current.state !== state || current.attempt !== attempt || current.events !== events) router.refresh();
    } catch {
      if (controller.signal.reason !== "dispose") {
        if (verify) setReconciliation("unavailable");
        else setConnection(navigator.onLine ? "unavailable" : "offline");
      }
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) active.current = null;
      if (!active.current) setChecking(false);
    }
  }, [business, paymentId, state, attempt, events, expiresAt, provider, router, canSend, phase]);

  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") void check(false, true);
    };
    const offline = () => { active.current?.abort("dispose"); setConnection("offline"); };
    let timer: number | undefined;
    let disposed = false;
    function schedule() {
      const delay = paymentRefreshDelay({ state, attempt, expiresAt, provider, now: Date.now() });
      if (disposed || delay === null) return;
      timer = window.setTimeout(async () => {
        if (document.visibilityState === "visible") await check();
        schedule();
      }, phase === "unstable" ? delay * 2 : delay);
    }
    if (canRetryPeyReceipt({ state, attempt, expiresAt, provider, now: Date.now() }) && document.visibilityState === "visible" && canSend) {
      void check(false, !firstCheck.current);
      firstCheck.current = false;
    }
    schedule();
    window.addEventListener("offline", offline);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      disposed = true;
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      active.current?.abort("dispose");
      active.current = null;
    };
  }, [check, state, attempt, expiresAt, provider, phase, canSend]);

  return (
    <div className="space-y-2">
      {connection !== "ready" && <p role="status" className="ui-alert bg-warning-bg text-warning-ink">
        {connection === "session" ? "Vuelve a iniciar sesión para consultar el pago." :
          connection === "offline" ? "Sin conexión. Mostramos el último estado disponible." :
            "No pudimos consultar el estado. Mostramos el último estado disponible."}
      </p>}
      {connection === "ready" && state === "processing" && reconciliation && reconciliation !== "waiting" &&
        <p role="status" className="ui-alert bg-warning-bg text-warning-ink">
          {reconciliation === "unavailable" && <strong className="block">Error de conciliación</strong>}
          {reconciliation === "conflict" ? "Pey registró varios pagos para este QR. Revisa las transacciones en el portal de Pey." :
            reconciliation === "inactive" ? "Terminó el plazo de comprobación automática. Consulta el movimiento en el portal de Pey." :
              "No se pudo comprobar el pago con Pey. Puedes reintentar con la misma solicitud."}
        </p>}
      <div className="flex justify-end">
        <button type="button" className="ui-button ui-button-ghost" disabled={checking || !canSend}
          onClick={() => void check(true)}>
          {checking ? "Consultando…" : state === "processing" && reconciliation === "unavailable" ? "Reintentar verificación" : "Actualizar estado"}
        </button>
      </div>
    </div>
  );
}
