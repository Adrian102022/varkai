import type { createClient } from "@/lib/db/supabase/server";
import type { Debt, Payment } from "./rules";

type Client = Awaited<ReturnType<typeof createClient>>;
type Option = { id: string; name: string; contact: string | null };
type Overview = { pending_count: number; overdue_count: number; paid_count: number; total_pending: string };
const debtFields = "id,client_id,client_name,created_by,concept,description,original_amount::text,total_paid::text,pending_amount::text,due_date,created_at,status";
const paymentFields = "id,created_by,amount::text,payment_method,reference,notes,paid_at,reversal_of,reversed,reversible";
export const debtsPageSize = 24;
export const paymentsPageSize = 24;

export function listDebts(
  supabase: Client,
  businessId: string,
  { search, status, customer, fromDue, untilDue, openOnly, page = 1, size = debtsPageSize }: {
    search?: string; status?: string; customer?: string; page?: number; size?: number;
    fromDue?: string; untilDue?: string; openOnly?: boolean;
  },
) {
  const query = supabase.from("debt_balances").select(debtFields, { count: "exact" })
    .eq("business_id", businessId).order("due_date").order("id").range((page - 1) * size, page * size - 1);
  if (search) query.filter("concept", "imatch", search.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&"));
  if (status === "vigentes") query.in("status", ["pendiente", "parcial"]);
  else if (status) query.eq("status", status);
  if (customer) query.eq("client_id", customer);
  if (fromDue) query.gte("due_date", fromDue);
  if (untilDue) query.lte("due_date", untilDue);
  if (openOnly) query.gt("pending_amount", 0);
  return query.overrideTypes<Debt[], { merge: false }>();
}

export function readDebt(supabase: Client, businessId: string, debtId: string) {
  return supabase.from("debt_balances").select(debtFields)
    .eq("business_id", businessId).eq("id", debtId).maybeSingle()
    .overrideTypes<Debt, { merge: false }>();
}

export function listPayments(supabase: Client, businessId: string, debtId: string, page: number) {
  return supabase.from("debt_payment_history").select(paymentFields, { count: "exact" })
    .eq("business_id", businessId).eq("debt_id", debtId).order("paid_at", { ascending: false }).order("id")
    .range((page - 1) * paymentsPageSize, page * paymentsPageSize - 1)
    .overrideTypes<Payment[], { merge: false }>();
}

export function readReversiblePayment(supabase: Client, businessId: string, debtId: string, paymentId: string) {
  return supabase.from("debt_payment_history").select(paymentFields)
    .eq("business_id", businessId).eq("debt_id", debtId).eq("id", paymentId).eq("reversible", true)
    .maybeSingle().overrideTypes<Payment, { merge: false }>();
}

export function debtOverview(supabase: Client, businessId: string, customer?: string) {
  return supabase.rpc("debt_overview", { p_business_id: businessId, p_client_id: customer ?? null })
    .single().overrideTypes<Overview, { merge: false }>();
}

export async function debtCustomerOptions(supabase: Client, businessId: string) {
  const options: Option[] = [];
  const size = 250;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await supabase.from("customers").select("id,name,contact")
      .eq("business_id", businessId).order("name").order("id").range(offset, offset + size - 1);
    if (error) return { options: [], error };
    options.push(...data.map(({ id, name, contact }) => ({ id, name: contact ? name + " · " + contact : name, contact })));
    if (data.length < size) return { options, error: null };
  }
}
