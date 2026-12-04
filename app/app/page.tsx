import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { BusinessSelector } from "@/components/business-selector";
import { ActivePaymentsPanel } from "@/components/checkout/active-payments";
import { DueDebts, RecentActivity } from "@/components/dashboard/collection-panels";
import { DebtDistribution } from "@/components/dashboard/debt-distribution";
import { DashboardSkeleton } from "@/components/motion/dashboard-skeleton";
import { MotionAmount } from "@/components/motion/feedback";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceShell } from "@/components/workspace-shell";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership, type BusinessMembership } from "@/lib/businesses/server";
import { customerUrl } from "@/lib/domain/customers/rules";
import { agreementUrl } from "@/lib/domain/agreements/rules";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { countCustomersWithBalance, countRecentPayments, readRecentActivity } from "@/lib/domain/debts/dashboard";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";
import { debtOverview, listDebts } from "@/lib/domain/debts/store";
import { readActivePaymentSnapshot } from "@/lib/payments/active";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { voiceState } from "@/lib/voice/server";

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

  return (
    <WorkspaceShell activePage="resumen" businessId={active.business.id} businessName={active.business.name}>
      <PageHeader title="Resumen de cobranza" description="Revisa tus saldos, vencimientos y abonos."
        actions={
          <>
            <Link href={{ pathname: "/app/negocio", query: { negocio: active.business.id } }} className="ui-button ui-button-secondary">
              Configurar negocio
            </Link>
            {memberships.length > 1 && <BusinessSelector memberships={memberships} activeId={active.business.id} pathname="/app" />}
          </>
        }>
        <p className="mt-1.5 text-xs text-muted [overflow-wrap:anywhere]">{roles[active.role]}
          <Suspense><DashboardAccount supabase={supabase} user={user} /></Suspense>
        </p>
      </PageHeader>
      <nav className="flex flex-wrap gap-2" aria-label="Herramientas de cobranza">
        <Link className="ui-button ui-button-secondary" href={"/app/reportes?" + new URLSearchParams({ negocio: active.business.id })}>VARK Reports</Link>
        <Link className="ui-button ui-button-secondary" href={"/app/notificaciones?" + new URLSearchParams({ negocio: active.business.id })}>Notificaciones</Link>
        <Link className="ui-button ui-button-ghost" href={{ pathname: "/app/preferencias", query: { negocio: active.business.id } }}>Mis preferencias</Link>
      </nav>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardBody supabase={supabase} businessId={active.business.id} />
        <SectionCard className="flex flex-wrap items-center justify-between gap-3 bg-mist p-4 sm:px-5">
          <div className="flex items-start gap-3">
            <span className="rounded-control bg-paper p-2 text-action"><WorkspaceGlyph name="inteligencia" /></span>
            <div>
              <h2 className="font-semibold">VARK Intelligence</h2>
              <p className="mt-1 text-sm text-muted">Consulta saldos o prepara un cobro {voiceState().enabled ? "por voz o por escrito" : "por escrito"}.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={"/app/inteligencia?" + new URLSearchParams({ negocio: active.business.id })} className="ui-button ui-button-primary">Abrir asistente</Link>
            <Link href={agreementUrl(active.business.id)} className="ui-button ui-button-secondary">Ver acuerdos</Link>
          </div>
        </SectionCard>
      </Suspense>
    </WorkspaceShell>
  );
}

type WorkspaceSession = Awaited<ReturnType<typeof requireWorkspaceUser>>;

async function DashboardAccount({ supabase, user }: WorkspaceSession) {
  const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
  return <>{" · " + (profile?.full_name || user.email || "Tu cuenta")}</>;
}

