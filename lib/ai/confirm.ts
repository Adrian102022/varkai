// Reglas puras de VARK Confirm. Sin imports de Next.js para poder probarlas con Node.
import type { OfferKind, Proposal } from "./contracts";

export const operationLabels: Record<OfferKind, string> = {
  customer: "Alta de cliente", debt: "Adeudo nuevo", payment: "Abono recibido", checkout: "Cobro", agreement: "Acuerdo de pago", reversal: "Reversión de abono",
};

export function operationLabel(offer: Pick<Proposal, "kind" | "title" | "method">) {
  if (offer.kind === "agreement") return offer.title;
  if (offer.kind !== "checkout") return operationLabels[offer.kind];
  if (/compuesto/i.test(offer.title)) return "Cobro compuesto";
  return /codi/i.test(offer.method) ? "Solicitud CoDi" : "Cobro";
}

export function secondsLeft(expiresAt: string, now: number) {
  const end = Date.parse(expiresAt);
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
}

export function countdown(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

/** Advertencias que el comerciante debe leer antes de autorizar. Todas salen de datos del servidor. */
export function confirmWarnings(offer: Proposal, now: number) {
  const warnings: string[] = [];
  if (secondsLeft(offer.expiresAt, now) === 0) warnings.push("La propuesta venció. Pídela de nuevo para revisar los datos actuales.");
  if (offer.kind === "checkout") {
    warnings.push(/codi/i.test(offer.method)
      ? "Autorizar prepara la solicitud CoDi. El pago se considera recibido solo cuando VARK Verify lo concilie."
      : "Autorizar prepara el borrador. El cobro se registra después, en el punto de cobro.");
  }
  if (offer.kind === "payment") warnings.push("Registra dinero que ya recibiste. No genera un cobro ni una solicitud.");
  if (offer.kind === "reversal") warnings.push("El importe regresa al saldo pendiente y queda un movimiento de corrección en el historial.");
  if (offer.kind === "debt") warnings.push("Aumenta el saldo pendiente del cliente.");
  if (offer.kind === "agreement") warnings.push("El acuerdo organiza el seguimiento. El saldo solo cambia cuando se registra un abono recibido.");
  if (offer.current !== undefined && offer.estimate !== undefined && offer.estimate.startsWith("-")) {
    warnings.push("El saldo resultante sería negativo.");
  }
  return warnings;
}

export function canAuthorize(offer: Proposal, now: number) {
  return /^[0-9a-f]{64}$/.test(offer.digest) && (offer.risk === "high" || offer.risk === "medium") && secondsLeft(offer.expiresAt, now) > 0;
}
