import { maxCheckoutItems, toCents } from "@/lib/domain/checkout/rules";
import { isCustomerId, normalizeCustomerText } from "@/lib/domain/customers/rules";
import { exactAmount, textValue } from "@/lib/domain/debts/rules";

export type VerifyFormData = {
  request: string; items: { concept: string; unit_price: string; quantity: string }[];
  client: string; debt: string; debtAmount: string | null; notes: string; totalCents: bigint;
};

// Validación compartida por la simulación local y el emisor Pey. PostgreSQL vuelve a validar todo.
export function parseVerifyForm(form: FormData): { error: string } | { data: VerifyFormData } {
  const request = textValue(form, "request");
  const serialized = textValue(form, "items");
  const client = textValue(form, "client");
  const debt = textValue(form, "debt");
  const rawDebtAmount = textValue(form, "debt_amount");
  const debtAmount = debt ? exactAmount(rawDebtAmount) : null;
  const notes = textValue(form, "notes");
  if (!isCustomerId(request) || serialized.length > 24_000 || (client && !isCustomerId(client))
    || (debt && (!isCustomerId(debt) || !debtAmount)) || (!debt && rawDebtAmount) || [...notes].length > 500) {
    return { error: "Revisa el cliente, el adeudo y su importe." };
  }
  let items: unknown;
  try { items = JSON.parse(serialized); } catch { return { error: "Revisa los conceptos." }; }
  if (!Array.isArray(items) || items.length > maxCheckoutItems || (!items.length && !debt)) return { error: "Agrega una partida o un adeudo." };
  const normalized = [];
  let totalCents = debtAmount ? toCents(debtAmount) ?? BigInt(0) : BigInt(0);
  for (const line of items) {
    const concept = normalizeCustomerText(line?.concept);
    const price = typeof line?.unit_price === "string" ? exactAmount(line.unit_price.trim()) : null;
    if ((line?.concept != null && typeof line.concept !== "string") || [...concept].length > 120 || !price || typeof line?.quantity !== "string" || !/^[1-9]\d{0,2}$/.test(line.quantity)) {
      return { error: "Revisa el concepto, el precio y la cantidad de cada partida." };
    }
    normalized.push({ concept, unit_price: price, quantity: line.quantity });
    totalCents += (toCents(price) ?? BigInt(0)) * BigInt(line.quantity);
  }
  return { data: { request, items: normalized, client, debt, debtAmount, notes, totalCents } };
}
