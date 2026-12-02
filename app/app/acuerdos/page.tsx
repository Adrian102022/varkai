import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AgreementForm } from "@/components/agreements/agreement-form";
import { AgreementReminder } from "@/components/agreements/reminder";
import { BusinessSelector } from "@/components/business-selector";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceShell } from "@/components/workspace-shell";
import { mexicoDay } from "@/lib/ai/language";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { agreementUrl, cents, dateLabel, decimal, events, origins, states, whatsappNumber } from "@/lib/domain/agreements/rules";
import { agreementMetrics, agreementPageSize, listAgreements, readAgreement, readAgreementHistory, readAgreementZone, readInstallments,
  type Agreement, type AgreementMetrics } from "@/lib/domain/agreements/store";
import { customerUrl, isCustomerId } from "@/lib/domain/customers/rules";
import { readCustomer } from "@/lib/domain/customers/store";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";
import { listDebts, readDebt } from "@/lib/domain/debts/store";

export const metadata = { title: "Acuerdos de pago" };
const filters = { today: "Compromisos de hoy", upcoming: "Próximos pagos", overdue: "Vencidos", active: "Activos", fulfilled: "Cumplidos",
  reminders: "Con recordatorio", pending: "Pendientes", partial: "Parcialmente cumplidos", cancelled: "Cancelados", rescheduled: "Reprogramados" } as const;
const summary: (keyof Omit<AgreementMetrics, "outstanding">)[] = ["today", "upcoming", "overdue", "active", "fulfilled"];
const single = (value: string | string[] | undefined) => typeof value === "string" ? value : undefined;
const stamp = (value: string, timeZone: string) => new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));

function AgreementStatus({ agreement }: { agreement: Agreement }) {
  const tone = agreement.status === "fulfilled" ? "success" : agreement.status === "overdue" ? "warning"
    : agreement.status === "partial" ? "info" : "neutral";
  return <StatusBadge tone={tone}>{states[agreement.status]}</StatusBadge>;
}

function Progress({ agreement }: { agreement: Agreement }) {
  const total = cents(agreement.committed);
  const paid = cents(agreement.paid);
  const percent = total > BigInt(0) ? Number(paid * BigInt(100) / total) : 0;
  return <div className="space-y-1.5">
    <p className="text-sm tabular-nums"><strong>{mxn(agreement.paid)}</strong> <span className="text-muted">de {mxn(agreement.committed)} cubiertos</span></p>
    <progress className="h-2 w-full accent-action" value={percent} max={100} aria-label="Progreso del acuerdo" />
  </div>;
}

