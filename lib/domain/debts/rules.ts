export const debtStatuses = {
  pendiente: "Pendiente",
  parcial: "Parcial",
  pagado: "Pagado",
  vencido: "Vencido",
} as const;

export const paymentMethods = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  otro: "Otro",
} as const;

export type Debt = {
  id: string;
  client_id: string;
  client_name: string;
  created_by: string;
  concept: string;
  description: string | null;
  original_amount: string;
  total_paid: string;
  pending_amount: string;
  due_date: string;
  created_at: string;
  status: keyof typeof debtStatuses;
};

export type Payment = {
  id: string;
  created_by: string;
  amount: string;
  payment_method: keyof typeof paymentMethods;
  reference: string | null;
  notes: string | null;
  paid_at: string;
  reversal_of: string | null;
  reversed: boolean;
  reversible: boolean;
};

export function debtUrl(businessId: string, options: Record<string, string> = {}) {
  return "/app/adeudos?" + new URLSearchParams({ ...options, negocio: businessId }).toString();
}

export function textValue(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function exactAmount(value: string) {
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const integral = BigInt(whole);
  const cents = fraction.padEnd(2, "0");
  return integral > BigInt(0) || cents !== "00" ? integral.toString() + "." + cents : null;
}

export function mxn(value: string) {
  const [whole, fraction = ""] = value.split(".");
  const negative = whole.startsWith("-");
  const pesos = BigInt(negative ? whole.slice(1) : whole);
  return (negative ? "-$" : "$") + new Intl.NumberFormat("es-MX").format(pesos) + "." + fraction.padEnd(2, "0").slice(0, 2) + " MXN";
}

export function validDueDate(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
