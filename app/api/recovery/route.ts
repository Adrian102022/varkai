import { createClient } from "@/lib/db/supabase/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { serviceUnavailable } from "@/lib/resilience/connection";

const headers = { "Cache-Control": "private, no-store" };
const kinds = new Set(["checkout", "codi", "debt_payment", "offer"]);

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const business = query.get("negocio");
  const kind = query.get("tipo");
  const id = query.get("solicitud");
  if (!isCustomerId(business) || !isCustomerId(id) || !kind || !kinds.has(kind)) return new Response(null, { status: 400, headers });
  try {
    const supabase = await createClient(AbortSignal.any([request.signal, AbortSignal.timeout(6000)]));
    const { data: { user }, error } = await supabase.auth.getUser();
    if (serviceUnavailable(error)) return new Response(null, { status: 503, headers });
    if (error || !user || user.is_anonymous) return new Response(null, { status: 401, headers });
    const outcome = await supabase.rpc("workspace_operation_outcome", { p_business: business, p_kind: kind, p_request: id });
    if (outcome.error) return new Response(null, { status: outcome.error.code === "42501" ? 403 : 503, headers });
    return Response.json(outcome.data ?? { state: "missing" }, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
