"use client";

import { useRouter } from "next/navigation";
import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/db/supabase/client";
import { paymentRefreshMs } from "@/lib/payments/refresh";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";

type SyncState = "synced" | "reconnecting" | "offline";

export function PaymentSyncObserver({
  business,
  initialFingerprint,
  showStatus = true,
}: {
  business: string;
  initialFingerprint: string;
  showStatus?: boolean;
}) {
  const router = useRouter();
  const { canSend, phase } = useWorkspaceConnection();
  const [status, setStatus] = useState<SyncState>(() =>
    typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "synced",
  );
  const fingerprintRef = useRef(initialFingerprint);
  const activeRef = useRef(true);
  const inFlightRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fingerprintRef.current = initialFingerprint;
  }, [initialFingerprint]);

  const checkActive = useCallback(async () => {
    if (!activeRef.current || inFlightRef.current || !canSendNow(canSend) || document.hidden) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setStatus("offline");
      return;
    }
    const controller = new AbortController();
    inFlightRef.current = controller;
    try {
      const response = await fetch("/api/pay/active?negocio=" + encodeURIComponent(business), {
        cache: "no-store",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
      });
      if (!activeRef.current || controller.signal.aborted) return;
      if (response.status === 401 || response.status === 404) {
        return;
      }
      if (!response.ok) {
        setStatus("reconnecting");
        return;
      }
      const data = (await response.json()) as { fingerprint?: unknown };
      if (!activeRef.current || controller.signal.aborted) return;
      setStatus("synced");
      if (typeof data.fingerprint === "string" && data.fingerprint !== fingerprintRef.current) {
        fingerprintRef.current = data.fingerprint;
        startTransition(() => router.refresh());
      }
    } catch {
      if (activeRef.current && !controller.signal.aborted) {
        setStatus(typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "reconnecting");
      }
    } finally {
      if (inFlightRef.current === controller) inFlightRef.current = null;
    }
  }, [business, canSend, router]);

  useEffect(() => {
    activeRef.current = true;
    let realtimeCleanup: (() => void) | null = null;

    try {
      const supabase = createClient();
      const channel = supabase
        .channel("vark-pay-sync-" + business)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "payment_requests", filter: "business_id=eq." + business },
          () => { void checkActive(); },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "pey_qr_attempts", filter: "business_id=eq." + business },
          () => { void checkActive(); },
        )
        .subscribe();
      realtimeCleanup = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      // Realtime opcional: el respaldo por sondeo autenticado mantiene sincronizados todos los dispositivos.
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkActive();
      }
    }, phase === "unstable" ? paymentRefreshMs * 2 : paymentRefreshMs);

    const handleVisible = () => {
      if (document.visibilityState === "visible") {
        void checkActive();
      }
    };
    const handleOnline = () => {
      setStatus("reconnecting");
      void checkActive();
    };
    const handleOffline = () => { inFlightRef.current?.abort(); setStatus("offline"); };
    const handleManualSync = () => { void checkActive(); };

    window.addEventListener("focus", handleManualSync);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("vark:pay-sync", handleManualSync);
    document.addEventListener("visibilitychange", handleVisible);

    return () => {
      activeRef.current = false;
      inFlightRef.current?.abort();
      inFlightRef.current = null;
      window.clearInterval(timer);
      window.removeEventListener("focus", handleManualSync);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("vark:pay-sync", handleManualSync);
      document.removeEventListener("visibilitychange", handleVisible);
      realtimeCleanup?.();
    };
  }, [business, checkActive, phase]);

  if (!canSend || (!showStatus && status === "synced")) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        status === "offline"
          ? "rounded-control border border-danger-border bg-danger-bg px-3 py-1.5 text-xs font-medium text-danger-text"
          : status === "reconnecting"
            ? "rounded-control border border-warn-border bg-warn-bg px-3 py-1.5 text-xs font-medium text-warn-text"
            : "inline-flex items-center gap-1.5 rounded-full bg-paper-soft px-2.5 py-1 text-xs font-medium text-muted"
      }
    >
      <span
        aria-hidden="true"
        className={
          status === "offline"
            ? "size-2 rounded-full bg-danger-ink"
            : status === "reconnecting"
              ? "size-2 animate-pulse rounded-full bg-warn-ink"
              : "size-2 rounded-full bg-mint"
        }
      />
      {status === "offline"
        ? "Sin conexión. La sincronización se reanudará al volver."
        : status === "reconnecting"
          ? "Reconectando sincronización de pagos…"
          : "Sincronizado en este negocio"}
    </div>
  );
}

export function PaymentDetailRealtimeBridge({ business, paymentId }: { business: string; paymentId: string }) {
  const router = useRouter();
  const { canSend } = useWorkspaceConnection();

  useEffect(() => {
    let cleanup: (() => void) | null = null;
    let timer: number | undefined;
    const refresh = () => {
      if (!canSendNow(canSend) || document.hidden || timer !== undefined) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        if (canSendNow(canSend) && !document.hidden) startTransition(() => router.refresh());
      }, 350);
    };

    try {
      const supabase = createClient();
      const channel = supabase
        .channel("vark-pay-detail-" + paymentId)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "payment_requests", filter: "id=eq." + paymentId },
          refresh,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "pey_qr_attempts", filter: "business_id=eq." + business },
          payload => {
            const next = payload.new as { request_id?: string } | null;
            if (!next?.request_id || next.request_id === paymentId) refresh();
          },
        )
        .subscribe();
      cleanup = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      // PaymentAutoRefresh mantiene el respaldo periódico cuando Realtime no está disponible.
    }

    return () => {
      window.clearTimeout(timer);
      cleanup?.();
    };
  }, [business, canSend, paymentId, router]);

  return null;
}
