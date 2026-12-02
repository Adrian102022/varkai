import "server-only";

import type { createClient } from "@/lib/db/supabase/server";
import type { ScheduleKind, states, events, origins } from "./rules";

type Client = Awaited<ReturnType<typeof createClient>>;
export type Agreement = {
  id: string; debt_id: string; client_id: string; client_name: string; concept: string; balance: string;
  kind: ScheduleKind; lifecycle: "open" | "fulfilled" | "cancelled" | "rescheduled";
  notes: string | null; version: number; replaces: string | null; created_at: string;
  committed: string; paid: string; outstanding: string; next_due: string | null; status: keyof typeof states;
};
export type AgreementMetrics = { today: number; upcoming: number; overdue: number; active: number; fulfilled: number; outstanding: string };
export type AgreementInstallment = { id: string; due_on: string; amount: string; paid: string };
export type HistoryEntry = { id: string; event: keyof typeof events; created_at: string;
  detail: { amount?: string; origin?: keyof typeof origins; replacement?: string } };
export const agreementPageSize = 20;
const fields = "id,debt_id,client_id,client_name,concept,balance::text,kind,lifecycle,notes,version,replaces,created_at,committed::text,paid::text,outstanding::text,next_due,status";

export function listAgreements(supabase: Client, business: string, options: {
  mode?: string; customer?: string; debt?: string; q?: string; page?: number; size?: number;
} = {}) {
  const { mode, customer, debt, q, page = 1, size = agreementPageSize } = options;
  const reminders = mode === "reminders";
  const query = supabase.from(reminders ? "agreement_reminders" : "agreement_overview").select(fields, { count: "exact" }).eq("business_id", business)
    .order("next_due", { nullsFirst: false }).order("created_at", { ascending: false }).order("id").range((page - 1) * size, page * size - 1);
  if (customer) query.eq("client_id", customer);
  if (debt) query.eq("debt_id", debt);
  if (mode === "today" || mode === "upcoming") query.eq("lifecycle", "open").eq(mode === "today" ? "due_today" : "upcoming", true);
  else if (mode === "active") query.eq("lifecycle", "open");
  else if (mode && !reminders) query.eq("status", mode);
  if (q) {
    const literal = q.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&").replace(/(["\\])/g, "\\$1");
    query.or(`client_name.imatch."${literal}",concept.imatch."${literal}"`);
  }
  return query.overrideTypes<Agreement[], { merge: false }>();
}

export function readAgreement(supabase: Client, business: string, id: string) {
  return supabase.from("agreement_overview").select(fields).eq("business_id", business).eq("id", id).maybeSingle()
    .overrideTypes<Agreement, { merge: false }>();
}

export function readInstallments(supabase: Client, business: string, id: string) {
  return supabase.from("agreement_installments").select("id,due_on,amount::text,paid::text").eq("business_id", business).eq("agreement_id", id)
    .order("due_on").overrideTypes<AgreementInstallment[], { merge: false }>();
}

export function readAgreementHistory(supabase: Client, business: string, id: string) {
  return supabase.from("agreement_history").select("id,event,detail,created_at").eq("business_id", business).eq("agreement_id", id)
    .order("created_at", { ascending: false }).order("id").limit(100).overrideTypes<HistoryEntry[], { merge: false }>();
}

export function readAgreementZone(supabase: Client, business: string) {
  return supabase.from("businesses").select("agreement_time_zone").eq("id", business).single()
    .overrideTypes<{ agreement_time_zone: string }, { merge: false }>();
}

export async function agreementMetrics(supabase: Client, business: string) {
  const result = await supabase.rpc("agreement_metrics", { p_business: business });
  return { ...result, data: result.data as AgreementMetrics | null };
}
