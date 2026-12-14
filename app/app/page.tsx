import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { ActivePaymentsPanel } from "@/components/checkout/active-payments";
import { DueDebts, RecentActivity } from "@/components/dashboard/collection-panels";
import { DebtDistribution } from "@/components/dashboard/debt-distribution";
import { DashboardSkeleton } from "@/components/motion/dashboard-skeleton";
import { MotionAmount } from "@/components/motion/feedback";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceContent } from "@/components/workspace-content";
import { PageHeader } from "@/components/ui/page-header";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership, type BusinessMembership } from "@/lib/businesses/server";
import { mexicoDay } from "@/lib/ai/language";
import { customerUrl } from "@/lib/domain/customers/rules";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { countCustomersWithBalance, countRecentPayments, readRecentActivity } from "@/lib/domain/debts/dashboard";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";
import { debtOverview, listDebts } from "@/lib/domain/debts/store";
import { readActivePaymentSnapshot } from "@/lib/payments/active";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { browserVoiceEnabled } from "@/lib/voice/server";

export const metadata = {
  title: "Resumen de cobranza - VARK AI",
};

const roles: Record<BusinessMembership["role"], string> = {
  owner: "Propietario",
  admin: "Administrador",
  staff: "Personal",
};

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app");
  const { data: memberships, error } = await readMemberships(supabase, user.id);
  if (error) return <WorkspaceUnavailable />;

  const { negocio } = await searchParams;
  const active = resolveActiveMembership(memberships, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }

  const businessId = active.business.id;

  return (
    <WorkspaceContent>
      <PageHeader title="Resumen de cobranza"
        description="Saldos, pagos y vencimientos del negocio."
        actions={<Link href={checkoutUrl(businessId)} className="ui-button ui-button-primary">
          <WorkspaceGlyph name="cobros" /> Nuevo cobro
        </Link>}>
        <p className="mt-1 text-xs text-muted">{roles[active.role]}</p>
      </PageHeader>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardBody supabase={supabase} businessId={businessId} />
      </Suspense>
    </WorkspaceContent>
  );
}

type WorkspaceSession = Awaited<ReturnType<typeof requireWorkspaceUser>>;

function DashboardAmount({ value }: { value: string | null }) {
  if (value === null) return <span>—</span>;
  return <><MotionAmount value={mxn(value).replace(/ MXN$/, "")} /> <small>MXN</small></>;
}

async function DashboardBody({ supabase, businessId }: { supabase: WorkspaceSession["supabase"]; businessId: string }) {
  const includeLocal = await localSimulationAvailable();
  // eslint-disable-next-line react-hooks/purity -- Hora de la petición autenticada para hidratar cobros activos.
  const observedAt = Date.now();
  const [overview, customers, recentPayments, activity, overdue, upcoming, activeSnapshot, income] = await Promise.all([
    debtOverview(supabase, businessId),
    countCustomersWithBalance(supabase, businessId),
    countRecentPayments(supabase, businessId),
    readRecentActivity(supabase, businessId),
    listDebts(supabase, businessId, { status: "vencido", size: 3 }),
    listDebts(supabase, businessId, { status: "vigentes", size: 3 }),
    readActivePaymentSnapshot(supabase, businessId, includeLocal, observedAt),
    supabase.rpc("ai_income_day", { p_business: businessId, p_day: mexicoDay(new Date(observedAt)) }),
  ]);

  const summary = overview.data;
  const noBalance = summary?.pending_count === 0;
  const abonoUrl = overdue.data?.length || upcoming.data?.length ? "#por-cobrar" : debtUrl(businessId);
  const collected = typeof income.data?.total === "string" ? income.data.total : null;
  const hasMetricError = !summary || customers === null || recentPayments === null || collected === null;
  const assistantUrl = "/app/inteligencia?" + new URLSearchParams({ negocio: businessId });

  return (
    <>
      <section aria-label="Indicadores de cobranza" className="space-y-3">
        <dl className="vark-ledger-metrics">
          <div>
            <dt>Saldo pendiente</dt>
            <dd className="text-action"><span className="ui-total"><DashboardAmount value={summary?.total_pending ?? null} /></span></dd>
          </div>
          <div>
            <dt>Cobrado hoy</dt>
            <dd><DashboardAmount value={collected} /></dd>
          </div>
          <div>
            <dt>Clientes con saldo</dt>
            <dd>{customers ?? "—"}</dd>
          </div>
          <div>
            <dt>Abonos en 7 días</dt>
            <dd>{recentPayments ?? "—"}</dd>
          </div>
        </dl>
        {hasMetricError && <p role="alert" className="ui-alert ui-alert-error">Algunos indicadores no están disponibles.</p>}
      </section>

      <div className="vark-overview-strip">
        <Link href={assistantUrl} className="vark-overview-assistant rounded-panel border border-line bg-petrol text-petrol-ink">
          <span className="grid size-10 shrink-0 place-items-center rounded-control bg-mint text-mint-ink">
            <WorkspaceGlyph name="inteligencia" />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">Pregúntale a VARK AI</span>
            <span className="mt-0.5 block text-sm text-on-dark">Consulta un saldo o prepara un cobro {browserVoiceEnabled() ? "por voz o por escrito" : "por escrito"}.</span>
          </span>
          <WorkspaceGlyph name="flecha" />
        </Link>
        <nav aria-label="Acciones frecuentes" className="vark-overview-actions">
          <Link href={debtUrl(businessId, { vista: "nuevo" })} className="ui-button ui-button-ghost"><WorkspaceGlyph name="adeudos" /> Registrar adeudo</Link>
          <Link href={customerUrl(businessId, { vista: "nuevo" })} className="ui-button ui-button-ghost"><WorkspaceGlyph name="clientes" /> Registrar cliente</Link>
          {noBalance ? <span className="text-xs text-muted">Registra un adeudo para poder abonarlo.</span>
            : <Link href={abonoUrl} className="ui-button ui-button-ghost">Registrar abono</Link>}
        </nav>
      </div>

      {!activeSnapshot.error && (
        <ActivePaymentsPanel business={businessId} items={activeSnapshot.items} observedAt={observedAt}
          initialFingerprint={activeSnapshot.fingerprint} compact />
      )}

      <div className="vark-overview-columns">
        <DueDebts businessId={businessId} overdue={overdue.data} upcoming={upcoming.data} />
        <div className="min-w-0 space-y-5">
          <RecentActivity businessId={businessId} entries={activity} />
          {summary && <DebtDistribution pending={summary.pending_count} overdue={summary.overdue_count} paid={summary.paid_count} />}
        </div>
      </div>
    </>
  );
}
