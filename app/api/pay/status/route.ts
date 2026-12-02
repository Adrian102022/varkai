import { createClient } from "@/lib/db/supabase/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { readPaymentStatus } from "@/lib/payments/requests";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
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
  if (!user) return Response.json({ error: "authentication" }, { status: 401, headers: noStore });
  const status = await readPaymentStatus(supabase, business, id);
  if (status.error) return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  if (!status.data || (status.data.provider === "local" && !await localSimulationAvailable())) {
    return Response.json({ error: "not_found" }, { status: 404, headers: noStore });
  }
  return Response.json({ state: status.data.state, attempt: status.data.attempt, events: status.data.events }, { headers: noStore });
}
