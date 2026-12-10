import Link from "next/link";
import type { ReactNode } from "react";
import { CustomerNoteList, NewCustomerNote, type NoteView } from "@/components/customers/customer-notes";
import { CustomerTimeline } from "@/components/customers/customer-timeline";
import { DebtStatus } from "@/components/debts/debt-display";
import { WorkspaceTab } from "@/components/motion/navigation-progress";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatCard } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import type { createClient } from "@/lib/db/supabase/server";
import { agreementUrl, dateLabel, states as agreementStates } from "@/lib/domain/agreements/rules";
import { listAgreements, readAgreementZone, type Agreement } from "@/lib/domain/agreements/store";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import type { Customer } from "@/lib/domain/customers/rules";
import {
  agreementFilters, canManageNote, customerSegments, debtFilters, parseAgreementFilter, parseDebtFilter, parseSection, parseTimelineCursor,
  profileSections, type CustomerProfile, type ProfileSection,
} from "@/lib/domain/customers/profile-rules";
import {
  customerDebtsPageSize, listCustomerDebts, listCustomerNotes, listCustomerTimeline, readCustomerProfile,
} from "@/lib/domain/customers/profile-store";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";

type Client = Awaited<ReturnType<typeof createClient>>;
type Params = Record<string, string | string[] | undefined>;

const single = (value: string | string[] | undefined) => typeof value === "string" ? value : undefined;
const sheet = (value: unknown) => typeof value === "string" && /^[1-9]\d{0,4}$/.test(value) ? Number(value) : 1;
const linkStyle = "inline-flex min-h-11 items-center text-sm font-semibold text-action underline underline-offset-4";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toLocaleUpperCase("es-MX");
}

function Fact({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0 py-2.5 sm:grid sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:gap-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-sm font-semibold tabular-nums [overflow-wrap:anywhere] sm:text-right">
        {children}
        {hint && <span className="block text-xs font-normal text-muted">{hint}</span>}
      </dd>
    </div>
  );
}

function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <SectionCard className="min-w-0 p-4 sm:p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold tracking-tight">{title}</h3>
        {action}
      </div>
      {children}
    </SectionCard>
  );
}

function LoadError({ what }: { what: string }) {
  return (
    <p role="alert" className="ui-alert ui-alert-error">
      No pudimos cargar {what}. Revisa tu conexión y vuelve a cargar la página. Los datos mostrados pueden estar desactualizados.
    </p>
  );
}

function AgreementBadge({ agreement }: { agreement: Agreement }) {
  const tone = agreement.status === "fulfilled" ? "success" : agreement.status === "overdue" ? "warning"
    : agreement.status === "partial" ? "info" : "neutral";
  return <StatusBadge tone={tone}>{agreementStates[agreement.status]}</StatusBadge>;
}

