import { isCustomerId } from "../domain/customers/rules.ts";

export const waitingForReceipt = "La respuesta se interrumpió. Consulta el resultado antes de volver a enviar.";
export const needsConnection = "Restablece la conexión para enviar. Puedes seguir editando el borrador.";
export type RecoveryKind = "checkout" | "codi" | "debt_payment" | "offer";

export async function withDeadline<T>(request: Promise<T>, limit = 35_000) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([request, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("request_deadline")), limit);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

export async function readOperationOutcome(business: string, kind: RecoveryKind, request: string) {
  const query = new URLSearchParams({ negocio: business, tipo: kind, solicitud: request });
  const response = await fetch("/api/recovery?" + query, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("status_unavailable");
  const outcome = await response.json() as { id?: unknown; state?: string; debt?: string };
  if (!isCustomerId(outcome.id) && outcome.state !== "missing") throw new Error("status_unavailable");
  return outcome;
}
