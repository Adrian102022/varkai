import { exactAmount } from "../debts/rules.ts";

export type Installment = { due: string; amount: string };
export type ScheduleKind = "promise" | "plan";
export type AgreementAction = "create" | "reschedule" | "cancel";
export const frequencies = ["weekly", "quincenal", "monthly", "custom"] as const;
export type Frequency = typeof frequencies[number];
export const maxInstallments = 24;

export const states = {
  pending: "Pendiente", partial: "Parcialmente cumplido", fulfilled: "Cumplido",
  overdue: "Vencido", cancelled: "Cancelado", rescheduled: "Reprogramado",
} as const;
export const origins = { manual: "Abono manual", verified: "Bancario verificado", simulation: "Simulación local" } as const;
export const events = { created: "Acuerdo registrado", rescheduled: "Acuerdo reprogramado", cancelled: "Acuerdo cancelado",
  payment: "Abono asignado", fulfilled: "Acuerdo cumplido", reversal: "Abono revertido" } as const;

const dayFormat = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" });
const hundred = BigInt(100);
const zero = BigInt(0);
export const dateLabel = (value: string) => dayFormat.format(new Date(value + "T00:00:00Z"));
export const validDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "0001-01-01"
  && new Date(value + "T00:00:00Z").toJSON()?.slice(0, 10) === value;

export function agreementUrl(business: string, params: Record<string, string | undefined> = {}) {
  const query = new URLSearchParams({ negocio: business });
  for (const [name, value] of Object.entries(params)) if (value) query.set(name, value);
  return "/app/acuerdos?" + query;
}

export function cents(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(2, "0"));
}

export function decimal(value: bigint) {
  return value / hundred + "." + String(value % hundred).padStart(2, "0");
}

export function sumSchedule(entries: Installment[]) {
  return decimal(entries.reduce((sum, entry) => sum + cents(entry.amount), zero));
}

export function validateSchedule(kind: ScheduleKind, entries: Installment[], today: string) {
  if (kind === "promise" ? entries.length !== 1 : entries.length < 2 || entries.length > maxInstallments) return null;
  const clean: Installment[] = [];
  for (const entry of entries) {
    const amount = exactAmount(entry.amount.trim());
    if (!amount || !validDay(entry.due) || entry.due < today || entry.due <= (clean.at(-1)?.due ?? "")) return null;
    clean.push({ due: entry.due, amount });
  }
  return clean;
}

export function divideSchedule(amount: string, first: string, count: number, frequency: Exclude<Frequency, "custom">): Installment[] {
  if (!exactAmount(amount) || !validDay(first) || !Number.isInteger(count) || count < 2 || count > maxInstallments) return [];
  const total = cents(amount);
  const slots = BigInt(count);
  if (total < slots) return [];
  const anchor = new Date(first + "T00:00:00Z");
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(anchor);
    if (frequency === "monthly") {
      date.setUTCDate(1);
      date.setUTCMonth(anchor.getUTCMonth() + i + 1, 0);
      date.setUTCDate(Math.min(anchor.getUTCDate(), date.getUTCDate()));
    } else {
      date.setUTCDate(anchor.getUTCDate() + i * (frequency === "weekly" ? 7 : 15));
    }
    const roundingCent = BigInt(i) < total % slots ? BigInt(1) : zero;
    return { due: date.toISOString().slice(0, 10), amount: decimal(total / slots + roundingCent) };
  });
}

export const reminderTones = { friendly: "Amable", professional: "Profesional", direct: "Directo y respetuoso" } as const;
export type ReminderTone = keyof typeof reminderTones;

export function reminderText(name: string, money: string, due: string, tone: ReminderTone) {
  const date = dateLabel(due);
  switch (tone) {
    case "friendly": return `Hola, ${name}. Te recordamos que acordamos un abono de ${money} para el ${date}. Gracias por tu apoyo.`;
    case "professional": return `Hola, ${name}. Te escribimos para dar seguimiento al abono acordado de ${money} con fecha del ${date}. Si necesitas revisar el acuerdo, puedes responder a este mensaje.`;
    case "direct": return `Hola, ${name}. El abono acordado es de ${money} y la fecha es el ${date}. Si necesitas cambiarla, avísanos. Gracias.`;
  }
}

export function whatsappNumber(contact: string | null) {
  const value = contact?.trim() ?? "";
  if (!/^\+?[\d\s().-]+$/.test(value)) return undefined;
  const digits = value.replace(/\D/g, "");
  if (!value.startsWith("+") && /^\d{10}$/.test(digits)) return "52" + digits;
  return /^52\d{10}$/.test(digits) || (value.startsWith("+") && /^[1-9]\d{9,14}$/.test(digits)) ? digits : undefined;
}
