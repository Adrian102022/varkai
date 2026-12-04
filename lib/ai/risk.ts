import type { OfferKind, Slots } from "./contracts";
import type { Operation, Plan } from "./language";

export type Risk = "low" | "medium" | "high" | "critical";

const byOperation = {
  search: "low", history: "low", balance: "low", overdue: "low", status: "low",
  income: "low", receivables: "low", activity: "low", summary: "low",
  topDebtors: "low", pendingCustomers: "low",
  customers: "medium", debt: "high", payment: "high", checkout: "high",
  agreementPromise: "high", agreementPlan: "high", agreementChange: "high", agreementToday: "low", agreementOverdue: "low", agreementReminder: "low",
} satisfies Record<Operation, Risk>;

export function classifyRisk(plan: Plan, slots: Slots = {}): Risk {
  if (plan.kind === "intent") return byOperation[plan.intent.operation];
  if (plan.kind === "choice" && slots.pending && slots.selection) return byOperation[slots.pending.operation];
  const draft = slots.pending ?? slots.review;
  if (plan.kind === "clarify" && draft) return byOperation[draft.operation];
  return plan.kind === "blocked" || plan.kind === "unsupported" ? "critical" : "low";
}

export const offerRisk = { customer: "medium", debt: "high", payment: "high", checkout: "high", agreement: "high", reversal: "high" } satisfies Record<OfferKind, Risk>;
