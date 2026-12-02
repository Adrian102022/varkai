import type { createClient } from "@/lib/db/supabase/server";
import type { Payment } from "./rules";

type Client = Awaited<ReturnType<typeof createClient>>;
export type DashboardActivity = {
  id: string;
  debtId: string;
  concept: string;
  customer: string;
  amount: string;
  date: string;
  method?: Payment["payment_method"];
  reversal?: boolean;
};

export async function countCustomersWithBalance(supabase: Client, businessId: string) {
  const pageSize = 250;
  let count = 0;
  let lastCustomer: string | undefined;
  for (;;) {
    const query = supabase.from("debt_balances").select("client_id")
      .eq("business_id", businessId).gt("pending_amount", 0).order("client_id").limit(pageSize);
    if (lastCustomer) query.gt("client_id", lastCustomer);
    const { data, error } = await query.overrideTypes<{ client_id: string }[], { merge: false }>();
    if (error) return null;
    count += new Set(data.map(({ client_id }) => client_id)).size;
    if (data.length < pageSize) return count;
    // The final customer is already counted, including when its debts span a page boundary.
    lastCustomer = data[pageSize - 1].client_id;
  }
}

export async function countRecentPayments(supabase: Client, businessId: string) {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase.from("debt_payments").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).is("reversal_of", null).gte("paid_at", since);
  return count;
}

export async function readRecentActivity(supabase: Client, businessId: string) {
  const size = 5;
  const [debts, payments] = await Promise.all([
    supabase.from("debts").select("id,concept,original_amount::text,created_at,customers!inner(name)")
      .eq("business_id", businessId).order("created_at", { ascending: false }).order("id").limit(size)
      .overrideTypes<{ id: string; concept: string; original_amount: string; created_at: string; customers: { name: string } }[], { merge: false }>(),
    supabase.from("debt_payments").select("id,debt_id,amount::text,paid_at,payment_method,reversal_of,debts!inner(concept,customers!inner(name))")
      .eq("business_id", businessId).order("paid_at", { ascending: false }).order("id").limit(size)
      .overrideTypes<{
        id: string; debt_id: string; amount: string; paid_at: string; payment_method: Payment["payment_method"]; reversal_of: string | null;
        debts: { concept: string; customers: { name: string } };
      }[], { merge: false }>(),
  ]);
  if (debts.error || payments.error) return null;

  const entries: DashboardActivity[] = [
    ...debts.data.map((debt) => ({
      id: "debt-" + debt.id, debtId: debt.id, concept: debt.concept,
      customer: debt.customers.name, amount: debt.original_amount, date: debt.created_at,
    })),
    ...payments.data.map((payment) => ({
      id: "payment-" + payment.id, debtId: payment.debt_id, concept: payment.debts.concept,
      customer: payment.debts.customers.name, amount: payment.amount, date: payment.paid_at, method: payment.payment_method, reversal: Boolean(payment.reversal_of),
    })),
  ];
  return entries.sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, size);
}
