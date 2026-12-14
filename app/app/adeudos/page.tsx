import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DebtList, DebtStatus, debtStatusLabels, financeInput, financeLink, financialDate } from "@/components/debts/debt-display";
import { ReversalForm } from "@/components/debts/reversal-form";
import { FinancialForm } from "@/components/debts/financial-form";
import { ActiveFilters } from "@/components/ui/active-filters";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { RecordHeading } from "@/components/ui/record-heading";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceTab } from "@/components/motion/navigation-progress";
import { WorkspaceContent } from "@/components/workspace-content";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { agreementUrl } from "@/lib/domain/agreements/rules";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { customerUrl, isCustomerId, normalizeCustomerText } from "@/lib/domain/customers/rules";
import { addDebtPayment, createDebt } from "@/lib/domain/debts/actions";
import { debtStatuses, debtUrl, mxn, paymentMethods } from "@/lib/domain/debts/rules";
import { debtCustomerOptions, debtsPageSize, listDebts, listPayments, paymentsPageSize, readDebt } from "@/lib/domain/debts/store";

export const metadata = { title: "Mis adeudos - VARK AI" };

function pageNumber(value: unknown) {
  return typeof value === "string" && /^[1-9]\d{0,6}$/.test(value) ? Number(value) : 1;
}

const primary = "ui-button ui-button-primary";
const secondary = "ui-button ui-button-secondary";
const countFormat = new Intl.NumberFormat("es-MX");
const filterOptions = [["", "Todos"], ...Object.entries(debtStatusLabels)];

