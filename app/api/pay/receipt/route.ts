import { readMemberships, resolveActiveMembership } from "@/lib/businesses/server";
import { createClient } from "@/lib/db/supabase/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { readReceiptEvidence } from "@/lib/payments/requests";
import { renderReceiptPdf, verifiedReceiptData } from "@/lib/payments/receipt";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const unavailable = (status: number) => new Response(null, { status, headers });

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const businessId = params.get("negocio");
  const paymentId = params.get("pago");
  if (!isCustomerId(businessId) || !isCustomerId(paymentId)) return unavailable(404);

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && (error.status === 0 || (error.status ?? 0) >= 500)) return unavailable(503);
  if (!user || user.is_anonymous) return unavailable(401);

  const memberships = await readMemberships(supabase, user.id);
  if (memberships.error) return unavailable(503);
  const member = resolveActiveMembership(memberships.data ?? [], businessId);
  if (!member) return unavailable(404);

  const [payment, evidence] = await Promise.all([
    supabase.from("payment_requests")
      .select("provider,state,reference,currency,amount::text,sale_amount::text,debt_amount::text,confirmed_at")
      .eq("business_id", businessId).eq("id", paymentId).eq("state", "confirmed").maybeSingle(),
    readReceiptEvidence(supabase, businessId, paymentId),
  ]);
  if (payment.error || evidence.error) return unavailable(503);
  const receipt = verifiedReceiptData(payment.data, evidence.data, payment.data?.provider === "local" && await localSimulationAvailable());
  if (!receipt) return unavailable(404);

  const concepts = await (receipt.simulation ? supabase.from("vark_pay_presentations") : supabase.from("pey_qr_attempts"))
    .select("concept").eq("business_id", businessId).eq("request_id", paymentId).maybeSingle();
  if (concepts.error) return unavailable(503);
  const pdf = await renderReceiptPdf(member.business.name, receipt, concepts.data?.concept);
  return new Response(Uint8Array.from(pdf).buffer, { headers: {
    ...headers,
    "Content-Type": "application/pdf",
    "Content-Disposition": 'attachment; filename="recibo-vark-' + paymentId + '.pdf"',
  } });
}
