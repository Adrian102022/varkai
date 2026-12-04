import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PrintReport } from "@/components/reports/print-report";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { mxn } from "@/lib/domain/debts/rules";
import { debtOverview } from "@/lib/domain/debts/store";
import { portfolioRows } from "@/lib/reports/portfolio";

export const metadata = { title: "VARK Reports - Cartera" };

export default async function ReportsPage({ searchParams }: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/reportes");
  const [memberships, { negocio }] = await Promise.all([readMemberships(supabase, user.id), searchParams]);
  if (memberships.error) return <WorkspaceUnavailable />;
  const active = resolveActiveMembership(memberships.data, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const report = await debtOverview(supabase, active.business.id);
  const scope = new URLSearchParams({ negocio: active.business.id });
  return <main className="mx-auto max-w-3xl space-y-5 p-4 pb-24 sm:p-8 sm:pb-24 print:space-y-4 print:p-0">
    <nav aria-label="Volver al negocio" className="print:hidden">
      <Link className="ui-button ui-button-ghost" href={"/app?" + scope}>Volver a Resumen</Link>
    </nav>
    <PageHeader title="Reporte de cartera" description={active.business.name} />
    {report.error || !report.data ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar el reporte.</p>
      : <>
        <SectionCard className="p-4 sm:p-6">
          <dl className="divide-y divide-line">{portfolioRows(report.data).map(row => <div key={row.label}
            className="flex flex-wrap items-baseline justify-between gap-2 py-3">
            <dt className="text-sm text-muted">{row.label}</dt>
            <dd className="font-semibold tabular-nums">{row.money ? mxn(row.value) : Number(row.value).toLocaleString("es-MX")}</dd>
          </div>)}</dl>
        </SectionCard>
        <div className="flex flex-wrap gap-2 print:hidden">
          <a className="ui-button ui-button-primary" href={"/app/reportes/csv?" + scope}>Descargar CSV</a>
          <PrintReport />
        </div>
      </>}
  </main>;
}
