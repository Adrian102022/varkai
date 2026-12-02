import type { createClient } from "@/lib/db/supabase/server";
import { decimalFromCents, type CheckoutMethod, type prepareCheckout } from "./rules";

type Client = Awaited<ReturnType<typeof createClient>>;
type ValidCheckout = NonNullable<ReturnType<typeof prepareCheckout>["data"]>;
type Item = { concept: string; quantity: number; unit_price: string; position: number };
type Receipt = { amount: string; received_amount: string | null; change_amount: string | null; verification: "manual" | "verified"; verify_provider: "local" | "pey" | null; paid_at: string };
export type CheckoutDebt = { id: string; status: string; pending_amount: string; due_date: string };
export type CheckoutOperation = {
  id: string;
  debt_id: string | null;
  modality: CheckoutMethod;
  total_amount: string;
  created_at: string;
  notes: string | null;
  customer: { name: string } | null;
  items: Item[];
  payment: Receipt | null;
};

const fields = "id,debt_id,modality,total_amount::text,created_at,notes,customer:customers(name),items:checkout_items(concept,quantity,unit_price::text,position),payment:checkout_payments(amount::text,received_amount::text,change_amount::text,verification,verify_provider,paid_at)";
export const checkoutPageSize = 20;

export function recordCheckout(supabase: Client, businessId: string, requestId: string, draft: ValidCheckout) {
  return supabase.rpc("create_checkout", {
    p_business_id: businessId,
    p_request_id: requestId,
    p_modality: draft.modality,
    p_client_id: draft.clientId || null,
    p_items: draft.items,
    p_notes: draft.notes || null,
    p_due_date: draft.dueDate,
    p_received_amount: draft.received === null ? null : decimalFromCents(draft.received),
  });
}

export function listCheckoutOperations(supabase: Client, businessId: string, page: number) {
  return supabase.from("checkout_operations").select(fields, { count: "exact" })
    .eq("business_id", businessId).order("created_at", { ascending: false }).order("id")
    .order("position", { referencedTable: "items" })
    .range((page - 1) * checkoutPageSize, page * checkoutPageSize - 1)
    .overrideTypes<CheckoutOperation[], { merge: false }>();
}

export function readCheckoutOperation(supabase: Client, businessId: string, id: string) {
  return supabase.from("checkout_operations").select(fields).eq("business_id", businessId).eq("id", id)
    .order("position", { referencedTable: "items" }).maybeSingle()
    .overrideTypes<CheckoutOperation, { merge: false }>();
}

export async function readCheckoutDebts(supabase: Client, businessId: string, debtIds: string[]) {
  if (!debtIds.length) return { data: {} as Record<string, CheckoutDebt>, error: null };
  const { data, error } = await supabase.from("debt_balances").select("id,status,pending_amount::text,due_date")
    .eq("business_id", businessId).in("id", debtIds)
    .overrideTypes<CheckoutDebt[], { merge: false }>();
  return { data: Object.fromEntries((data ?? []).map(debt => [debt.id, debt])), error };
}

