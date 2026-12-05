import type { CheckoutDraft } from "../ai/contracts.ts";
import { peyConcept } from "../integrations/pey/client.ts";
import { normalizePublicConcept } from "./presentation.ts";

export function buildCoDiFormDataFromDraft(offerId: string, draft: CheckoutDraft) {
  const form = new FormData();
  form.set("request", offerId);
  form.set(
    "items",
    draft.debtOnly === "true"
      ? "[]"
      : JSON.stringify([{ concept: draft.concept, unit_price: draft.amount, quantity: "1" }]),
  );
  form.set("client", draft.debt ? "" : (draft.customer ?? ""));
  form.set("debt", draft.debt ?? "");
  form.set("debt_amount", draft.debt ? (draft.allocation ?? "") : "");
  form.set("notes", "");
  form.set("pay_channel", "qr");
  const publicConcept = peyConcept(draft.concept) || normalizePublicConcept(draft.concept) || "Cobro CoDi";
  form.set("pay_concept", publicConcept);
  return form;
}
