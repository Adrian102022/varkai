// Reglas puras de la actualización automática de un pago. La pantalla solo vuelve a leer el estado persistido.
export const paymentRefreshMs = 4_000;
// Margen tras el vencimiento para reflejar un webhook tardío (quedará en revisión si llega fuera de tiempo).
export const lateWebhookMarginMs = 5 * 60_000;

export function shouldPollPayment(input: { state: string; attempt: string | null; expiresAt: string; now: number }) {
  if (input.state !== "pending" && input.state !== "processing") return false;
  if (input.attempt === "failed" || input.attempt === "ambiguous") return false;
  const expires = Date.parse(input.expiresAt);
  return Number.isFinite(expires) && input.now <= expires + lateWebhookMarginMs;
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
