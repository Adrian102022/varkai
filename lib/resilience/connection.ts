export type ConnectionPhase = "online" | "offline" | "unstable" | "reconnecting" | "server_unavailable" | "syncing";
export type ConnectionIssue = "session" | "business";

export const requestDeadline = 12_000;

export function connectionDelay(failures: number, slow: boolean) {
  if (failures > 0) return [3000, 10_000, 30_000][Math.min(failures - 1, 2)];
  return slow ? 45_000 : 60_000;
}

export function serviceUnavailable(error: { status?: number; name?: string; code?: string } | null | undefined) {
  return Boolean(error && (error.status === 0 || (error.status ?? 0) >= 500 || error.name === "AuthRetryableFetchError"
    || error.name === "AbortError" || error.name === "TimeoutError" || error.code === "PGRST003"));
}

export function networkHintIsSlow(connection?: { effectiveType?: string; saveData?: boolean }) {
  return connection?.saveData === true || ["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "");
}

export function canSendNow(available: boolean) {
  return available && (typeof navigator === "undefined" || navigator.onLine !== false);
}
