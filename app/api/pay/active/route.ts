import { readMemberships, resolveActiveMembership } from "@/lib/businesses/server";
import { createClient } from "@/lib/db/supabase/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { readActivePaymentSnapshot } from "@/lib/payments/active";
import { localSimulationAvailable } from "@/lib/payments/providers";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const business = new URL(request.url).searchParams.get("negocio");
  if (!isCustomerId(business)) {
    return Response.json({ error: "not_found" }, { status: 404, headers: noStore });
  }

  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && (error.status === 0 || (error.status ?? 0) >= 500)) {
    return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }
  if (!user || user.is_anonymous) {
    return Response.json({ error: "authentication" }, { status: 401, headers: noStore });
  }

  const memberships = await readMemberships(supabase, user.id);
  if (memberships.error) {
    return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }
  const activeMembership = resolveActiveMembership(memberships.data ?? [], business);
  if (!activeMembership) {
    return Response.json({ error: "not_found" }, { status: 404, headers: noStore });
  }

  const includeLocal = await localSimulationAvailable();
  const observedAt = Date.now();
  const snapshot = await readActivePaymentSnapshot(supabase, business, includeLocal, observedAt);
  if (snapshot.error) {
    return Response.json({ error: "unavailable" }, { status: 503, headers: noStore });
  }

  return Response.json(
    {
      fingerprint: snapshot.fingerprint,
      observedAt,
      items: snapshot.items,
    },
    { headers: noStore },
  );
}
