"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { paymentRefreshMs, shouldPollPayment } from "@/lib/payments/refresh";

type Connection = "ready" | "offline" | "unavailable" | "session";
type Snapshot = { state: string; attempt: string | null; events: number };

export function PaymentAutoRefresh({ business, paymentId, state, attempt, expiresAt, events }: Snapshot & {
  business: string; paymentId: string; expiresAt: string;
}) {
  const router = useRouter();
  const [connection, setConnection] = useState<Connection>("ready");
  const active = useRef<AbortController | null>(null);
  const check = useCallback(async () => {
    if (active.current) return;
    if (!navigator.onLine) {
      setConnection("offline");
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    const timeout = window.setTimeout(() => controller.abort("timeout"), 8_000);
    try {
      const params = new URLSearchParams({ negocio: business, pago: paymentId });
      const response = await fetch("/api/pay/status?" + params, { cache: "no-store", signal: controller.signal });
      if (response.status === 401) {
        setConnection("session");
        return;
      }
      if (!response.ok) {
        setConnection("unavailable");
        return;
      }
      const current: Snapshot = await response.json();
      setConnection("ready");
      if (current.state !== state || current.attempt !== attempt || current.events !== events) router.refresh();
    } catch {
      if (controller.signal.reason !== "dispose") setConnection(navigator.onLine ? "unavailable" : "offline");
    } finally {
      window.clearTimeout(timeout);
      if (active.current === controller) active.current = null;
    }
  }, [business, paymentId, state, attempt, events, router]);

  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") void check();
    };
    const offline = () => setConnection("offline");
    const canPoll = () => shouldPollPayment({ state, attempt, expiresAt, now: Date.now() });
    const timer = canPoll() ? window.setInterval(() => {
      if (canPoll()) visible();
      else window.clearInterval(timer);
    }, paymentRefreshMs) : undefined;
    window.addEventListener("offline", offline);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      if (timer !== undefined) window.clearInterval(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      active.current?.abort("dispose");
      active.current = null;
    };
  }, [check, state, attempt, expiresAt]);

  return (
    <div className="space-y-2">
      {connection !== "ready" && <p role="status" className="ui-alert bg-warning-bg text-warning-ink">
        {connection === "session" ? "Vuelve a iniciar sesión para consultar el pago." :
          connection === "offline" ? "Sin conexión. Mostramos el último estado disponible." :
            "No pudimos consultar el estado. Mostramos el último estado disponible."}
      </p>}
      <div className="flex justify-end">
        <button type="button" className="ui-button ui-button-ghost" onClick={check}>Actualizar estado</button>
      </div>
    </div>
  );
}
