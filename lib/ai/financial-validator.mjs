import { plain, spokenAmount } from "./language.ts";
import { writes } from "./interpretation-schema.mjs";
import { classifyRisk } from "./risk.ts";
import { buildAction, explicitCodi, noAction } from "./action-engine.mjs";

const nameKey = value => plain(value).trim().replace(/\s+/g, " ");
const cents = amount => BigInt(amount.replace(".", ""));
const exact = value => typeof value === "string" && /^\d{1,12}\.\d\d$/.test(value) && spokenAmount(value) === value;
const financial = new Set(["debt", "payment", "charge", "codi", "compound"]);
const usesCustomer = new Set(["balance", "search", "history"]);

export function toToolPlan(plan) {
  if (plan.d === "block") return { kind: "blocked" };
  if (plan.d === "hold") return { kind: "cancel" };
  if (plan.d === "clarify") return { kind: "clarify", fields: {} };
  const { i, d: decision, period, ...fields } = plan;
  const operation = i === "customer" ? "customers" : ["charge", "codi", "compound"].includes(i) ? "checkout" : i;
  const result = {
    kind: "intent",
    intent: { operation, ...fields, ...(i === "compound" ? { composed: true } : {}),
      ...(i === "codi" && !fields.concept ? { debtOnly: true } : {}),
      ...(period === "last_week" ? { lastWeek: true } : {}) },
  };
  // The mapping is used only on server-validated plans; there is no authority in the semantic envelope.
  return decision === "read" || decision === "propose" ? result : { kind: "unsupported" };
}

/**
 * Read-only financial validation for a server-authorized snapshot.
 * Existing production tools and RPCs still re-read balances and authorize any actual mutation.
 */
export function evaluateAction(input, semantic, snapshot) {
  const { access, directory = [], ledger = [], requests = [] } = snapshot;
  const sameScope = input.context?.state === "active" && input.context.business === access?.business &&
    input.context.scope === access?.scope && input.context.actor === access?.actor;
  const context = sameScope ? input.context : null;
  const members = directory.filter(row => row.business === access?.business);
  const built = buildAction({ ...input, context }, semantic, members.map(row => row.name));
  const { plan: candidate, evidence } = built;
  const result = (plan, reason, claims) => ({
    candidate, evidence, plan, reason, ...(claims ? { claims } : {}),
    risk: classifyRisk(toToolPlan(plan)), requiresHuman: plan.d === "propose",
  });
  const ask = reason => result(noAction("clarify", candidate.i), reason);
  if (!access?.verified || !access.actor || !access.scope || !access.business) return result(noAction("block"), "workspace_denied");
  if (candidate.d !== "read" && candidate.d !== "propose") return result(candidate, built.reason);
  if ((candidate.d === "propose") !== writes.has(candidate.i)) return ask("incorrect_operation");
  if (candidate.d === "propose" && !access.mayPrepare) return result(noAction("block"), "proposal_denied");
  const people = candidate.customer ? members.filter(row => nameKey(row.name) === nameKey(candidate.customer)) : [];
  if (candidate.i === "customer" && people.length) return ask("customer_exists");
  if (candidate.i !== "customer" && candidate.customer && people.length !== 1) return ask("customer_unresolved");
  if (usesCustomer.has(candidate.i) && people.length !== 1) return ask("customer_required");
  const person = people[0];
  if (candidate.i === "status" && requests.filter(row =>
    row.business === access.business && row.reference.toUpperCase() === candidate.reference?.toUpperCase()).length !== 1) return ask("reference_unresolved");

  if (financial.has(candidate.i) && !exact(candidate.amount)) return ask("invalid_amount");
  if (candidate.amount && candidate.allocation && (!exact(candidate.allocation) ||
    cents(candidate.amount) + cents(candidate.allocation) > 99999999999999n)) return ask("invalid_total");
  if (candidate.method === "codi" &&
    (!["codi", "compound"].includes(candidate.i) || (!explicitCodi(input.text) &&
      !(sameScope && context.draft?.args.method === "codi" && context.draft.i === candidate.i && evidence.context === "active_draft")))) {
    return ask("codi_without_evidence");
  }
  if (candidate.i === "charge" && candidate.method && candidate.method !== "efectivo") return ask("unsupported_checkout_method");
  const needsDebt = ["payment", "compound"].includes(candidate.i) || (candidate.i === "codi" && !candidate.concept);
  let debt;
  if (needsDebt) {
    const matching = ledger.filter(row => row.business === access.business && row.customer === person?.id &&
      exact(row.balance) && (!candidate.debtConcept || nameKey(row.concept) === nameKey(candidate.debtConcept)));
    if (matching.length !== 1) return ask("debt_unresolved");
    debt = matching[0];
    const amount = candidate.i === "compound" ? candidate.allocation : candidate.amount;
    if (cents(amount) > cents(debt.balance)) return ask("exceeds_balance");
  }
  return result(candidate, "validated", { ...(person ? { customer: person.id } : {}), ...(debt ? { debt: debt.id } : {}) });
}
