import type { createClient } from "@/lib/db/supabase/server";
import type { PayChannel } from "./presentation";

type Client = Awaited<ReturnType<typeof createClient>>;
export type PaymentRequest = {
  id: string; reference: string; provider: "local" | "pey"; state: string; method: string; currency: string;
  amount: string; sale_amount: string; debt_amount: string; operation_id: string | null; debt_id: string | null;
  created_at: string; expires_at: string; confirmed_at: string | null;
  customer: { name: string } | null;
};
type Evidence = { transaction_id: string; amount: string; currency: string; paid_at: string; outcome: string; reason: string | null };
type Milestone = { state: string; changed_at: string };
export type QrAttempt = {
  status: "started" | "created" | "failed" | "ambiguous"; concept: string; expiration_seconds: number;
  qr_string: string | null; qr_image: string | null; started_at: string; finished_at: string | null;
};
export type PayPresentation = { channel: PayChannel; concept: string; phone_last_four: string | null };
export type ActivePaymentItem = {
  request: PaymentRequest;
  attempt: QrAttempt | null;
  presentation: PayPresentation | null;
  qrImage: string | null;
  deadline: number;
  displayState: string;
};

const fields = "id,reference,provider,state,method,currency,amount::text,sale_amount::text,debt_amount::text,operation_id,debt_id,created_at,expires_at,confirmed_at,customer:customers(name)";
export const verifyPageSize = 20;
export function listRequests(supabase: Client, business: string, page: number) {
  return supabase.from("payment_requests").select(fields, { count: "exact" }).eq("business_id", business)
    .order("created_at", { ascending: false }).order("id").range((page - 1) * verifyPageSize, page * verifyPageSize - 1)
    .overrideTypes<PaymentRequest[], { merge: false }>();
}

export function readReceiptEvidence(supabase: Client, business: string, id: string) {
  return supabase.from("payment_events").select("amount::text,currency,paid_at,outcome")
    .eq("business_id", business).eq("request_id", id).eq("outcome", "applied").maybeSingle();
}

export async function readRequest(supabase: Client, business: string, id: string) {
  const [request, events, history, attempt, presentation, receiptEvidence] = await Promise.all([
    supabase.from("payment_requests").select(fields).eq("business_id", business).eq("id", id).maybeSingle()
      .overrideTypes<PaymentRequest, { merge: false }>(),
    supabase.from("payment_events").select("transaction_id,amount::text,currency,paid_at,outcome,reason", { count: "exact" })
      .eq("business_id", business).eq("request_id", id).order("received_at", { ascending: false }).limit(20)
      .overrideTypes<Evidence[], { merge: false }>(),
    supabase.from("payment_request_history").select("state,changed_at").eq("business_id", business).eq("request_id", id)
      .order("id").overrideTypes<Milestone[], { merge: false }>(),
    supabase.from("pey_qr_attempts").select("status,concept,expiration_seconds,qr_string,qr_image,started_at,finished_at")
      .eq("business_id", business).eq("request_id", id).maybeSingle().overrideTypes<QrAttempt, { merge: false }>(),
    supabase.from("vark_pay_presentations").select("channel,concept,phone_last_four")
      .eq("business_id", business).eq("request_id", id).maybeSingle().overrideTypes<PayPresentation, { merge: false }>(),
    readReceiptEvidence(supabase, business, id),
  ]);
  return { request, events, history, attempt, presentation, receiptEvidence };
}

export async function readPaymentStatus(supabase: Client, business: string, id: string) {
  const [request, attempt, events] = await Promise.all([
    supabase.from("payment_requests").select("provider,state").eq("business_id", business).eq("id", id).maybeSingle(),
    supabase.from("pey_qr_attempts").select("status").eq("business_id", business).eq("request_id", id).maybeSingle(),
    supabase.from("payment_events").select("id", { count: "exact", head: true }).eq("business_id", business).eq("request_id", id),
  ]);
  if (request.error || attempt.error || events.error) return { error: true } as const;
  if (!request.data) return { error: false, data: null } as const;
  return { error: false, data: { provider: request.data.provider, state: request.data.state, attempt: attempt.data?.status ?? null, events: events.count ?? 0 } } as const;
}
