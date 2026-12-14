// Reglas puras de la actualización automática de un pago. La pantalla solo vuelve a leer el estado persistido.
export const paymentRefreshMs = 4_000;
// Margen tras el vencimiento para reflejar un webhook tardío (quedará en revisión si llega fuera de tiempo).
export const lateWebhookMarginMs = 5 * 60_000;
const delayedPeyRefreshMs = 30_000;
const peyRefreshWindowMs = 24 * 60 * 60_000;

export function canRetryPeyReceipt(input: { provider?: string; state: string; attempt: string | null; expiresAt: string; now: number }) {
  return input.provider === "pey" && input.state === "processing" && input.attempt === "created"
    && input.now <= Date.parse(input.expiresAt) + peyRefreshWindowMs;
}

export function paymentRefreshDelay(input: { state: string; attempt: string | null; expiresAt: string; now: number; provider?: string }) {
  if (input.state !== "pending" && input.state !== "processing") return null;
  if (input.attempt === "failed" || input.attempt === "ambiguous") return null;
  const expires = Date.parse(input.expiresAt);
  if (!Number.isFinite(expires)) return null;
  if (input.now <= expires + lateWebhookMarginMs) return paymentRefreshMs;
  return input.provider === "pey" && input.attempt === "created" && input.now <= expires + peyRefreshWindowMs
    ? delayedPeyRefreshMs : null;
}

export function paymentDisplayState(state: string, expired: boolean) {
  return state === "pending" && expired ? "expired" : state;
}

// Vencimiento que Pey aplica al QR: inicia cuando Pey lo creó.
export function qrDeadline(finishedAt: string | null, expirationSeconds: number) {
  const created = finishedAt ? Date.parse(finishedAt) : NaN;
  return Number.isFinite(created) ? created + expirationSeconds * 1000 : null;
}

export function remainingLabel(deadline: number, now: number) {
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
