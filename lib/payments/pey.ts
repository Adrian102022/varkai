import "server-only";
import type { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import type { parsePaymentEvent } from "@/lib/integrations/pey/payment-event";

type AuthenticatedPeyEvent = Extract<ReturnType<typeof parsePaymentEvent>, { kind: "payment" }>["event"];

// Invocar solo después de verificar Standard Webhooks sobre el cuerpo original.
export function reconcileAuthenticatedPey(
  admin: NonNullable<ReturnType<typeof createSupabaseAdmin>>, delivery: string, event: AuthenticatedPeyEvent,
) {
  return admin.rpc("ingest_verify_pey", {
    p_delivery: delivery, p_transaction: event.transaction_id, p_type: event.event_type,
    p_amount: event.amount, p_paid: event.paid_at, p_reference: event.bank_reference,
    p_key: event.provider_key, p_external: event.external_request, p_recipient: event.recipient,
  });
}
