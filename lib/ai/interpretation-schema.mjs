export const decisions = ["read", "propose", "clarify", "hold", "block"];
export const intents = ["none", "balance", "search", "history", "customer", "debt", "payment", "charge", "codi",
  "compound", "status", "income", "receivables", "overdue", "activity", "summary"];
export const fields = ["customer", "amount", "allocation", "concept", "due", "method", "reference", "period", "debtConcept"];
export const writes = new Set(["customer", "debt", "payment", "charge", "codi", "compound"]);
export const schema = {
  type: "object",
  additionalProperties: false,
  required: ["d", "i", ...fields],
  properties: { d: { type: "string" }, i: { type: "string" },
    ...Object.fromEntries(fields.map(field => [field, { type: ["string", "null"] }])) },
};
