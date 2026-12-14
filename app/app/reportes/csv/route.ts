import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { debtOverview } from "@/lib/domain/debts/store";
import { portfolioCsv } from "@/lib/reports/portfolio";

export async function GET(request: Request) {
  const { supabase, user } = await requireWorkspaceUser("/app/reportes");
  const memberships = await readMemberships(supabase, user.id);
  if (memberships.error) return new Response("No se pudo consultar el negocio.", { status: 503 });
  const businesses = new URL(request.url).searchParams.getAll("negocio");
  const active = resolveActiveMembership(memberships.data, businesses.length > 1 ? businesses : businesses[0]);
  if (!active) return new Response("Negocio no disponible.", { status: 404 });
  const report = await debtOverview(supabase, active.business.id);
  if (report.error || !report.data) return new Response("No se pudo generar el reporte.", { status: 503 });

  return new Response(portfolioCsv(report.data), { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="vark-cartera.csv"',
    "Cache-Control": "private, no-store",
  } });
}
