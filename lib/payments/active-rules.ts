import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lateWebhookMarginMs, paymentDisplayState, qrDeadline } from "./refresh.ts";
import type { ActivePaymentItem, PayPresentation, PaymentRequest, QrAttempt } from "./requests.ts";

type AttemptRow = QrAttempt & { request_id: string };
type PresentationRow = PayPresentation & { request_id: string };
type HistoryRow = { id: number; request_id: string; changed_at: string };
export type QrRenderer = (request: PaymentRequest, attempt: QrAttempt | null) => Promise<string | null>;

const requestFields = "id,reference,provider,state,method,currency,amount::text,sale_amount::text,debt_amount::text,operation_id,debt_id,created_at,expires_at,confirmed_at,customer:customers(name)";
const recentSettledWindowMs = 5 * 60_000;
const recentExpiredWindowMs = 2 * 60_000;

function mergeRequests(open: PaymentRequest[], recent: PaymentRequest[]) {
  const map = new Map<string, PaymentRequest>();
  for (const row of open) map.set(row.id, row);
  for (const row of recent) {
    if (!map.has(row.id)) map.set(row.id, row);
  }
  return [...map.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at) || a.id.localeCompare(b.id));
}

function activeWindowMatch(state: string, displayState: string, deadline: number, latestChangedAt: number | null, confirmedAt: string | null, now: number) {
  if (displayState === "pending") return true;
  if (displayState === "processing") {
    // Las solicitudes en verificación siguen activas solo dentro del margen operativo; las pruebas vencidas antiguas quedan únicamente en el historial.
    const latestMs = Math.max(Number.isFinite(deadline) ? deadline : 0, latestChangedAt ?? 0);
    return Number.isFinite(latestMs) && latestMs > 0 ? now <= latestMs + lateWebhookMarginMs : false;
  }
  if (displayState === "expired") {
    return Number.isFinite(deadline) ? deadline >= now - recentExpiredWindowMs : false;
  }
  if (state === "confirmed" || state === "review" || state === "failed") {
    const confirmedMs = confirmedAt ? Date.parse(confirmedAt) : NaN;
    const latestMs = Math.max(Number.isFinite(confirmedMs) ? confirmedMs : 0, latestChangedAt ?? 0);
    return latestMs >= now - recentSettledWindowMs;
  }
  return false;
}

export async function queryActivePaymentSnapshot(
  supabase: SupabaseClient,
  business: string,
  includeLocal: boolean,
  now = Date.now(),
  renderQr: QrRenderer = async () => null,
) {
  let openQuery = supabase.from("payment_requests").select(requestFields).eq("business_id", business)
    .in("state", ["pending", "processing"]).order("created_at", { ascending: false }).limit(20);
  let recentQuery = supabase.from("payment_requests").select(requestFields).eq("business_id", business)
    .order("created_at", { ascending: false }).limit(12);
  if (!includeLocal) {
    openQuery = openQuery.eq("provider", "pey");
    recentQuery = recentQuery.eq("provider", "pey");
  }

  const [openRes, recentRes] = await Promise.all([
    openQuery.overrideTypes<PaymentRequest[], { merge: false }>(),
    recentQuery.overrideTypes<PaymentRequest[], { merge: false }>(),
  ]);
  if (openRes.error || recentRes.error) {
    return { error: true as const, fingerprint: "", items: [] as ActivePaymentItem[] };
  }

  const merged = mergeRequests(openRes.data ?? [], recentRes.data ?? []);
  if (!merged.length) {
    return { error: false as const, fingerprint: "empty", items: [] as ActivePaymentItem[] };
  }

  const ids = merged.map(item => item.id);
  const [attemptsRes, presentationsRes, historyRes] = await Promise.all([
    supabase.from("pey_qr_attempts")
      .select("request_id,status,concept,expiration_seconds,qr_string,qr_image,started_at,finished_at")
      .eq("business_id", business).in("request_id", ids).overrideTypes<AttemptRow[], { merge: false }>(),
    supabase.from("vark_pay_presentations")
      .select("request_id,channel,concept,phone_last_four")
      .eq("business_id", business).in("request_id", ids).overrideTypes<PresentationRow[], { merge: false }>(),
    supabase.from("payment_request_history")
      .select("id,request_id,changed_at")
      .eq("business_id", business).in("request_id", ids).order("id", { ascending: false })
      .overrideTypes<HistoryRow[], { merge: false }>(),
  ]);

  if (attemptsRes.error || presentationsRes.error || historyRes.error) {
    return { error: true as const, fingerprint: "", items: [] as ActivePaymentItem[] };
  }

  const attemptByReq = new Map((attemptsRes.data ?? []).map(row => [row.request_id, row]));
  const presentationByReq = new Map((presentationsRes.data ?? []).map(row => [row.request_id, row]));
  const latestHistoryByReq = new Map<string, { id: number; changedMs: number }>();
  for (const row of historyRes.data ?? []) {
    if (!latestHistoryByReq.has(row.request_id)) {
      const changedMs = Date.parse(row.changed_at);
      latestHistoryByReq.set(row.request_id, { id: row.id, changedMs: Number.isFinite(changedMs) ? changedMs : 0 });
    }
  }

  const fingerprintSource = [...merged]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(req => {
      const attempt = attemptByReq.get(req.id);
      const latest = latestHistoryByReq.get(req.id);
      return [
        req.id,
        req.state,
        req.confirmed_at ?? "",
        req.expires_at,
        attempt?.status ?? "",
        attempt?.finished_at ?? "",
        String(latest?.id ?? 0),
      ].join(":");
    })
    .join("|");
  const fingerprint = createHash("sha256").update(fingerprintSource).digest("hex").slice(0, 24);

  const visible = merged
    .map(req => {
      const attempt = attemptByReq.get(req.id) ?? null;
      const presentation = presentationByReq.get(req.id) ?? null;
      const providerDeadline = attempt ? qrDeadline(attempt.finished_at, attempt.expiration_seconds) : null;
      const baseDeadline = Date.parse(req.expires_at);
      const deadline = Math.min(Number.isFinite(baseDeadline) ? baseDeadline : Infinity, providerDeadline ?? Infinity);
      const expired = req.state === "pending" && Number.isFinite(deadline) && now >= deadline;
      const displayState = paymentDisplayState(req.state, expired);
      const latest = latestHistoryByReq.get(req.id);
      return { req, attempt, presentation, deadline, displayState, latestMs: latest?.changedMs ?? null };
    })
    .filter(entry => activeWindowMatch(entry.req.state, entry.displayState, entry.deadline, entry.latestMs, entry.req.confirmed_at, now));

  const items: ActivePaymentItem[] = await Promise.all(
    visible.map(async entry => {
      const shouldRenderQr = entry.displayState === "pending"
        && Number.isFinite(entry.deadline) && now < entry.deadline
        && Boolean(entry.attempt || entry.presentation?.channel === "qr");
      const qrImage = shouldRenderQr ? await renderQr(entry.req, entry.attempt) : null;
      return {
        request: entry.req,
        attempt: entry.attempt,
        presentation: entry.presentation,
        qrImage,
        deadline: Number.isFinite(entry.deadline) ? entry.deadline : Date.parse(entry.req.expires_at),
        displayState: entry.displayState,
      };
    }),
  );

  return { error: false as const, fingerprint, items };
}
