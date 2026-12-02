import "server-only";

import type { createClient } from "@/lib/db/supabase/server";
import { isCustomerId, normalizeCustomerText } from "@/lib/domain/customers/rules";
import { exactAmount } from "@/lib/domain/debts/rules";
import { readDebt } from "@/lib/domain/debts/store";
import type { CheckoutDraft } from "./contracts";

export async function readAiCheckoutDraft(supabase: Awaited<ReturnType<typeof createClient>>, business: string, id: string) {
  const result = await supabase.rpc("ai_checkout_draft", { p_business: business, p_offer: id });
  if (result.error || !result.data || typeof result.data !== "object") return null;
  const draft = result.data as Partial<CheckoutDraft>;
  const concept = normalizeCustomerText(draft.concept);
  const amount = typeof draft.amount === "string" ? exactAmount(draft.amount) : null;
  if (!amount || !concept || concept.length > 120
    || (draft.customer !== undefined && !isCustomerId(draft.customer))
    || (draft.method !== undefined && draft.method !== "codi" && draft.method !== "efectivo")) return null;
  if (!draft.debt) return { amount, concept, customer: draft.customer, method: draft.method } satisfies CheckoutDraft;
  const allocation = typeof draft.allocation === "string" ? exactAmount(draft.allocation) : null;
  if (!allocation || !isCustomerId(draft.debt) || draft.method !== "codi" || !draft.customer) return null;
  const current = await readDebt(supabase, business, draft.debt);
  if (current.error || current.data?.client_id !== draft.customer || current.data.pending_amount !== Reflect.get(result.data, "balance")) return null;
  return { amount, concept, customer: draft.customer, method: draft.method, debt: draft.debt, allocation,
    debtOnly: draft.debtOnly === "true" ? "true" : undefined } satisfies CheckoutDraft;
}