export default async function AgreementsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, user } = await requireWorkspaceUser("/app/acuerdos");
  const [membership, params] = await Promise.all([readMemberships(supabase, user.id), searchParams]);
  if (membership.error || !membership.data) return <WorkspaceUnavailable />;
  const active = resolveActiveMembership(membership.data, params.negocio);
  if (!active) {
    if (params.negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const { id: business, name } = active.business;
  const overviewUrl = agreementUrl(business);
  const q = single(params.q)?.trim().slice(0, 100) ?? "";
  const requestedMode = single(params.estado);
  const mode = requestedMode && Object.hasOwn(filters, requestedMode) ? requestedMode : undefined;
  const reportedPage = Number(single(params.pagina));
  const page = Number.isSafeInteger(reportedPage) && reportedPage > 0 && reportedPage <= 10000 ? reportedPage : 1;
  const customer = single(params.cliente);
  const debt = single(params.adeudo);
  const id = single(params.acuerdo);
  if ([customer, debt, id].some(value => value !== undefined && !isCustomerId(value))) notFound();
  const scope = { q, estado: mode, cliente: customer, adeudo: debt };
  const creating = params.vista === "nuevo";
  const [zone, totals, list, detail, options, selectedDebt, reminders] = await Promise.all([
    readAgreementZone(supabase, business),
    !id && !creating ? agreementMetrics(supabase, business) : null,
    !id && !creating ? listAgreements(supabase, business, { mode, q, customer, debt, page }) : null,
    id ? readAgreement(supabase, business, id) : null,
    creating && !debt ? listDebts(supabase, business, { customer, openOnly: true, size: 100 }) : null,
    creating && debt ? readDebt(supabase, business, debt) : null,
    !id && !creating && mode !== "reminders" ? listAgreements(supabase, business, { mode: "reminders", size: 5 }) : null,
  ]);
  const record = detail?.data ?? undefined;
  if (id && !record && !detail?.error) notFound();
  const timeZone = zone.data?.agreement_time_zone;
  const today = mexicoDay(new Date(), timeZone);
  const [installments, history, contact] = record ? await Promise.all([
    readInstallments(supabase, business, record.id), readAgreementHistory(supabase, business, record.id),
    readCustomer(supabase, business, record.client_id),
  ]) : [null, null, null];
  const calendar = installments?.data ?? [];
  const next = calendar.find(item => cents(item.paid) < cents(item.amount));
  const open = record?.lifecycle === "open";
  const error = zone.error || totals?.error || list?.error || detail?.error || options?.error || selectedDebt?.error || installments?.error || history?.error || contact?.error;
  const debts = selectedDebt?.data && cents(selectedDebt.data.pending_amount) > BigInt(0) ? [selectedDebt.data] : options?.data ?? [];

  return <WorkspaceShell activePage="acuerdos" businessName={name} businessId={business}>
    <PageHeader title={creating ? "Nuevo acuerdo" : record ? "Detalle del acuerdo" : "Acuerdos de pago"}
      description={!creating && !record ? "Consulta compromisos, próximas cuotas y pagos vencidos." : undefined} actions={
      <div className="flex flex-wrap gap-2">
        <BusinessSelector memberships={membership.data} activeId={business} pathname="/app/acuerdos" />
        {id || creating ? <Link className="ui-button ui-button-secondary" href={overviewUrl}>Volver a acuerdos</Link>
          : <Link className="ui-button ui-button-primary" href={agreementUrl(business, { vista: "nuevo", cliente: customer, adeudo: debt })}>Nuevo acuerdo</Link>}
      </div>} />

    {error ? <p className="ui-alert ui-alert-error" role="alert">No se pudieron cargar los acuerdos. Recarga la página e inténtalo de nuevo.</p>
      : creating ? <SectionCard className="max-w-3xl space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Compromiso de pago</h2>
        {debts.length ? <AgreementForm business={business} businessName={name} today={today} debts={debts} selected={debt} />
          : <EmptyState title="No hay un adeudo con saldo para registrar un acuerdo" action={<Link href={debtUrl(business, customer ? { cliente: customer } : {})} className="ui-button ui-button-secondary">Ver adeudos</Link>} />}
      </SectionCard> : record ? <>
        <SectionCard className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0"><h2 className="text-xl font-semibold [overflow-wrap:anywhere]">{record.client_name}</h2>
              <p className="text-sm text-muted [overflow-wrap:anywhere]">{record.concept} · {record.kind === "promise" ? "Promesa de pago" : "Plan de abonos"}</p></div>
            <AgreementStatus agreement={record} />
          </div>
          <Progress agreement={record} />
          <dl className="grid gap-2 sm:grid-cols-2"><div><dt className="text-sm text-muted">Saldo real del adeudo</dt><dd className="font-semibold tabular-nums">{mxn(record.balance)}</dd></div>
            {open && <div><dt className="text-sm text-muted">Comprometido pendiente</dt><dd className="font-semibold tabular-nums">{mxn(record.outstanding)}</dd></div>}
          </dl>
          {record.notes && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{record.notes}</p>}
          <div className="flex flex-wrap gap-2">
            {open && <Link className="ui-button ui-button-primary" href="#editar-acuerdo">Gestionar acuerdo</Link>}
            {open && next && <Link className="ui-button ui-button-secondary" href="#recordatorio">Preparar recordatorio</Link>}
            <Link className="ui-button ui-button-ghost" href={debtUrl(business, { folio: record.debt_id })}>Ver adeudo</Link>
            <Link className="ui-button ui-button-ghost" href={customerUrl(business, { vista: "detalle", cliente: record.client_id })}>Ficha del cliente</Link>
          </div>
        </SectionCard>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <SectionCard className="space-y-3 p-4 sm:p-6">
            <h2 className="text-lg font-semibold">Calendario de pagos</h2>
            <ol className="divide-y divide-line">{calendar.map(item => {
              const covered = cents(item.amount) === cents(item.paid);
              return <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <p className="font-medium">{dateLabel(item.due_on)}</p><div className="text-right text-sm tabular-nums">
                  <p className="font-semibold">{mxn(item.amount)}</p>
                  <p className="text-muted">{covered ? "Cubierto" : cents(item.paid) > BigInt(0) ? mxn(item.paid) + " cubiertos" : "Sin abono asignado"}</p>
                </div></li>;
            })}</ol>
          </SectionCard>
          <SectionCard className="space-y-3 p-4 sm:p-6">
            <h2 className="text-lg font-semibold">Historial del acuerdo</h2>
            {record.replaces && <Link className="ui-button ui-button-ghost" href={agreementUrl(business, { acuerdo: record.replaces })}>Ver acuerdo anterior</Link>}
            <ol className="divide-y divide-line">{history?.data?.map(entry => <li key={entry.id} className="py-3 text-sm">
              <p className="font-semibold">{events[entry.event]}</p>
              <p className="text-muted">{stamp(entry.created_at, timeZone ?? "America/Mexico_City")}
                {entry.detail.amount && " · " + mxn(entry.detail.amount)}{entry.detail.origin && " · " + origins[entry.detail.origin]}</p>
              {entry.detail.replacement && <Link className="ui-button ui-button-ghost" href={agreementUrl(business, { acuerdo: entry.detail.replacement })}>Ver nuevo calendario</Link>}
            </li>)}</ol>
          </SectionCard>
        </div>
        {open && <SectionCard id="editar-acuerdo" className="max-w-3xl space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Gestionar acuerdo</h2>
          <AgreementForm key={record.id + ":" + record.version} business={business} businessName={name} today={today} debts={[]} agreement={record} installments={calendar} />
        </SectionCard>}
        {open && next && <SectionCard id="recordatorio" className="max-w-3xl space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Preparar recordatorio</h2>
          <AgreementReminder key={record.version} name={record.client_name} amount={mxn(decimal(cents(next.amount) - cents(next.paid)))}
            due={next.due_on} number={whatsappNumber(contact?.data?.contact ?? null)} />
        </SectionCard>}
      </> : <>
        {reminders?.error && <p role="alert" className="ui-alert ui-alert-error">No se pudieron cargar los recordatorios.</p>}
        {Boolean(reminders?.data?.length) && <SectionCard className="space-y-2 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Recordatorios de cobranza</h2>
          <ul className="divide-y divide-line">
            {reminders?.data?.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <p className="text-sm [overflow-wrap:anywhere]"><strong>{item.client_name}</strong> · {item.concept}
                {item.next_due && " · " + dateLabel(item.next_due)}</p>
              <Link className="ui-button ui-button-secondary" href={agreementUrl(business, { acuerdo: item.id }) + "#recordatorio"}>
                Revisar borrador<span className="sr-only"> de {item.client_name}</span>
              </Link>
            </li>)}
          </ul>
          {(reminders?.count ?? 0) > 5 && <Link className="ui-button ui-button-ghost" href={agreementUrl(business, { estado: "reminders" })}>
            Ver todos los recordatorios
          </Link>}
        </SectionCard>}
        {totals?.data && <SectionCard className="space-y-4 bg-mist p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2"><h2 className="text-lg font-semibold">Agenda de cobranza</h2>
            <p className="text-sm text-muted">Comprometido pendiente <strong className="ml-1 text-lg text-action tabular-nums">{mxn(totals.data.outstanding)}</strong></p></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">{summary.map(key => <Link key={key}
            className={"flex min-h-12 flex-col rounded-control border p-2.5 text-sm " + (mode === key ? "border-action bg-ink text-paper" : "border-line bg-paper hover:border-action")}
            aria-current={mode === key ? "true" : undefined} href={agreementUrl(business, { ...scope, estado: key })}>
            <span className="text-lg font-semibold tabular-nums">{totals.data?.[key]}</span><span className={mode === key ? "text-on-dark" : "text-muted"}>{filters[key]}</span></Link>)}</div>
        </SectionCard>}
        <SectionCard className="space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">Acuerdos</h2>
          <form action="/app/acuerdos" className="grid items-end gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto]" role="search">
            <input type="hidden" name="negocio" value={business} />
            {customer && <input type="hidden" name="cliente" value={customer} />}{debt && <input type="hidden" name="adeudo" value={debt} />}
            <label className="text-sm font-medium">Cliente o concepto<input className="ui-input mt-1" type="search" name="q" defaultValue={q} maxLength={100} /></label>
            <label className="text-sm font-medium">Estado<select className="ui-input mt-1" name="estado" defaultValue={mode ?? ""}>
              <option value="">Todos</option>{Object.entries(filters).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
            </select></label>
            <button type="submit" className="ui-button ui-button-secondary">Filtrar</button>
          </form>
          {(q || mode || customer || debt) && <Link href={overviewUrl} className="ui-button ui-button-ghost">Limpiar filtros</Link>}
          {list?.data?.length ? <ul aria-label="Acuerdos del negocio" className="divide-y divide-line border-y border-line">{list.data.map(item =>
            <li className="grid min-w-0 gap-3 py-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_auto] md:items-center" key={item.id}>
              <div className="min-w-0">
                <h3 className="font-semibold [overflow-wrap:anywhere]">{item.client_name}</h3>
                <p className="mt-0.5 text-sm text-muted [overflow-wrap:anywhere]">{item.concept}</p>
                <div className="mt-2"><AgreementStatus agreement={item} /></div>
              </div>
              <div className="min-w-0">
                <Progress agreement={item} />
                <p className="mt-1 text-sm tabular-nums">Saldo {mxn(item.balance)}{item.lifecycle === "open" && item.next_due ? " · Próxima cuota " + dateLabel(item.next_due) : ""}</p>
              </div>
              <Link href={agreementUrl(business, { acuerdo: item.id }) + (mode === "reminders" ? "#recordatorio" : "")} className="ui-button ui-button-secondary justify-self-start">{mode === "reminders" ? "Revisar borrador" : "Ver acuerdo"}<span className="sr-only"> de {item.client_name}</span></Link>
            </li>)}</ul>
            : <EmptyState title={q || mode || customer || debt ? "No hay acuerdos con estos filtros" : "Aún no hay compromisos de pago"}
                description={q || mode || customer || debt ? "Cambia la búsqueda o elige otro estado." : "Puedes programar una fecha de pago o dividir un adeudo en abonos."} />}
          {((list?.count ?? 0) > page * agreementPageSize || page > 1) && <div className="flex justify-between gap-2">
            {page > 1 && <Link className="ui-button ui-button-ghost" href={agreementUrl(business, { ...scope, pagina: String(page - 1) })}>Anterior</Link>}
            {(list?.count ?? 0) > page * agreementPageSize && <Link className="ui-button ui-button-ghost" href={agreementUrl(business, { ...scope, pagina: String(page + 1) })}>Siguiente</Link>}
          </div>}
        </SectionCard>
      </>}
  </WorkspaceShell>;
}
