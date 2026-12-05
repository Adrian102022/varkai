import { createClient } from "@/lib/db/supabase/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { retryPeyQrStatus } from "@/lib/payments/pey";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { readPaymentStatus } from "@/lib/payments/requests";

const noStore = { "Cache-Control": "private, no-store" };

async function paymentStatus(request: Request, reconcile: boolean) {
  const params = new URL(request.url).searchParams;
  const business = params.get("negocio");
  const id = params.get("pago");
  if (!isCustomerId(business) || !isCustomerId(id)) {
    return Response.json({ error: "not_found" }, { status: 404, headers: noStore });
  }
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && (error.status === 0 || (error.status ?? 0) >= 500)) {
    return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }
  if (!user || user.is_anonymous) return Response.json({ error: "authentication" }, { status: 401, headers: noStore });
  const status = await readPaymentStatus(supabase, business, id);
  if (status.error) return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  if (!status.data || (status.data.provider === "local" && !await localSimulationAvailable())) {
    return Response.json({ error: "not_found" }, { status: 404, headers: noStore });
  }
  if (reconcile && status.data.provider === "pey" && status.data.state === "processing" && status.data.attempt === "created") {
    const reconciliation = await retryPeyQrStatus(business, id);
    const latest = await readPaymentStatus(supabase, business, id);
    if (latest.error || !latest.data) {
      return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
    }
    return reply(latest.data, latest.data.state === "processing" ? reconciliation : undefined);
  }
  return reply(status.data);
}

function reply({ state, attempt, events }: { state: string; attempt: string | null; events: number }, reconciliation?: string) {
  return Response.json({ state, attempt, events, reconciliation }, { headers: noStore });
}

export function GET(request: Request) {
  return paymentStatus(request, false);
}

export function POST(request: Request) {
  // Un formulario externo no puede enviar este encabezado. La ruta no concede CORS.
  if (request.headers.get("x-vark-reconcile") !== "1") {
    return Response.json({ error: "not_allowed" }, { status: 403, headers: noStore });
  }
  return paymentStatus(request, true);
}