export async function CustomerProfileView({ supabase, businessId, userId, role, customer, params, context, edit, remove }: {
  supabase: Client;
  businessId: string;
  userId: string;
  role: string;
  customer: Customer;
  params: Params;
  context: Record<string, string>;
  edit: string;
  remove?: string;
}) {
  const section = parseSection(single(params.seccion));
  const debtFilter = parseDebtFilter(single(params.filtro));
  const agreementFilter = parseAgreementFilter(single(params.filtro));
  const page = sheet(single(params.hoja));
  const cursor = parseTimelineCursor(single(params.antes), single(params.clave));
  const base = { ...context, vista: "detalle", cliente: customer.id };
  const here = (extra: Record<string, string> = {}) => "/app/clientes?" + new URLSearchParams({ ...base, ...extra, negocio: businessId });
  const tab = (name: ProfileSection, extra: Record<string, string> = {}) => here(name === "resumen" ? extra : { seccion: name, ...extra });

  // Una sola ronda de lecturas en paralelo por sección. Nada de cálculos financieros en el navegador.
  const [profile, zone, openDebts, recent, timeline, debts, agreements, notes] = await Promise.all([
    readCustomerProfile(supabase, businessId, customer.id),
    readAgreementZone(supabase, businessId),
    listCustomerDebts(supabase, businessId, customer.id, "activos", 1),
    section === "resumen" ? listCustomerTimeline(supabase, businessId, customer.id, null, 5) : null,
    section === "actividad" ? listCustomerTimeline(supabase, businessId, customer.id, cursor) : null,
    section === "adeudos" ? listCustomerDebts(supabase, businessId, customer.id, debtFilter, page) : null,
    section === "acuerdos" ? listAgreements(supabase, businessId, {
      customer: customer.id, page, size: 10,
      mode: agreementFilter === "activos" ? "active" : agreementFilter === "vencidos" ? "overdue" : agreementFilter === "cumplidos" ? "fulfilled" : undefined,
    }) : null,
    section === "notas" ? listCustomerNotes(supabase, businessId, customer.id) : null,
  ]);
  const data: CustomerProfile | null = profile.data;
  const timeZone = zone.data?.agreement_time_zone ?? "America/Mexico_City";
  const stamp = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone });
  const day = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone });
  const segment = data ? customerSegments[data.segment] : null;
  const open = openDebts.data ?? [];
  const openCount = openDebts.count ?? 0;
  const soleOpen = !openDebts.error && openCount === 1 ? open[0] : undefined;

  const actions = (
    <div className="flex flex-wrap gap-2">
      <Link href={debtUrl(businessId, { cliente: customer.id, vista: "nuevo" })} className="ui-button ui-button-primary">Registrar adeudo</Link>
      {openCount > 0 && <Link className="ui-button ui-button-secondary"
        href={soleOpen ? debtUrl(businessId, { folio: soleOpen.id, vista: "abono" }) : tab("adeudos", { filtro: "activos" })}>
        Registrar abono
      </Link>}
      {openCount > 0 && <Link className="ui-button ui-button-secondary"
        href={agreementUrl(businessId, { vista: "nuevo", cliente: customer.id, adeudo: soleOpen?.id })}>Crear acuerdo</Link>}
      <Link className="ui-button ui-button-secondary"
        href={checkoutUrl(businessId, soleOpen ? { cliente: customer.id, adeudo: soleOpen.id } : { cliente: customer.id })}>Cobro rápido</Link>
      <Link href={edit} className="ui-button ui-button-ghost">Editar cliente</Link>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      <SectionCard className="space-y-4 p-4 sm:p-6">
        <div className="flex min-w-0 flex-wrap items-start gap-4">
          <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-panel bg-mist text-base font-semibold text-action">{initials(customer.name)}</span>
          <div className="min-w-0 flex-1 basis-56">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="min-w-0 text-xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">{customer.name}</h2>
              {segment && <StatusBadge tone={segment.tone}>{segment.label}</StatusBadge>}
            </div>
            <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{customer.contact ?? "Sin contacto registrado"}</p>
            <p className="mt-0.5 text-xs text-muted">
              Cliente desde <time dateTime={customer.created_at}>{day.format(new Date(customer.created_at))}</time>
              {data && <> · Última actividad <time dateTime={data.last_activity}>{stamp.format(new Date(data.last_activity))}</time></>}
            </p>
          </div>
        </div>
        {actions}
        {segment && <p className="text-xs text-muted"><span className="font-semibold">Estado comercial:</span> {segment.rule}</p>}
      </SectionCard>

      {profile.error && <LoadError what="el resumen financiero" />}
      <dl className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-label="Indicadores del cliente">
        <StatCard label="Saldo pendiente" emphasis value={data ? mxn(data.debts.pending) : "—"}
          detail={data ? (data.debts.open === 1 ? "1 adeudo activo" : data.debts.open + " adeudos activos") : "Sin datos"} />
        <StatCard label="Total abonado" value={data ? mxn(data.debts.paid) : "—"}
          detail={data ? "De " + mxn(data.debts.original) + " registrados" : "Sin datos"} />
        <StatCard label="Adeudos vencidos" value={data ? String(data.debts.overdue) : "—"}
          detail={data ? (data.debts.overdue ? mxn(data.debts.overdue_amount) + " vencidos" : "Ninguno vencido") : "Sin datos"} />
        <StatCard label="Acuerdos activos" value={data ? String(data.agreements.active) : "—"}
          detail={data ? (data.agreements.next_due ? "Próxima cuota " + dateLabel(data.agreements.next_due) : "Sin cuotas pendientes") : "Sin datos"} />
      </dl>

      <nav aria-label="Secciones de la ficha" className="ui-workspace-tabs vark-profile-tabs">
        {(Object.keys(profileSections) as ProfileSection[]).map(name => (
          <WorkspaceTab key={name} href={tab(name)} aria-current={section === name ? "page" : undefined} scroll={false}>
            {profileSections[name]}
          </WorkspaceTab>
        ))}
      </nav>

      {section === "resumen" && (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Panel title="Resumen financiero">
            {data ? <dl className="divide-y divide-line">
              <Fact label="Saldo pendiente">{mxn(data.debts.pending)}</Fact>
              <Fact label="Total de adeudos originales">{mxn(data.debts.original)}</Fact>
              <Fact label="Total abonado">{mxn(data.debts.paid)}</Fact>
              <Fact label="Adeudos vencidos">{data.debts.overdue}{data.debts.overdue > 0 && " · " + mxn(data.debts.overdue_amount)}</Fact>
              <Fact label="Adeudos activos">{data.debts.open}</Fact>
              <Fact label="Próximo vencimiento">{data.debts.next_due ? dateLabel(data.debts.next_due) : "Sin vencimientos próximos"}</Fact>
              <Fact label="Último pago registrado">{data.payments.last_payment ? stamp.format(new Date(data.payments.last_payment)) : "Sin pagos"}</Fact>
            </dl> : <p className="py-3 text-sm text-muted">Sin datos disponibles.</p>}
          </Panel>

          <Panel title="Origen del dinero">
            {data ? <dl className="divide-y divide-line">
              <Fact label="Registrado manualmente" hint="Efectivo, transferencia u otro capturado por el comercio">{mxn(data.payments.manual)}</Fact>
              <Fact label="Confirmado por VARK Verify" hint="Evidencia verificada del proveedor">{mxn(data.payments.verified)}</Fact>
              <Fact label="Operaciones simuladas" hint="Pruebas locales, no es dinero real">{mxn(data.payments.simulated)}</Fact>
              <Fact label="Solicitudes de cobro pendientes" hint="Aún no es dinero recibido">
                {data.requests.open ? mxn(data.requests.open_amount) + " · " + data.requests.open + (data.requests.open === 1 ? " solicitud" : " solicitudes") : "Ninguna"}
              </Fact>
              {data.payments.reversals > 0 && <Fact label="Reversiones auditables">{data.payments.reversals}</Fact>}
            </dl> : <p className="py-3 text-sm text-muted">Sin datos disponibles.</p>}
          </Panel>

          <Panel title="Relación comercial">
            {data ? <dl className="divide-y divide-line">
              <Fact label="Estado" hint={segment?.rule}>{segment?.label}</Fact>
              <Fact label="Adeudos históricos">{data.debts.total}</Fact>
              <Fact label="Operaciones liquidadas">{data.debts.settled}</Fact>
              <Fact label="Acuerdos activos">{data.agreements.active}{data.agreements.overdue > 0 && " · " + data.agreements.overdue + " vencidos"}</Fact>
              <Fact label="Acuerdos cumplidos">{data.agreements.fulfilled}</Fact>
              <Fact label="Última actividad comercial">{data.last_commercial_activity ? stamp.format(new Date(data.last_commercial_activity)) : "Sin movimientos"}</Fact>
            </dl> : <p className="py-3 text-sm text-muted">Sin datos disponibles.</p>}
          </Panel>

          <Panel title="Información general">
            <dl className="divide-y divide-line">
              <Fact label="Nombre completo">{customer.name}</Fact>
              <Fact label="Contacto">{customer.contact ?? "Sin contacto"}</Fact>
              <Fact label="Fecha de registro">{stamp.format(new Date(customer.created_at))}</Fact>
              <Fact label="Última actualización">{stamp.format(new Date(customer.updated_at))}</Fact>
              <Fact label="Identificador interno"><span className="font-mono text-xs font-normal">{customer.id}</span></Fact>
            </dl>
          </Panel>

          <div className="lg:col-span-2">
            <Panel title="Actividad reciente" action={<Link className={linkStyle} href={tab("actividad")}>Ver toda la actividad</Link>}>
              {recent?.error ? <LoadError what="la actividad" />
                : recent?.data.length ? <div className="pt-3"><CustomerTimeline events={recent.data} businessId={businessId} timeZone={timeZone} compact /></div>
                : <EmptyState title="Sin actividad" description="Los adeudos, abonos, cobros y acuerdos de este cliente aparecerán aquí." />}
            </Panel>
          </div>
        </div>
      )}

      {section === "actividad" && timeline && (
        <SectionCard className="space-y-4 p-4 sm:p-6">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Línea de tiempo comercial</h3>
            <p className="mt-1 text-sm text-muted">Del evento más reciente al más antiguo. Horario del negocio: {timeZone === "America/Mexico_City" ? "Ciudad de México" : timeZone.replace("America/", "").replaceAll("_", " ")}.</p>
          </div>
          {timeline.error ? <LoadError what="la actividad" />
            : timeline.data.length ? <CustomerTimeline events={timeline.data} businessId={businessId} timeZone={timeZone} />
            : <EmptyState title={cursor ? "No hay actividad anterior" : "Sin actividad"} description="Todavía no hay movimientos registrados para este cliente." />}
          {!timeline.error && (cursor || timeline.more) && (
            <nav aria-label="Más actividad" className="flex flex-wrap justify-between gap-2 border-t border-line pt-3">
              {cursor ? <Link className="ui-button ui-button-ghost" href={tab("actividad")}>Volver a lo más reciente</Link> : <span />}
              {timeline.more && timeline.data.length > 0 && <Link className="ui-button ui-button-secondary" scroll={false}
                href={tab("actividad", { antes: timeline.data.at(-1)!.occurred_at, clave: timeline.data.at(-1)!.event_key })}>
                Ver actividad anterior
              </Link>}
            </nav>
          )}
        </SectionCard>
      )}

      {section === "adeudos" && debts && (
        <SectionCard className="min-w-0">
          <div className="space-y-2 border-b border-line px-4 pt-4 pb-3 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold tracking-tight">Adeudos del cliente</h3>
              {debts.count !== null && !debts.error && <p className="text-sm text-muted"><strong className="text-ink tabular-nums">{debts.count}</strong> {debts.count === 1 ? "adeudo" : "adeudos"}</p>}
            </div>
            <nav aria-label="Filtrar adeudos" className="flex flex-wrap gap-1.5">
              {(Object.keys(debtFilters) as (keyof typeof debtFilters)[]).map(name => (
                <Link key={name} href={tab("adeudos", { filtro: name })} aria-current={debtFilter === name ? "true" : undefined} scroll={false}
                  className="vark-filter-chip">{debtFilters[name]}</Link>
              ))}
            </nav>
          </div>
          {debts.error ? <div className="p-4 sm:p-6"><LoadError what="los adeudos" /></div>
            : debts.data.length ? <ul aria-label="Adeudos" className="divide-y divide-line">
              {debts.data.map(debt => (
                <li key={debt.id} className="grid min-w-0 gap-x-4 gap-y-2 px-4 py-3 sm:px-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <Link href={debtUrl(businessId, { folio: debt.id })} className="inline-flex min-h-11 items-center text-sm font-semibold text-action [overflow-wrap:anywhere] hover:underline">{debt.concept}</Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <DebtStatus status={debt.status} />
                      <span>Vence <time dateTime={debt.due_date}>{dateLabel(debt.due_date)}</time></span>
                    </div>
                  </div>
                  <dl className="grid grid-cols-3 gap-2 text-sm">
                    <div className="min-w-0"><dt className="text-xs text-muted">Original</dt><dd className="font-medium tabular-nums [overflow-wrap:anywhere]">{mxn(debt.original_amount)}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted">Abonado</dt><dd className="font-medium tabular-nums [overflow-wrap:anywhere]">{mxn(debt.total_paid)}</dd></div>
                    <div className="min-w-0"><dt className="text-xs text-muted">Saldo</dt><dd className="font-semibold text-action tabular-nums [overflow-wrap:anywhere]">{mxn(debt.pending_amount)}</dd></div>
                    <div className="col-span-3 text-xs text-muted">Registrado <time dateTime={debt.created_at}>{day.format(new Date(debt.created_at))}</time></div>
                  </dl>
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Link className="ui-button ui-button-ghost" href={debtUrl(businessId, { folio: debt.id })}>Detalle<span className="sr-only"> de {debt.concept}</span></Link>
                    {debt.status !== "pagado" && <Link className="ui-button ui-button-secondary" href={checkoutUrl(businessId, { cliente: customer.id, adeudo: debt.id })}>
                      Cobro rápido<span className="sr-only"> para {debt.concept}</span>
                    </Link>}
                    {debt.status !== "pagado" && <Link className="ui-button ui-button-secondary" href={debtUrl(businessId, { folio: debt.id, vista: "abono" })}>
                      Abonar<span className="sr-only"> a {debt.concept}</span>
                    </Link>}
                  </div>
                </li>
              ))}
            </ul>
            : <div className="p-4 sm:p-6"><EmptyState title={debtFilter === "todos" ? "Sin adeudos" : "No hay adeudos en este filtro"}
                description={debtFilter === "todos" ? "Este cliente aún no tiene adeudos registrados." : "Elige otro filtro para revisar el historial."}
                action={<Link className="ui-button ui-button-primary" href={debtUrl(businessId, { cliente: customer.id, vista: "nuevo" })}>Registrar adeudo</Link>} /></div>}
          {!debts.error && (page > 1 || (debts.count ?? 0) > page * customerDebtsPageSize) && (
            <nav aria-label="Páginas de adeudos" className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-2 sm:px-6">
              {page > 1 && <Link className="ui-button ui-button-ghost" scroll={false} href={tab("adeudos", { filtro: debtFilter, hoja: String(page - 1) })}>Anterior</Link>}
              {(debts.count ?? 0) > page * customerDebtsPageSize && <Link className="ui-button ui-button-ghost" scroll={false} href={tab("adeudos", { filtro: debtFilter, hoja: String(page + 1) })}>Siguiente</Link>}
            </nav>
          )}
        </SectionCard>
      )}

      {section === "acuerdos" && agreements && (
        <SectionCard className="min-w-0">
          <div className="space-y-2 border-b border-line px-4 pt-4 pb-3 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold tracking-tight">Acuerdos de pago</h3>
              <Link className={linkStyle} href={agreementUrl(businessId, { cliente: customer.id })}>Abrir en VARK Acuerdos</Link>
            </div>
            <nav aria-label="Filtrar acuerdos" className="flex flex-wrap gap-1.5">
              {(Object.keys(agreementFilters) as (keyof typeof agreementFilters)[]).map(name => (
                <Link key={name} href={tab("acuerdos", { filtro: name })} aria-current={agreementFilter === name ? "true" : undefined} scroll={false}
                  className="vark-filter-chip">{agreementFilters[name]}</Link>
              ))}
            </nav>
          </div>
          {agreements.error ? <div className="p-4 sm:p-6"><LoadError what="los acuerdos" /></div>
            : agreements.data?.length ? <ul aria-label="Acuerdos" className="divide-y divide-line">
              {agreements.data.map(item => (
                <li key={item.id} className="grid min-w-0 gap-x-4 gap-y-2 px-4 py-3 sm:px-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold [overflow-wrap:anywhere]">{item.concept}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <AgreementBadge agreement={item} />
                      <span>{item.kind === "promise" ? "Promesa de pago" : "Plan de abonos"}</span>
                    </div>
                  </div>
                  <div className="text-sm tabular-nums">
                    <p><strong>{mxn(item.paid)}</strong> <span className="text-muted">de {mxn(item.committed)} cubiertos</span></p>
                    <p className="text-xs text-muted">Saldo real del adeudo {mxn(item.balance)}{item.lifecycle === "open" && item.next_due ? " · Próxima cuota " + dateLabel(item.next_due) : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2 md:justify-end">
                    <Link className="ui-button ui-button-secondary" href={agreementUrl(businessId, { acuerdo: item.id })}>Ver acuerdo<span className="sr-only"> de {item.concept}</span></Link>
                    <Link className="ui-button ui-button-ghost" href={debtUrl(businessId, { folio: item.debt_id })}>Ver adeudo</Link>
                  </div>
                </li>
              ))}
            </ul>
            : <div className="p-4 sm:p-6"><EmptyState title={agreementFilter === "todos" ? "Sin acuerdos" : "No hay acuerdos en este filtro"}
                description="Los compromisos de pago de este cliente aparecerán aquí."
                action={openCount > 0 ? <Link className="ui-button ui-button-secondary" href={agreementUrl(businessId, { vista: "nuevo", cliente: customer.id })}>Crear acuerdo</Link> : undefined} /></div>}
          {!agreements.error && (page > 1 || (agreements.count ?? 0) > page * 10) && (
            <nav aria-label="Páginas de acuerdos" className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-2 sm:px-6">
              {page > 1 && <Link className="ui-button ui-button-ghost" scroll={false} href={tab("acuerdos", { filtro: agreementFilter, hoja: String(page - 1) })}>Anterior</Link>}
              {(agreements.count ?? 0) > page * 10 && <Link className="ui-button ui-button-ghost" scroll={false} href={tab("acuerdos", { filtro: agreementFilter, hoja: String(page + 1) })}>Siguiente</Link>}
            </nav>
          )}
        </SectionCard>
      )}

      {section === "notas" && notes && (
        <SectionCard className="space-y-4 p-4 sm:p-6">
          <div>
            <h3 className="text-lg font-semibold tracking-tight">Notas privadas</h3>
            <p className="mt-1 text-sm text-muted">Solo las ve el equipo del negocio. No aparecen en comprobantes ni se envían al cliente o a VARK AI.</p>
          </div>
          <NewCustomerNote businessId={businessId} customerId={customer.id} />
          {notes.error ? <LoadError what="las notas" />
            : notes.data.length ? <CustomerNoteList businessId={businessId} customerId={customer.id} notes={notes.data.map((note): NoteView => ({
                id: note.id,
                content: note.content,
                author: note.author_id === userId ? "Tú" : notes.names.get(note.author_id) ?? "Integrante del equipo",
                created: stamp.format(new Date(note.created_at)),
                createdIso: note.created_at,
                edited: new Date(note.updated_at).getTime() - new Date(note.created_at).getTime() > 1000 ? stamp.format(new Date(note.updated_at)) : null,
                canManage: canManageNote(role, note.author_id, userId),
              }))} />
            : <EmptyState title="Sin notas" description="Guarda preferencias de pago, acuerdos verbales o pendientes de este cliente." />}
          {(notes.count ?? 0) > notes.data.length && <p className="text-sm text-muted">Se muestran las {notes.data.length} notas más recientes de {notes.count}.</p>}
        </SectionCard>
      )}

      {remove && <Link href={remove} className="ui-button ui-button-ghost w-fit text-error-text">Eliminar ficha</Link>}
    </div>
  );
}
