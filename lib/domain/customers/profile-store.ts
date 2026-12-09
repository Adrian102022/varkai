import "server-only";

import type { createClient } from "@/lib/db/supabase/server";
import type { Debt } from "@/lib/domain/debts/rules";
import type { CustomerNote, CustomerProfile, DebtFilter, DirectoryFilter, DirectoryRow, DirectorySort, TimelineEvent } from "./profile-rules";

type Client = Awaited<ReturnType<typeof createClient>>;
export const directoryPageSize = 24;
export const timelinePageSize = 20;
export const notesPageSize = 50;

// Todas las lecturas usan la sesión del usuario (RLS) y el negocio validado en el servidor.
export async function readCustomerProfile(supabase: Client, business: string, customer: string) {
  const { data, error } = await supabase.rpc("customer_profile", { p_business: business, p_client: customer });
  return { data: (data ?? null) as CustomerProfile | null, error };
}

export async function listCustomerDirectory(supabase: Client, business: string, options: {
  search: string; status?: DirectoryFilter; sort: DirectorySort; page: number;
}) {
  const { data, error } = await supabase.rpc("customer_directory", {
    p_business: business, p_search: options.search || null, p_status: options.status ?? null,
    p_sort: options.sort, p_limit: directoryPageSize, p_offset: (options.page - 1) * directoryPageSize,
  });
  const rows = (data ?? []) as DirectoryRow[];
  return { data: rows, count: error ? null : Number(rows[0]?.total_count ?? 0), error };
}

// Pide un evento extra para saber si hay historial anterior sin contarlo todo.
export async function listCustomerTimeline(supabase: Client, business: string, customer: string,
  cursor: { at: string; key: string } | null, size = timelinePageSize) {
  const { data, error } = await supabase.rpc("customer_timeline", {
    p_business: business, p_client: customer, p_before: cursor?.at ?? null, p_before_key: cursor?.key ?? null,
    p_limit: size + 1,
  });
  const rows = (data ?? []) as TimelineEvent[];
  return { data: rows.slice(0, size), more: rows.length > size, error };
}

export const customerDebtsPageSize = 12;
const debtFields = "id,client_id,client_name,created_by,concept,description,original_amount::text,total_paid::text,pending_amount::text,due_date,created_at,status";

// Lectura de debt_balances: los saldos vienen calculados por PostgreSQL.
export function listCustomerDebts(supabase: Client, business: string, customer: string, filter: DebtFilter, page: number) {
  const query = supabase.from("debt_balances").select(debtFields, { count: "exact" })
    .eq("business_id", business).eq("client_id", customer);
  if (filter === "activos") query.gt("pending_amount", 0);
  else if (filter === "vencidos") query.eq("status", "vencido");
  else if (filter === "parciales") query.gt("pending_amount", 0).gt("total_paid", 0);
  else if (filter === "liquidados") query.eq("status", "pagado");
  if (filter === "liquidados" || filter === "todos") query.order("created_at", { ascending: false });
  else query.order("due_date");
  return query.order("id").range((page - 1) * customerDebtsPageSize, page * customerDebtsPageSize - 1)
    .overrideTypes<Debt[], { merge: false }>();
}

export async function listCustomerNotes(supabase: Client, business: string, customer: string) {
  const [notes, authors] = await Promise.all([
    supabase.from("customer_notes").select("id,author_id,content,created_at,updated_at", { count: "exact" })
      .eq("business_id", business).eq("client_id", customer)
      .order("created_at", { ascending: false }).order("id").limit(notesPageSize)
      .overrideTypes<CustomerNote[], { merge: false }>(),
    supabase.rpc("customer_note_authors", { p_business: business }),
  ]);
  const names = new Map(((authors.data ?? []) as { user_id: string; name: string | null }[]).map(item => [item.user_id, item.name]));
  return { data: notes.data ?? [], count: notes.count, names, error: notes.error ?? authors.error };
}
