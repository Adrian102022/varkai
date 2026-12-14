import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CustomerDeletion, CustomerEditor } from "@/components/customers/customer-forms";
import { CustomerProfileView } from "@/components/customers/customer-profile";
import { ActiveFilters } from "@/components/ui/active-filters";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { WorkspaceContent } from "@/components/workspace-content";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { canDeleteCustomer, customerUrl, isCustomerId, normalizeCustomerText } from "@/lib/domain/customers/rules";
import { readCustomer } from "@/lib/domain/customers/store";
import { customerSegments, directoryFilters, directorySorts, parseDirectoryFilter, parseDirectorySort } from "@/lib/domain/customers/profile-rules";
import { directoryPageSize, listCustomerDirectory } from "@/lib/domain/customers/profile-store";
import { mxn } from "@/lib/domain/debts/rules";

export const metadata = { title: "Mis clientes - VARK AI" };

const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });
const countFormat = new Intl.NumberFormat("es-MX");
const messages = {
  creado: "El cliente se registró correctamente.",
  editado: "Se guardaron los cambios del cliente.",
  eliminado: "El cliente se eliminó del directorio.",
};
const rowTemplate = "@3xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)_minmax(7rem,0.8fr)_minmax(7rem,0.7fr)_5.5rem]";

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
  const status = parseDirectoryFilter(params.estado);
  const sort = parseDirectorySort(params.orden);
  const requestedPage = typeof params.pagina === "string" && /^\d+$/.test(params.pagina) ? Number(params.pagina) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage < 90_000_000 ? requestedPage : 1;
  // El contexto del directorio viaja con la ficha para regresar con la misma búsqueda, filtro y orden.
  const filters: Record<string, string> = {
    ...(search ? { q: search } : {}), ...(status ? { estado: status } : {}), ...(sort !== "nombre" ? { orden: sort } : {}),
  };
  const current = { ...filters, ...(page > 1 ? { pagina: String(page) } : {}) };
  const back = customerUrl(businessId, current);
  const view = params.vista;

  if (view === "eliminar" && !canDelete) notFound();
  const needsCustomer = view === "detalle" || view === "editar" || view === "eliminar";
  const selectedId = params.cliente;
  if (needsCustomer && !isCustomerId(selectedId)) notFound();
  const standaloneView = view === "nuevo" || needsCustomer;

  const [list, detail] = await Promise.all([
    !standaloneView ? listCustomerDirectory(supabase, businessId, { search, status, sort, page }) : null,
    needsCustomer && isCustomerId(selectedId) ? readCustomer(supabase, businessId, selectedId) : null,
  ]);
  if (detail && !detail.error && !detail.data) notFound();
  if (page > 1 && list && !list.error && list.data.length === 0) redirect(customerUrl(businessId, filters));

  const customer = detail?.data;
  const customerDetail = customer ? customerUrl(businessId, { ...current, vista: "detalle", cliente: customer.id }) : back;
  const success = params.resultado === "creado" || params.resultado === "editado" || params.resultado === "eliminado"
    ? messages[params.resultado]
    : null;
  const nextPage = (list?.count ?? 0) > page * directoryPageSize;
  const newCustomer = customerUrl(businessId, { ...current, vista: "nuevo" });
  const filtered = Boolean(search || status);
  const activeFilters = [
    ...(search ? [{ label: "búsqueda", value: search, href: customerUrl(businessId, { ...filters, q: "" }) }] : []),
    ...(status ? [{ label: "estado", value: directoryFilters[status], href: customerUrl(businessId, { ...filters, estado: "" }) }] : []),
  ];

  return (
    <WorkspaceContent>
      <div className="space-y-5 sm:space-y-6">
        <PageHeader
          title={view === "nuevo" ? "Nuevo cliente" : needsCustomer ? "Ficha del cliente" : "Clientes"}
          description={!standaloneView ? "Saldo, estado y actividad de cada cliente del negocio." : undefined}
          actions={standaloneView
            ? <Link href={back} className="ui-button ui-button-secondary"><span aria-hidden="true">←</span> Volver al directorio</Link>
            : <Link href={newCustomer} className="ui-button ui-button-primary"><span aria-hidden="true">+</span> Nuevo cliente</Link>}
         />

        {success && <p role="status" className="ui-alert ui-alert-success">{success}</p>}
        {((list && list.error) || detail?.error) && (
          <section role="alert" className="ui-alert ui-alert-error">
            <h2 className="font-semibold">No pudimos cargar los clientes</h2>
            <p className="mt-1 text-sm">Revisa tu conexión y vuelve a cargar esta página.</p>
          </section>
        )}

        {view === "nuevo" && <CustomerEditor key={businessId} businessId={businessId} cancel={back} />}
        {view === "editar" && customer && <CustomerEditor key={customer.id} businessId={businessId} customer={customer} cancel={customerDetail} />}
        {view === "eliminar" && customer && <CustomerDeletion key={customer.id} businessId={businessId} customer={customer} cancel={customerDetail} />}
        {view === "detalle" && customer && (
          <CustomerProfileView
            supabase={supabase}
            businessId={businessId}
            userId={user.id}
            role={active.role}
            customer={customer}
            params={params}
            context={current}
            edit={customerUrl(businessId, { ...current, vista: "editar", cliente: customer.id })}
            remove={canDelete ? customerUrl(businessId, { ...current, vista: "eliminar", cliente: customer.id }) : undefined}
          />
        )}

        {list && (
        <section className="ui-surface @container min-w-0" aria-label="Directorio">
          <form method="get" action="/app/clientes" role="search" aria-label="Buscar clientes" className="space-y-3 border-b border-line px-4 py-4 sm:px-6">
            <input type="hidden" name="negocio" value={businessId} />
            <div className="grid gap-3 @2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto] @2xl:items-end">
              <div className="min-w-0">
                <label htmlFor="customer-search" className="block text-sm font-semibold">Buscar</label>
                <div className="relative mt-1">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"><WorkspaceGlyph name="buscar" /></span>
                  <input type="search" id="customer-search" name="q" key={search} defaultValue={search} maxLength={200}
                    placeholder="Nombre, teléfono o correo…" aria-describedby="customer-search-help" className="ui-input pl-10" />
                </div>
              </div>
              <label className="block min-w-0 text-sm font-semibold">Estado
                <select name="estado" defaultValue={status ?? ""} key={status ?? "todos"} className="ui-input mt-1 block w-full min-w-0">
                  <option value="">Todos</option>
                  {Object.entries(directoryFilters).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className="block min-w-0 text-sm font-semibold">Ordenar por
                <select name="orden" defaultValue={sort} key={sort} className="ui-input mt-1 block w-full min-w-0">
                  {Object.entries(directorySorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button type="submit" className="ui-button ui-button-secondary">Aplicar</button>
            </div>
            <p id="customer-search-help" className="text-xs text-muted">No distingue acentos ni mayúsculas. Puedes buscar un teléfono con o sin espacios.</p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ActiveFilters items={activeFilters} clear={activeFilters.length > 1 ? customerUrl(businessId) : undefined} />
              {list.count !== null && !list.error && (
                <p className="whitespace-nowrap text-sm text-muted" role="status">
                  <strong className="font-semibold text-ink tabular-nums">{countFormat.format(list.count)}</strong> {filtered ? (list.count === 1 ? "resultado" : "resultados") : (list.count === 1 ? "cliente" : "clientes")}
                </p>
              )}
            </div>
          </form>

          {!list.error && (list.data.length ? (
            <>
              <div aria-hidden="true" className={"hidden gap-3 border-b border-line bg-canvas/70 px-4 py-3 text-xs font-semibold text-muted sm:px-6 @3xl:grid " + rowTemplate}>
                <span>Cliente</span><span>Estado</span><span className="text-right">Saldo pendiente</span><span>Última actividad</span><span className="text-right">Acciones</span>
              </div>
              <ul aria-label="Clientes del negocio" className="vark-record-list divide-y divide-line">
                {list.data.map((item) => {
                  const segment = customerSegments[item.segment];
                  return (
                    <li key={item.id} className={"grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-subtle/50 sm:px-6 " + rowTemplate}>
                      <div className="min-w-0">
                        <Link href={customerUrl(businessId, { ...current, vista: "detalle", cliente: item.id })} className="flex min-h-12 min-w-0 items-center gap-3 rounded-control text-sm font-semibold text-action [overflow-wrap:anywhere] hover:underline">
                          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-mist text-xs text-action">{initials(item.name)}</span>
                          <span className="min-w-0"><span className="sr-only">Ver ficha de </span>{item.name}</span>
                        </Link>
                        <p className="pl-12 text-xs text-muted [overflow-wrap:anywhere]">{item.contact ? <><span className="sr-only">Contacto </span>{item.contact}</> : "Sin contacto"}</p>
                      </div>
                      <div className="col-start-1 pl-12 @3xl:col-auto @3xl:pl-0"><StatusBadge tone={segment.tone}>{segment.label}</StatusBadge></div>
                      <p className="col-start-2 row-start-1 text-right text-sm font-semibold tabular-nums @3xl:col-auto @3xl:row-auto">
                        <span className="sr-only">Saldo pendiente </span>{mxn(item.pending_amount)}
                        {item.overdue_count > 0 && <span className="block text-xs font-normal text-error-text">{item.overdue_count} {item.overdue_count === 1 ? "vencido" : "vencidos"}</span>}
                      </p>
                      <p className="col-start-1 pl-12 text-xs text-muted @3xl:col-auto @3xl:pl-0 @3xl:text-sm"><span className="@3xl:sr-only">Última actividad </span><time dateTime={item.last_activity}>{date.format(new Date(item.last_activity))}</time></p>
                      <Link aria-label={"Editar a " + item.name} href={customerUrl(businessId, { ...current, vista: "editar", cliente: item.id })} className="ui-button ui-button-ghost col-start-2 row-span-2 row-start-2 justify-self-end @3xl:col-auto @3xl:row-auto">Editar</Link>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="p-4 sm:p-6">
              <EmptyState
                title={filtered ? "Sin resultados" : "Aún no hay clientes"}
                description={filtered ? "Prueba con otro nombre, contacto o estado." : "Agrega un cliente para guardar su contacto y asociar sus adeudos."}
                action={filtered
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
    </WorkspaceContent>
  );
}
