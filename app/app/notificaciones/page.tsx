import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { agreementUrl, dateLabel } from "@/lib/domain/agreements/rules";
import { listAgreements } from "@/lib/domain/agreements/store";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";
import { listDebts } from "@/lib/domain/debts/store";

export const metadata = { title: "Notificaciones de cobranza - VARK AI" };

export default async function NotificationsPage({ searchParams }: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/notificaciones");
  const [memberships, { negocio }] = await Promise.all([readMemberships(supabase, user.id), searchParams]);
  if (memberships.error) return <WorkspaceUnavailable />;
  const active = resolveActiveMembership(memberships.data, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const business = active.business.id;
  const [debts, agreements] = await Promise.all([
    listDebts(supabase, business, { status: "vencido", size: 10 }),
    listAgreements(supabase, business, { mode: "today", size: 10 }),
  ]);
  return <main className="mx-auto max-w-3xl space-y-5 p-4 pb-24 sm:p-8 sm:pb-24">
    <Link className="ui-button ui-button-ghost" href={"/app?" + new URLSearchParams({ negocio: business })}>Volver a Resumen</Link>
    <PageHeader title="Notificaciones de cobranza" description={active.business.name} />
    {debts.error || agreements.error ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar los avisos del negocio.</p>
      : debts.data.length || agreements.data.length ? <SectionCard className="p-4 sm:p-6">
        <ul className="divide-y divide-line">{agreements.data.map(item => <li className="py-3" key={item.id}>
          <p className="text-sm text-muted">Cuota pendiente hoy</p>
          <Link className="ui-button ui-button-ghost justify-start px-0 [overflow-wrap:anywhere]"
            href={agreementUrl(business, { acuerdo: item.id })}>{item.client_name} · {item.concept}</Link>
        </li>)}{debts.data.map(item => <li className="py-3" key={item.id}>
          <p className="text-sm text-muted">Adeudo vencido el {dateLabel(item.due_date)} · {mxn(item.pending_amount)}</p>
          <Link className="ui-button ui-button-ghost justify-start px-0 [overflow-wrap:anywhere]"
            href={debtUrl(business, { folio: item.id })}>{item.client_name} · {item.concept}</Link>
        </li>)}</ul>
        <div className="flex flex-wrap gap-2">
          {(agreements.count ?? 0) > 10 && <Link className="ui-button ui-button-secondary" href={agreementUrl(business, { estado: "today" })}>Ver cuotas de hoy</Link>}
          {(debts.count ?? 0) > 10 && <Link className="ui-button ui-button-secondary" href={debtUrl(business, { estado: "vencido" })}>Ver adeudos vencidos</Link>}
        </div>
      </SectionCard> : <SectionCard className="p-4 sm:p-6"><EmptyState title="No hay avisos pendientes" /></SectionCard>}
  </main>;
}
