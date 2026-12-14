"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { BusinessMembership } from "@/lib/businesses/server";
import { connectionDelay, networkHintIsSlow, type ConnectionIssue, type ConnectionPhase } from "@/lib/resilience/connection";

type Snapshot = { phase: ConnectionPhase; verified: boolean; issue?: ConnectionIssue };
const initial: Snapshot = { phase: "online", verified: true };
const context = createContext({ ...initial, userId: "", business: "", canSend: true, check: () => {} });
const copy: Record<Exclude<ConnectionPhase, "online">, string> = {
  offline: "Sin conexión. Mostramos los últimos datos disponibles y conservamos tus borradores.",
  unstable: "Tu conexión está lenta. Los datos pueden estar desactualizados.",
  reconnecting: "Restableciendo conexión…",
  server_unavailable: "No podemos conectar con VARK. Los datos pueden estar desactualizados.",
  syncing: "Actualizando información…",
};

export function useWorkspaceConnection() {
  return useContext(context);
}

export function WorkspaceResilience({ userId, memberships, children }: {
  userId: string; memberships: BusinessMembership[]; children: ReactNode;
}) {
  const search = useSearchParams();
  const requested = search.get("negocio");
  const business = memberships.find(item => item.business.id === requested)?.business.id ?? memberships[0].business.id;
  return <ConnectionSession key={userId + ":" + business} userId={userId} business={business}>{children}</ConnectionSession>;
}

function ConnectionSession({ userId, business, children }: { userId: string; business: string; children: ReactNode }) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState(initial);
  const [restoring, setRestoring] = useState(false);
  const [refreshing, start] = useTransition();
  const refresh = useRef<() => void>(() => {});
  const check = useCallback(() => refresh.current(), []);

  useEffect(() => {
    let running: AbortController | undefined;
    let timer: number;
    let disposed = false;
    let failures = 0;
    let needsRefresh = false;
    let lastProbe = 0;
    let issue: ConnectionIssue | undefined;

    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      if (!disposed) timer = window.setTimeout(() => void probe(), delay);
    };
    const offline = () => {
      window.clearTimeout(timer);
      running?.abort();
      needsRefresh = true;
      setSnapshot({ phase: "offline", verified: false, issue });
    };
    async function probe(force = false) {
      if (disposed || running || (!force && (document.hidden || issue))) return;
      if (!navigator.onLine) { offline(); return; }
      const controller = new AbortController();
      running = controller;
      const started = performance.now();
      lastProbe = Date.now();
      try {
        const response = await fetch("/api/connection?negocio=" + encodeURIComponent(business), {
          cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6500)]),
        });
        if (controller.signal.aborted || disposed) return;
        if (response.status === 401 || response.status === 403) {
          issue = response.status === 401 ? "session" : "business";
          setSnapshot({ phase: "server_unavailable", verified: false, issue });
          return;
        }
        if (!response.ok) throw new Error("connection_unavailable");
        const identity = await response.json() as { user?: string };
        if (controller.signal.aborted || disposed) return;
        if (identity.user !== userId) {
          issue = "session";
          setSnapshot({ phase: "server_unavailable", verified: false, issue });
          return;
        }
        issue = undefined;
        setRestoring(false);
        const hint = (navigator as Navigator & { connection?: { effectiveType?: string; saveData?: boolean } }).connection;
        const weak = performance.now() - started > 1250 || networkHintIsSlow(hint);
        failures = 0;
        if (needsRefresh) {
          needsRefresh = false;
          start(() => router.refresh());
        }
        setSnapshot({ phase: weak ? "unstable" : "online", verified: true });
        schedule(connectionDelay(0, weak));
      } catch {
        if (controller.signal.aborted || disposed) return;
        needsRefresh = true;
        failures++;
        setSnapshot({ phase: failures === 1 ? "unstable" : "server_unavailable", verified: false, issue });
        schedule(connectionDelay(failures, false));
      } finally {
        if (running === controller) running = undefined;
      }
    }
    const reconnect = () => {
      if (!navigator.onLine) { offline(); return; }
      if (running?.signal.aborted) running = undefined;
      needsRefresh = true;
      setSnapshot({ phase: "reconnecting", verified: false, issue });
      void probe(true);
    };
    const visible = () => {
      if (!document.hidden && Date.now() - lastProbe >= 15_000) void probe();
    };
    const restored = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setRestoring(true);
      reconnect();
    };
    refresh.current = reconnect;
    if (!navigator.onLine) schedule(0);
    else {
      lastProbe = Date.now();
      schedule(12_000);
    }
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", offline);
    window.addEventListener("focus", visible);
    window.addEventListener("pageshow", restored);
    document.addEventListener("visibilitychange", visible);
    return () => {
      disposed = true;
      running?.abort();
      window.clearTimeout(timer);
      refresh.current = () => {};
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", offline);
      window.removeEventListener("focus", visible);
      window.removeEventListener("pageshow", restored);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [business, router, start, userId]);

  const phase = refreshing && snapshot.verified ? "syncing" : snapshot.phase;
  const value = { ...snapshot, phase, userId, business, check, canSend: snapshot.verified && !refreshing };
  return <context.Provider value={value}>
    <div data-vark-connection={phase} className="contents">
      <div className="contents" hidden={Boolean(snapshot.issue || restoring)} inert={Boolean(snapshot.issue || restoring)}
        style={snapshot.issue || restoring ? { display: "none" } : undefined}>
        {children}
      </div>
      {snapshot.issue && <main className="vark-workspace-width space-y-4 py-10">
        <h1 className="ui-page-title">{snapshot.issue === "session" ? "Vuelve a iniciar sesión" : "Revisa el acceso al negocio"}</h1>
        <p role="status" className="text-muted">{snapshot.issue === "session" ? "La sesión ya no está disponible." : "Tu cuenta ya no tiene acceso a este negocio."}</p>
        <Link href={snapshot.issue === "session" ? "/iniciar-sesion" : "/app"} className="ui-button ui-button-primary">
          {snapshot.issue === "session" ? "Iniciar sesión" : "Ir al panel"}
        </Link>
      </main>}
      {restoring && !snapshot.issue && <main className="vark-workspace-width space-y-4 py-10">
        <h1 className="ui-page-title">Comprobando la sesión</h1>
        <p role="status" className="text-muted">{phase === "online" ? copy.reconnecting : copy[phase]}</p>
        {phase === "offline" || phase === "server_unavailable" ? <button type="button" onClick={check} className="ui-button ui-button-secondary">Reintentar</button> : null}
      </main>}
    </div>
  </context.Provider>;
}

export function ConnectionStatus() {
  const { phase, check } = useWorkspaceConnection();
  return <div role="status" aria-live="polite" className={phase === "online" ? "sr-only" : "border-t border-line bg-subtle"}>
    {phase !== "online" && <div className="vark-workspace-width flex items-center justify-between gap-2 py-1 text-xs font-medium text-ink">
      <span>{copy[phase]}</span>
      {phase === "server_unavailable" && <button type="button" onClick={check} className="min-h-8 shrink-0 rounded-control px-2 font-semibold text-action">Reintentar</button>}
    </div>}
  </div>;
}
