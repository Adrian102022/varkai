import "server-only";

import type { Prepared } from "@/lib/ai/contracts";
import type { Debt } from "@/lib/domain/debts/rules";
import { exactAmount, paymentMethods } from "@/lib/domain/debts/rules";
import { cents, decimal, sumSchedule, validateSchedule, type AgreementAction, type Installment, type ScheduleKind } from "./rules";
import type { Agreement } from "./store";

export function prepareAgreement(draft: {
  action: AgreementAction; debt: Debt; agreement?: Agreement; kind: ScheduleKind; schedule: Installment[]; notes: string; today: string;
}): { prepared?: Prepared; error?: string } {
  const { action, debt, agreement, kind, notes, today } = draft;
  if (action !== "create" && (agreement?.lifecycle !== "open" || agreement.debt_id !== debt.id)) return { error: "El acuerdo activo cambió. Vuelve a abrirlo." };
  if (action === "create" && agreement) return { error: "Este adeudo ya tiene un acuerdo activo. Puedes reprogramarlo desde su ficha." };
  if (notes.length > 500) return { error: "Escribe hasta 500 caracteres en las notas." };
  const schedule = action === "cancel" ? draft.schedule : validateSchedule(kind, draft.schedule, today);
  if (!schedule) return { error: "Revisa las fechas e importes. Las fechas deben ser distintas y estar en orden, desde hoy." };
  const committed = action === "cancel" ? agreement?.outstanding : sumSchedule(schedule);
  if (action !== "cancel" && (!committed || cents(committed) > cents(debt.pending_amount))) return { error: "El importe comprometido supera el saldo pendiente del adeudo." };
  return { prepared: {
    kind: "agreement",
    payload: { action, debt: debt.id, customer: debt.client_id, balance: debt.pending_amount, scheduleKind: kind, schedule, notes,
      ...(agreement && { agreement: agreement.id, version: String(agreement.version) }) },
    card: { title: action === "cancel" ? "Cancelar acuerdo" : action === "reschedule" ? "Reprogramar acuerdo" : kind === "promise" ? "Registrar promesa" : "Registrar plan de abonos",
      concept: debt.concept, customer: debt.client_name, current: debt.pending_amount, estimate: debt.pending_amount,
      amount: committed, method: "Compromiso de pago",
      details: action === "cancel" ? "Se cancelan las cuotas pendientes. Los abonos y el historial se conservan."
        : action === "reschedule" ? "El calendario nuevo sustituye las cuotas pendientes. Los abonos ya registrados se conservan."
          : "El compromiso se agrega al calendario sin registrar un abono.",
      schedule },
  } };
}

export function prepareAgreementPayment(debt: Debt, agreement: Agreement | undefined, rawAmount: string, method: string): { prepared?: Prepared; error?: string } {
  const amount = exactAmount(rawAmount.trim());
  if (!agreement || agreement.lifecycle !== "open" || agreement.debt_id !== debt.id) return { error: "El acuerdo activo cambió. Vuelve a abrirlo." };
  if (!amount || cents(amount) > cents(debt.pending_amount) || !Object.hasOwn(paymentMethods, method)) {
    return { error: "Indica un importe dentro del saldo y el método del pago que ya recibiste." };
  }
  return { prepared: { kind: "payment",
    payload: { debt: debt.id, customer: debt.client_id, balance: debt.pending_amount, amount, method,
      agreement: agreement.id, version: String(agreement.version) },
    card: { title: "Registrar abono", customer: debt.client_name, concept: debt.concept, amount, method: paymentMethods[method as keyof typeof paymentMethods],
      current: debt.pending_amount, estimate: decimal(cents(debt.pending_amount) - cents(amount)),
      details: "El abono cubre primero las cuotas pendientes más antiguas." },
  } };
}
