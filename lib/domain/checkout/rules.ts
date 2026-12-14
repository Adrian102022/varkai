import { isCustomerId, normalizeCustomerText } from "../customers/rules.ts";
import { exactAmount, mxn, validDueDate } from "../debts/rules.ts";

export const maxCheckoutItems = 30;
const maxCents = BigInt("99999999999999");
const centsPerPeso = BigInt(100);
const zero = BigInt(0);
export const checkoutMethods = { cash: "Efectivo", credit: "Fiado", codi: "CoDi" } as const;
export type CheckoutMethod = keyof typeof checkoutMethods;

export type CheckoutLine = { concept: string; unit_price: string; quantity: string };

export type CheckoutInput = {
  modality: string;
  items: unknown;
  clientId: string;
  dueDate: string;
  received: string;
  notes: string;
};

export function checkoutUrl(businessId: string, params: Record<string, string> = {}) {
  return "/app/cobros?" + new URLSearchParams({ ...params, negocio: businessId }).toString();
}

export function toCents(amount: string) {
  const exact = exactAmount(amount.trim());
  return exact === null ? null : BigInt(exact.replace(".", ""));
}

export function decimalFromCents(cents: bigint) {
  return (cents / centsPerPeso).toString() + "." + (cents % centsPerPeso).toString().padStart(2, "0");
}

export function moneyFromCents(cents: bigint) {
  return mxn(decimalFromCents(cents));
}

export function lineSubtotal(line: CheckoutLine) {
  const cents = toCents(line.unit_price);
  return cents !== null && /^[1-9]\d{0,2}$/.test(line.quantity) ? cents * BigInt(line.quantity) : null;
}

export function checkoutTotal(lines: CheckoutLine[]) {
  let total = zero;
  for (const line of lines) {
    const subtotal = lineSubtotal(line);
    if (subtotal === null) return null;
    total += subtotal;
  }
  return total > zero && total <= maxCents ? total : null;
}

export function prepareCheckout(input: CheckoutInput) {
  const { modality, clientId } = input;
  if (modality !== "cash" && modality !== "credit") return { error: "Selecciona Efectivo o Fiado." };
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > maxCheckoutItems) {
    return { error: "Agrega de 1 a 30 conceptos." };
  }
  const items: CheckoutLine[] = [];
  for (const [index, item] of input.items.entries()) {
    if (!item || (item.concept != null && typeof item.concept !== "string") || typeof item.unit_price !== "string" || typeof item.quantity !== "string") {
      return { error: "Revisa los datos del concepto " + (index + 1) + "." };
    }
    const concept = normalizeCustomerText(item.concept);
    const unitPrice = exactAmount(item.unit_price.trim());
    if ((modality === "credit" && !concept) || [...concept].length > 120 || !unitPrice || !/^[1-9]\d{0,2}$/.test(item.quantity)) {
      return { error: "Revisa el concepto " + (index + 1) + ". Captura un importe positivo con hasta dos decimales y una cantidad de 1 a 999." };
    }
    items.push({ concept, unit_price: unitPrice, quantity: item.quantity });
  }
  const total = checkoutTotal(items);
  if (total === null) return { error: "El total supera el importe permitido." };
  if (clientId && !isCustomerId(clientId)) return { error: "Selecciona un cliente válido." };
  const notes = input.notes.trim();
  if ([...notes].length > 500) return { error: "Usa hasta 500 caracteres en las notas." };
  if (modality === "credit") {
    if (!clientId || !validDueDate(input.dueDate)) return { error: "Para fiado, selecciona un cliente y su fecha de vencimiento." };
    return { data: { modality: "credit" as const, clientId, items, notes, total, dueDate: input.dueDate, received: null } };
  }
  const received = toCents(input.received);
  if (received === null || received < total) return { error: "El efectivo recibido debe cubrir el total de la operación." };
  return { data: { modality: "cash" as const, clientId, items, notes, total, dueDate: null, received } };
}
