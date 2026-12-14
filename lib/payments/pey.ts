import "server-only";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readCodiQrReconciliation, verifyCodiQrPayment } from "@/lib/integrations/pey/client";
import type { parsePaymentEvent } from "@/lib/integrations/pey/payment-event";
import { readPeyCredentials } from "./pey-config";

type AuthenticatedPeyEvent = Extract<ReturnType<typeof parsePaymentEvent>, { kind: "payment" }>["event"];
type StatusClaim =
  | { status: "claimed"; qr_id: string; reference: string; lease_id: string }
  | { status: "inactive" | "waiting" | "unavailable" | "conflict" };

// La ruta autentica al usuario y verifica que puede leer esta solicitud antes de llamarla.
export async function retryPeyQrStatus(business: string, id: string) {
  const credentials = readPeyCredentials(process.env);
  const admin = createSupabaseAdmin();
  if (!admin || "reason" in credentials || process.env.VARK_VERIFY_LOCAL === "1") return "unavailable";
  try {
    const scope = { p_business: business, p_fingerprint: credentials.fingerprint, p_request: id };
    const claim = await admin.rpc("claim_pey_qr_status_retry", scope).single<StatusClaim>();
    if (claim.error || !claim.data) return "unavailable";
    if (claim.data.status !== "claimed") return claim.data.status;
    const { qr_id, reference, lease_id } = claim.data;
    const evidence = await readCodiQrReconciliation(credentials.client, qr_id);
    const result = await admin.rpc("complete_pey_qr_reconciliation", {
      ...scope, p_lease: lease_id, p_qr: qr_id, p_reference: reference, ...evidence,
    });
    if (result.error || result.data === "provider_error" || result.data === "lease_expired") return "unavailable";
    if (result.data === "conflict") return "conflict";
    return "waiting";
  } catch {
    return "unavailable";
  }
}

// Invocar solo después de verificar Standard Webhooks sobre el cuerpo original.
export async function reconcileAuthenticatedPey(
  admin: NonNullable<ReturnType<typeof createSupabaseAdmin>>, delivery: string, event: AuthenticatedPeyEvent,
) {
  const evidence = {
    p_delivery: delivery, p_transaction: event.transaction_id,
    p_amount: event.amount, p_paid: event.paid_at, p_reference: event.bank_reference,
    p_external: event.external_request, p_recipient: event.recipient,
    p_concept: event.concept,
  };
  if (event.event_type === "codi.qr.payment_received" && event.external_request) {
    const attempt = await admin.from("pey_qr_attempts").select("request_id,business_id,num_ref,credential_binding_id")
      .eq("codi_qr_id", event.external_request)
      .maybeSingle<{ request_id: string; business_id: string; num_ref: string; credential_binding_id: string | null }>();
    if (attempt.error) throw attempt.error;
    if (event.vark_request && event.vark_request !== attempt.data?.request_id) {
      return { data: "identity_mismatch", error: null };
    }
    if (attempt.data?.credential_binding_id) {
      if (event.bank_reference !== attempt.data.num_ref) return { data: "identity_mismatch", error: null };
      const [byDelivery, byTransaction] = await Promise.all([
        admin.from("pey_webhook_events").select("webhook_id").eq("webhook_id", delivery).limit(1),
        admin.from("pey_webhook_events").select("transaction_id").eq("transaction_id", event.transaction_id).limit(1),
      ]);
      if (byDelivery.error || byTransaction.error) throw byDelivery.error ?? byTransaction.error;
      if (byDelivery.data.length || byTransaction.data.length) return { data: "duplicate", error: null };

      const credentials = readPeyCredentials(process.env);
      if ("reason" in credentials) return { data: "verification_unavailable", error: null };
      const account = await admin.from("payment_receiving_accounts").select("credential_binding_id")
        .eq("business_id", attempt.data.business_id).eq("provider", "pey")
        .eq("credential_binding_id", attempt.data.credential_binding_id)
        .eq("credential_fingerprint", credentials.fingerprint).maybeSingle<{ credential_binding_id: string }>();
      if (account.error) throw account.error;
      if (!account.data) return { data: "verification_unavailable", error: null };

      const received = await admin.rpc("record_signed_pey_qr_receipt", {
        p_request: attempt.data.request_id, p_binding: account.data.credential_binding_id,
        p_external: event.external_request, p_reference: event.bank_reference, p_amount: event.amount,
        p_paid: event.paid_at, p_concept: event.concept, p_recipient: event.recipient,
      });
      if (received.error) throw received.error;
      if (!await verifyCodiQrPayment(credentials.client, {
        qrId: event.external_request, transactionId: event.transaction_id, amount: event.amount,
        paidAt: event.paid_at, concept: event.concept,
      })) return { data: "verification_unavailable", error: null };

      return admin.rpc("ingest_verified_pey_qr", {
        ...evidence, p_binding: account.data.credential_binding_id, p_signed_key: event.provider_key,
      });
    }
  }
  return admin.rpc("ingest_verify_pey", { ...evidence, p_type: event.event_type, p_key: event.provider_key });
}
