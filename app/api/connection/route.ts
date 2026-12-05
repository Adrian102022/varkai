import { createClient } from "@/lib/db/supabase/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { serviceUnavailable } from "@/lib/resilience/connection";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const business = new URL(request.url).searchParams.get("negocio");
  if (!isCustomerId(business)) return new Response(null, { status: 403, headers });
  try {
    const supabase = await createClient(AbortSignal.any([request.signal, AbortSignal.timeout(5000)]));
    const { data: { user }, error } = await supabase.auth.getUser();
    if (serviceUnavailable(error)) return new Response(null, { status: 503, headers });
    if (error || !user || user.is_anonymous) return new Response(null, { status: 401, headers });
    const member = await supabase.from("business_members").select("business_id")
      .eq("business_id", business).eq("user_id", user.id).maybeSingle();
    if (member.error) return new Response(null, { status: 503, headers });
    if (!member.data) return new Response(null, { status: 403, headers });
    return Response.json({ user: user.id }, { headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