export default async function DebtsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, user } = await requireWorkspaceUser("/app/adeudos");
  const { data: memberships, error: accessError } = await readMemberships(supabase, user.id);
  if (accessError) return <WorkspaceUnavailable />;
  const params = await searchParams;
  const active = resolveActiveMembership(memberships, params.negocio);
  if (!active) {
    if (params.negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const businessId = active.business.id;
  if (params.folio !== undefined && !isCustomerId(params.folio)) notFound();
  if (params.cliente !== undefined && params.cliente !== "" && !isCustomerId(params.cliente)) notFound();
  const customerId = isCustomerId(params.cliente) ? params.cliente : undefined;
  const detailId = isCustomerId(params.folio) ? params.folio : undefined;
  const creating = !detailId && params.vista === "nuevo";
  const search = [...normalizeCustomerText(params.q).replaceAll("\0", "")].slice(0, 120).join("");
  const status = typeof params.estado === "string" && (params.estado === "vigentes" || Object.hasOwn(debtStatuses, params.estado)) ? params.estado : "";
  const filters = { ...(customerId ? { cliente: customerId } : {}), ...(search ? { q: search } : {}), ...(status ? { estado: status } : {}) };
  const page = pageNumber(params.pagina);
  const historyPage = pageNumber(params.movimientos);
  const [list, selected, clients, customer] = await Promise.all([
    !detailId && !creating ? listDebts(supabase, businessId, { search, status, customer: customerId, page }) : null,
    detailId ? readDebt(supabase, businessId, detailId) : null,
    !detailId ? debtCustomerOptions(supabase, businessId) : null,
    customerId ? supabase.from("customers").select("id,name").eq("business_id", businessId).eq("id", customerId).maybeSingle() : null,
  ]);
  if ((selected && !selected.error && !selected.data) || (customer && !customer.error && !customer.data)) notFound();
  if (list?.status === 416 && page > 1) redirect(debtUrl(businessId, filters));
  const debt = selected?.data;
  const history = debt ? await listPayments(supabase, businessId, debt.id, historyPage) : null;
  if (history?.status === 416 && historyPage > 1 && debt) redirect(debtUrl(businessId, { folio: debt.id }));
  const reversal = active.role !== "staff" && isCustomerId(params.revertir)
    ? history?.data?.find(item => item.id === params.revertir && !item.reversal_of) : undefined;
  const error = list?.error || selected?.error || clients?.error || customer?.error || history?.error;
  const listContext = { ...filters, ...(page > 1 ? { pagina: String(page) } : {}) };
  const directory = debtUrl(businessId, listContext);
  const newDebt = debtUrl(businessId, { ...(customerId ? { cliente: customerId } : {}), vista: "nuevo" });
  const filtered = Boolean(search || status || customerId);
  const statusLabel = filterOptions.find(([value]) => value === status)?.[1] ?? "Pendientes y parciales";
  const searchScope = { ...(search ? { q: search } : {}), ...(customerId ? { cliente: customerId } : {}) };
  const activeFilters = [
    ...(search ? [{ label: "concepto", value: search, href: debtUrl(businessId, { ...filters, q: "" }) }] : []),
    ...(status ? [{ label: "estado", value: statusLabel, href: debtUrl(businessId, searchScope) }] : []),
    ...(customer?.data ? [{ label: "cliente", value: customer.data.name, href: debtUrl(businessId, { ...filters, cliente: "" }) }] : []),
  ];
  const detail = detailId ? { ...listContext, folio: detailId } : listContext;

  return (
    <WorkspaceContent>
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title={detailId ? "Detalle del adeudo" : creating ? "Nuevo adeudo" : "Adeudos"}
          description={!detailId && customer?.data ? customer.data.name : list ? "Revisa el saldo y los vencimientos de las cuentas por cobrar." : undefined}
          actions={creating || detailId
            ? <Link href={directory} className={secondary}><span aria-hidden="true">←</span> Volver a adeudos</Link>
            : <Link href={newDebt} className={primary}><span aria-hidden="true" className="text-lg leading-none before:content-['+']" />Nuevo adeudo</Link>}
         />

        {(params.resultado === "creado" || params.resultado === "abono") && <p role="status" className="ui-alert ui-alert-success">{params.resultado === "creado" ? "Adeudo registrado." : "Abono registrado."}</p>}
        {error && <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar los adeudos. Revisa tu conexión y vuelve a cargar la página.</p>}

        {creating && !error && clients && (clients.options.length ? (
          <FinancialForm key={businessId} business={businessId} perform={createDebt.bind(null, businessId)} label="Guardar adeudo" cancel={directory}>
            <legend className="mb-3 text-lg font-semibold tracking-tight">Datos del adeudo</legend>
            <label className="block text-sm font-semibold">Cliente
              <select name="client" required defaultValue={customerId ?? ""} className={financeInput}>
                <option value="" disabled>Selecciona un cliente</option>
                {clients.options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">Concepto<input name="concept" required maxLength={120} className={financeInput} /></label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Importe (MXN)<input name="amount" required inputMode="decimal" placeholder="0.00" className={financeInput} /></label>
              <label className="block text-sm font-semibold">Vencimiento<input name="due_date" type="date" required className={financeInput} /></label>
            </div>
            <details className="vark-disclosure rounded-control border border-line px-3">
              <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold text-action">Agregar descripción (opcional)</summary>
              <label className="block pb-3 text-sm font-semibold">Descripción<textarea name="description" maxLength={500} rows={3} className={financeInput} /></label>
            </details>
          </FinancialForm>
        ) : <SectionCard className="p-4 sm:p-6"><EmptyState title="Registra un cliente antes de dar de alta un adeudo." action={<Link href={customerUrl(businessId, { vista: "nuevo" })} className={primary}>Nuevo cliente</Link>} /></SectionCard>)}

        {debt && (
          <>
            <SectionCard className="space-y-5 p-4 sm:p-6">
              <RecordHeading title={debt.concept} status={<DebtStatus status={debt.status} />}
                subtitle={<Link href={customerUrl(businessId, { vista: "detalle", cliente: debt.client_id })} className={financeLink + " [overflow-wrap:anywhere]"}>{debt.client_name}</Link>}
                actions={<div className="flex flex-wrap gap-2">
                  {debt.status !== "pagado" && params.vista !== "abono" && <Link href={debtUrl(businessId, { ...detail, vista: "abono" })} className={primary}>Registrar abono</Link>}
                  {debt.status !== "pagado" && <Link href={checkoutUrl(businessId, { cliente: debt.client_id, adeudo: debt.id })} className={secondary}>Cobro rápido</Link>}
                  <Link href={agreementUrl(businessId, { adeudo: debt.id })} className={secondary}>Ver acuerdos</Link>
                </div>}
              />
              <div className="vark-record-summary">
                <dl className="grid grid-cols-2 items-start gap-3 sm:grid-cols-[minmax(0,1.35fr)_repeat(3,minmax(0,1fr))]">
                  <div className="min-w-0"><dt className="text-sm font-medium text-muted">Saldo pendiente</dt><dd className="mt-1 text-xl font-semibold tracking-tight text-action tabular-nums [overflow-wrap:anywhere] sm:text-2xl">{mxn(debt.pending_amount)}</dd></div>
                  <div className="min-w-0"><dt className="text-sm text-muted">Vencimiento</dt><dd className={"mt-1 font-semibold " + (debt.status === "vencido" ? "text-danger-text" : "")}><time dateTime={debt.due_date}>{financialDate(debt.due_date)}</time></dd></div>
                  <div className="min-w-0"><dt className="text-sm text-muted">Importe original</dt><dd className="mt-1 font-medium tabular-nums [overflow-wrap:anywhere]">{mxn(debt.original_amount)}</dd></div>
                  <div className="min-w-0"><dt className="text-sm text-muted">Total abonado</dt><dd className="mt-1 font-medium tabular-nums [overflow-wrap:anywhere]">{mxn(debt.total_paid)}</dd></div>
                </dl>
              </div>
              <div className="space-y-2 text-sm text-muted">
                {debt.description && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{debt.description}</p>}
                <p>Registrado el <time dateTime={debt.created_at}>{financialDate(debt.created_at)}</time></p>
              </div>
            </SectionCard>
            {debt.status !== "pagado" && params.vista === "abono" && (
              <FinancialForm key={debt.id} business={businessId} payment={{ debt: debt.id, request: crypto.randomUUID() }}
                perform={addDebtPayment.bind(null, businessId, debt.id)} label="Confirmar abono" cancel={debtUrl(businessId, detail)}>
                <legend className="mb-3 text-lg font-bold tracking-tight sm:text-xl">Registrar abono</legend>
                <p id="payment-limit" className="text-sm text-muted">Puedes abonar hasta <strong className="font-semibold text-ink tabular-nums">{mxn(debt.pending_amount)}</strong>.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">Importe (MXN)<input name="amount" required inputMode="decimal" aria-describedby="payment-limit" placeholder="0.00" className={financeInput} /></label>
                  <label className="block text-sm font-semibold">Método de pago<select name="method" required className={financeInput}>{Object.entries(paymentMethods).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
                </div>
                <details className="vark-disclosure rounded-control border border-line px-3">
                  <summary className="min-h-12 cursor-pointer py-3 text-sm font-semibold text-action">Agregar referencia o notas (opcional)</summary>
                  <div className="space-y-3 pb-3">
                    <label className="block text-sm font-semibold">Referencia<input name="reference" maxLength={160} className={financeInput} /></label>
                    <label className="block text-sm font-semibold">Notas<textarea name="notes" maxLength={500} rows={3} className={financeInput} /></label>
                  </div>
                </details>
              </FinancialForm>
            )}
            {reversal && <ReversalForm key={reversal.id} business={businessId} name={active.business.name}
              debt={debt.id} payment={reversal.id} amount={reversal.amount} available={reversal.reversible}
              cancel={debtUrl(businessId, { ...detail, movimientos: String(historyPage) })} />}
            {history && !history.error && (
              <SectionCard className="p-4 sm:p-6">
                <h2 className="text-lg font-bold tracking-tight">Historial de abonos</h2>
                {history.data.length ? <ul aria-label="Abonos registrados" className="mt-3 divide-y divide-line border-t border-line">
                  {history.data.map((item) => (
                    <li key={item.id} className="min-w-0 space-y-2 py-3 [overflow-wrap:anywhere]">
                      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                        <p className={"min-w-0 text-lg font-semibold tabular-nums " + (item.reversal_of || item.reversed ? "text-muted" : "text-success-text")}>{mxn(item.amount)}</p>
                        <StatusBadge>{item.reversal_of ? "Reversión" : item.reversed ? "Abono revertido" : paymentMethods[item.payment_method]}</StatusBadge>
                      </div>
                      <p className="text-sm text-muted"><time dateTime={item.paid_at}>{financialDate(item.paid_at)}</time></p>
                      <details className="vark-disclosure">
                        <summary className="min-h-11 w-fit cursor-pointer py-3 text-sm font-semibold text-action">{item.reversal_of ? "Detalles de la reversión" : "Detalles del abono"}</summary>
                        <div className="space-y-2 rounded-control bg-canvas px-3 py-2">
                          <p className="text-sm text-muted">Registró {item.created_by === user.id ? (user.email ?? "Tu cuenta") : item.created_by}</p>
                          {item.reference && <p className="text-sm"><span className="font-medium">Referencia</span> {item.reference}</p>}
                          {item.reversal_of && <p className="text-sm">Abono original {item.reversal_of}</p>}
                          {item.notes && <p className="whitespace-pre-wrap text-sm">{item.reversal_of && <strong>Motivo </strong>}{item.notes}</p>}
                        </div>
                      </details>
                      {active.role !== "staff" && item.reversible && item.id !== reversal?.id && <Link className="ui-button ui-button-ghost"
                        href={debtUrl(businessId, { ...detail, movimientos: String(historyPage), revertir: item.id }) + "#revertir-abono"}>
                        Revertir abono<span className="sr-only"> de {mxn(item.amount)}</span>
                      </Link>}
                    </li>
                  ))}
                </ul> : <div className="mt-3"><EmptyState title="Aún no hay abonos" description="Los abonos registrados para este adeudo aparecerán aquí." /></div>}
                {(historyPage > 1 || (history.count ?? 0) > historyPage * paymentsPageSize) && (
                  <nav aria-label="Páginas de abonos" className="flex flex-wrap justify-end gap-2 border-t border-line pt-2">
                    {historyPage > 1 && <Link className="ui-button ui-button-ghost" href={debtUrl(businessId, { ...detail, movimientos: String(historyPage - 1) })}>Anterior</Link>}
                    {(history.count ?? 0) > historyPage * paymentsPageSize && <Link className="ui-button ui-button-ghost" href={debtUrl(businessId, { ...detail, movimientos: String(historyPage + 1) })}>Siguiente</Link>}
                  </nav>
                )}
              </SectionCard>
            )}
          </>
        )}

        {list && (
          <section className="ui-surface min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
              <h2 className="text-lg font-semibold tracking-tight">Cuentas por cobrar</h2>
              {list.count !== null && !list.error && (
                <p className="text-sm text-muted"><span className="font-semibold text-ink tabular-nums">{countFormat.format(list.count)}</span> {list.count === 1 ? "adeudo" : "adeudos"}</p>
              )}
            </div>
            {clients && !clients.error && !customer?.error && (
              <div className="space-y-2 border-b border-line px-4 pb-3 sm:px-6">
                <nav aria-label="Estado del adeudo" className="ui-workspace-tabs">
                  {[["", "Todos"], ["vigentes", "Vigentes"], ["vencido", "Vencidos"], ["pagado", "Liquidados"]].map(([value, label]) =>
                    <WorkspaceTab key={value} aria-current={status === value ? "page" : undefined} href={debtUrl(businessId, { ...searchScope, estado: value })}>{label}</WorkspaceTab>
                  )}
                </nav>
                <details className="vark-disclosure" open={Boolean(search || customerId || (status && !["vigentes", "vencido", "pagado"].includes(status)))}>
                  <summary className="vark-filter-summary">Buscar y filtrar</summary>
                  <form method="get" action="/app/adeudos" role="search" className="grid grid-cols-2 items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_minmax(0,0.8fr)_auto]">
                  <input type="hidden" name="negocio" value={businessId} />
                  <label className="col-span-2 block min-w-0 text-sm font-semibold md:col-auto">Buscar por concepto<input type="search" name="q" defaultValue={search} key={search} placeholder="Ej. Pedido de mercancía…" className={financeInput} /></label>
                  <label className="block min-w-0 text-sm font-semibold">Estado<select name="estado" defaultValue={status} key={status} className={financeInput}><option value="">Todos</option><option value="vigentes">Pendientes y parciales</option>{Object.entries(debtStatusLabels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
                  <label className="block min-w-0 text-sm font-semibold">Cliente<select name="cliente" defaultValue={customerId ?? ""} key={customerId ?? "todos"} className={financeInput}><option value="">Todos</option>{clients.options.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                  <button className={secondary + " col-span-2 md:col-auto"} type="submit">Aplicar filtros</button>
                  </form>
                </details>
                <ActiveFilters items={activeFilters} clear={activeFilters.length > 1 ? debtUrl(businessId) : undefined} />
              </div>
            )}
            {!list.error && (list.data.length
              ? <DebtList rows={list.data} businessId={businessId} context={listContext} />
              : <div className="p-4 sm:p-6">
                  <EmptyState
                    title={filtered ? "No encontramos adeudos con estos filtros." : "Aún no hay adeudos."}
                    description={filtered ? "Cambia los filtros para ampliar la búsqueda." : "Registra un adeudo para dar seguimiento a su saldo."}
                    action={filtered
                      ? <Link className={secondary} href={debtUrl(businessId)}>Limpiar filtros</Link>
                      : <Link className={primary} href={newDebt}>Registrar primer adeudo</Link>}
                  />
                </div>)}
            {!list.error && (page > 1 || (list.count ?? 0) > page * debtsPageSize) && (
              <nav className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-2 sm:px-6" aria-label="Páginas de adeudos">
                {page > 1 && <Link className="ui-button ui-button-ghost" href={debtUrl(businessId, { ...filters, pagina: String(page - 1) })}>Anterior</Link>}
                <span className="px-2 text-sm text-muted">Página {page}</span>
                {(list.count ?? 0) > page * debtsPageSize && <Link className="ui-button ui-button-ghost" href={debtUrl(businessId, { ...filters, pagina: String(page + 1) })}>Siguiente</Link>}
              </nav>
            )}
          </section>
        )}
      </div>
    </WorkspaceContent>
  );
}