async function DashboardBody({ supabase, businessId }: { supabase: WorkspaceSession["supabase"]; businessId: string }) {
  const includeLocal = await localSimulationAvailable();
  // eslint-disable-next-line react-hooks/purity -- Hora de la petición autenticada para hidratar cobros activos.
  const observedAt = Date.now();
  const [overview, customers, recentPayments, activity, overdue, upcoming, activeSnapshot] = await Promise.all([
    debtOverview(supabase, businessId),
    countCustomersWithBalance(supabase, businessId),
    countRecentPayments(supabase, businessId),
    readRecentActivity(supabase, businessId),
    listDebts(supabase, businessId, { status: "vencido", size: 3 }),
    listDebts(supabase, businessId, { status: "vigentes", size: 3 }),
    readActivePaymentSnapshot(supabase, businessId, includeLocal, observedAt),
  ]);

  const summary = overview.data;
  const noBalance = summary?.pending_count === 0;
  const abonoUrl = overdue.data?.length || upcoming.data?.length ? "#por-cobrar" : debtUrl(businessId);
  const hasMetricError = !summary || customers === null || recentPayments === null;

  return (
    <>
      <section aria-label="Indicadores de cobranza" className="space-y-3">
        <div className="vark-dashboard-grid">
          <div className="vark-dashboard-balance vark-motion-enter min-w-0 rounded-panel bg-ink p-4 text-paper sm:p-5">
            <dl>
              <dt className="text-sm font-semibold text-on-dark">Saldo total pendiente</dt>
              <dd className="mt-1 text-[clamp(1.8rem,1.35rem+1.8vw,3.1rem)] leading-tight font-semibold tracking-tight text-mint tabular-nums [overflow-wrap:anywhere]">
                <MotionAmount value={summary ? mxn(summary.total_pending) : "—"} />
              </dd>
            </dl>
            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-on-dark/25 pt-3">
              <div><dt className="text-xs text-on-dark">Clientes con saldo</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{customers ?? "—"}</dd></div>
              <div><dt className="text-xs text-on-dark">Abonos en 7 días</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{recentPayments ?? "—"}</dd></div>
            </dl>
          </div>
          <div className="vark-dashboard-actions rounded-panel border border-line bg-paper p-4 sm:px-5">
            <h2 className="text-base font-semibold">Acciones rápidas</h2>
            <div className="mt-3 grid gap-2 min-[23rem]:grid-cols-2 xl:grid-cols-4">
              <Link href={checkoutUrl(businessId)} className="ui-button ui-button-primary justify-start px-2 text-left sm:px-4">
                <WorkspaceGlyph name="cobros" /> Nuevo cobro
              </Link>
              <Link href={debtUrl(businessId, { vista: "nuevo" })} className="ui-button ui-button-secondary justify-start px-2 text-left sm:px-4">
                <WorkspaceGlyph name="adeudos" /> Registrar adeudo
              </Link>
              <Link href={customerUrl(businessId, { vista: "nuevo" })} className="ui-button ui-button-secondary justify-start px-2 text-left sm:px-4">
                <WorkspaceGlyph name="clientes" /> Registrar cliente
              </Link>
              {noBalance ? (
                <div>
                  <button type="button" disabled aria-describedby="payment-unavailable" className="ui-button ui-button-secondary w-full justify-start px-2 text-left disabled:cursor-not-allowed disabled:opacity-75 sm:px-4">
                    Registrar abono
                  </button>
                  <p id="payment-unavailable" className="mt-1 px-1 text-xs text-muted">Disponible cuando haya saldo pendiente.</p>
                </div>
              ) : (
                <Link href={abonoUrl} className="ui-button ui-button-secondary justify-start px-2 text-left sm:px-4">
                  Registrar abono
                </Link>
              )}
            </div>
          </div>
          {summary && (
            <div className="vark-dashboard-chart min-w-0">
              <DebtDistribution pending={summary.pending_count} overdue={summary.overdue_count} paid={summary.paid_count} />
            </div>
          )}
        </div>
        {hasMetricError && <p role="alert" className="ui-alert ui-alert-error">Algunos indicadores no están disponibles.</p>}
      </section>

      {!activeSnapshot.error && (
        <ActivePaymentsPanel
          business={businessId}
          items={activeSnapshot.items}
          observedAt={observedAt}
          initialFingerprint={activeSnapshot.fingerprint}
          compact
        />
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:gap-5">
        <DueDebts businessId={businessId} overdue={overdue.data} upcoming={upcoming.data} />
        <RecentActivity businessId={businessId} entries={activity} />
      </div>
    </>
  );
}
