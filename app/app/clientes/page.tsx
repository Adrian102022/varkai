import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BusinessSelector } from "@/components/business-selector";
import { CustomerDeletion, CustomerEditor } from "@/components/customers/customer-forms";
import { CustomerDebts } from "@/components/debts/customer-debts";
import { ActiveFilters } from "@/components/ui/active-filters";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceShell } from "@/components/workspace-shell";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { canDeleteCustomer, customerUrl, isCustomerId, normalizeCustomerText } from "@/lib/domain/customers/rules";
import { customersPerPage, listCustomers, readCustomer } from "@/lib/domain/customers/store";

export const metadata = { title: "Mis clientes - VARK AI" };

const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });
const countFormat = new Intl.NumberFormat("es-MX");
const messages = {
  creado: "El cliente se registró correctamente.",
  editado: "Se guardaron los cambios del cliente.",
  eliminado: "El cliente se eliminó del directorio.",
};
const rowTemplate = "@xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(6rem,0.65fr)_6rem]";

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join("").toLocaleUpperCase("es-MX");
}

export default async function CustomersPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/clientes");
  const { data: memberships, error: membershipError } = await readMemberships(supabase, user.id);
  if (membershipError) return <WorkspaceUnavailable />;

  const params = await searchParams;
  const active = resolveActiveMembership(memberships, params.negocio);
  if (!active) {
    if (params.negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }

  const businessId = active.business.id;
  const canDelete = canDeleteCustomer(active.role);
  const search = [...normalizeCustomerText(params.q)].slice(0, 200).join("");
  const requestedPage = typeof params.pagina === "string" && /^\d+$/.test(params.pagina) ? Number(params.pagina) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage < 90_000_000 ? requestedPage : 1;
  const filters: Record<string, string> = search ? { q: search } : {};
  const current = { ...filters, ...(page > 1 ? { pagina: String(page) } : {}) };
  const back = customerUrl(businessId, current);
  const view = params.vista;

  if (view === "eliminar" && !canDelete) notFound();
  const needsCustomer = view === "detalle" || view === "editar" || view === "eliminar";
  const selectedId = params.cliente;
  if (needsCustomer && !isCustomerId(selectedId)) notFound();

  const [list, detail] = await Promise.all([
    listCustomers(supabase, businessId, search, page),
    needsCustomer && isCustomerId(selectedId) ? readCustomer(supabase, businessId, selectedId) : null,
  ]);
  if (detail && !detail.error && !detail.data) notFound();
  if (page > 1 && list.status === 416) redirect(customerUrl(businessId, filters));

  const customer = detail?.data;
  const standaloneView = view === "nuevo" || needsCustomer;
  const customerDetail = customer ? customerUrl(businessId, { ...current, vista: "detalle", cliente: customer.id }) : back;
  const success = params.resultado === "creado" || params.resultado === "editado" || params.resultado === "eliminado"
    ? messages[params.resultado]
    : null;
  const nextPage = (list.count ?? 0) > page * customersPerPage;
  const newCustomer = customerUrl(businessId, { ...current, vista: "nuevo" });

  return (
    <WorkspaceShell activePage="clientes" businessId={businessId} businessName={active.business.name}>
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title={view === "nuevo" ? "Nuevo cliente" : needsCustomer ? "Ficha del cliente" : "Clientes"}
          description={!standaloneView ? "Busca un contacto y abre su ficha para consultar saldos y movimientos." : undefined}
          actions={standaloneView
            ? <Link href={back} className="ui-button ui-button-secondary"><span aria-hidden="true">←</span> Volver al directorio</Link>
            : <Link href={newCustomer} className="ui-button ui-button-primary"><WorkspaceGlyph name="nuevo" size={16} /> Nuevo cliente</Link>}
        >
          {memberships.length > 1 && <BusinessSelector memberships={memberships} activeId={businessId} pathname="/app/clientes" />}
        </PageHeader>

        {success && <p role="status" className="ui-alert ui-alert-success">{success}</p>}
        {((!standaloneView && list.error) || detail?.error) && (
          <section role="alert" className="ui-alert ui-alert-error">
            <h2 className="font-semibold">No pudimos cargar los clientes</h2>
            <p className="mt-1 text-sm">Revisa tu conexión y vuelve a cargar esta página.</p>
          </section>
        )}

        {view === "nuevo" && <CustomerEditor key={businessId} businessId={businessId} cancel={back} />}
        {view === "editar" && customer && <CustomerEditor key={customer.id} businessId={businessId} customer={customer} cancel={customerDetail} />}
        {view === "eliminar" && customer && <CustomerDeletion key={customer.id} businessId={businessId} customer={customer} cancel={customerDetail} />}
        {view === "detalle" && customer && (
          <CustomerDebts
            supabase={supabase}
            businessId={businessId}
            customer={customer}
            edit={customerUrl(businessId, { ...current, vista: "editar", cliente: customer.id })}
            remove={canDelete ? customerUrl(businessId, { ...current, vista: "eliminar", cliente: customer.id }) : undefined}
          />
        )}

        {!standaloneView && (
        <section className="ui-surface @container min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
            <h2 className="text-lg font-bold tracking-tight">Directorio</h2>
            {list.count !== null && !list.error && (
              <p className="text-sm text-muted">
                <span className="font-semibold text-ink tabular-nums">{countFormat.format(list.count)}</span> {search ? (list.count === 1 ? "resultado" : "resultados") : (list.count === 1 ? "cliente" : "clientes")}
              </p>
            )}
          </div>
          <form method="get" action="/app/clientes" role="search" className="space-y-3 border-b border-line bg-subtle p-4 sm:px-6">
            <input type="hidden" name="negocio" value={businessId} />
            <label htmlFor="customer-search" className="block text-sm font-semibold">Buscar por nombre o contacto</label>
            <div className="flex max-w-2xl items-stretch gap-2">
              <div className="relative min-w-0 flex-1">
                <svg aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
                  <circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" />
                </svg>
                <input type="search" id="customer-search" name="q" key={search} defaultValue={search} placeholder="Nombre, teléfono o correo…" className="ui-input pl-9" />
              </div>
              <button type="submit" className="ui-button ui-button-secondary shrink-0">Buscar</button>
            </div>
            {search && <ActiveFilters items={[{ label: "búsqueda", value: search, href: customerUrl(businessId) }]} />}
          </form>

          {!list.error && (list.data.length ? (
            <>
              <div aria-hidden="true" className={"hidden gap-3 border-b border-line bg-canvas/70 px-4 py-3 text-xs font-semibold text-muted sm:px-6 @xl:grid " + rowTemplate}>
                <span>Cliente</span><span>Contacto</span><span>Fecha de registro</span><span className="text-right">Acciones</span>
              </div>
              <ul aria-label="Clientes del negocio" className="divide-y divide-line">
                {list.data.map((item) => (
                  <li key={item.id} className={"grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2.5 hover:bg-subtle/50 sm:px-6 " + rowTemplate}>
                    <Link href={customerUrl(businessId, { ...current, vista: "detalle", cliente: item.id })} className="flex min-h-12 min-w-0 items-center gap-3 rounded-control text-sm font-semibold text-action [overflow-wrap:anywhere] hover:underline">
                      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-mist text-xs text-action">{initials(item.name)}</span>
                      <span className="min-w-0"><span className="sr-only">Ver ficha de </span>{item.name} <span aria-hidden="true">→</span></span>
                    </Link>
                    <p className="col-start-1 row-start-2 min-w-0 pl-12 text-sm text-muted [overflow-wrap:anywhere] @xl:col-auto @xl:row-auto @xl:pl-0">{item.contact ? <><span className="sr-only">Contacto </span>{item.contact}</> : "Sin contacto"}</p>
                    <p className="col-start-1 pl-12 text-xs text-muted @xl:col-auto @xl:pl-0 @xl:text-sm"><span className="@xl:sr-only">Alta </span><time dateTime={item.created_at}>{date.format(new Date(item.created_at))}</time></p>
                    <Link aria-label={"Editar a " + item.name} href={customerUrl(businessId, { ...current, vista: "editar", cliente: item.id })} className="ui-button ui-button-ghost col-start-2 row-span-3 row-start-1 justify-self-end @xl:col-auto @xl:row-auto">Editar</Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="p-4 sm:p-6">
              <EmptyState
                title={search ? "Sin resultados" : "Aún no hay clientes"}
                description={search ? "Prueba con otro nombre o medio de contacto." : "Agrega un cliente para guardar su contacto y asociar sus adeudos."}
                action={search
                  ? <Link href={customerUrl(businessId)} className="ui-button ui-button-secondary">Ver todos los clientes</Link>
                  : <Link href={newCustomer} className="ui-button ui-button-primary">Registrar primer cliente</Link>}
              />
            </div>
          ))}

          {!list.error && (page > 1 || nextPage) && (
            <nav aria-label="Páginas de clientes" className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-2 sm:px-6">
              {page > 1 && <Link href={customerUrl(businessId, { ...filters, pagina: String(page - 1) })} className="ui-button ui-button-ghost">Anterior</Link>}
              <span className="px-2 text-sm text-muted">Página {page}</span>
              {nextPage && <Link href={customerUrl(businessId, { ...filters, pagina: String(page + 1) })} className="ui-button ui-button-ghost">Siguiente</Link>}
            </nav>
          )}
        </section>
        )}
      </div>
    </WorkspaceShell>
  );
}
