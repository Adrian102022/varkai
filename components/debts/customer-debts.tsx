import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { RecordHeading } from "@/components/ui/record-heading";
import { SectionCard } from "@/components/ui/section-card";
import { agreementUrl } from "@/lib/domain/agreements/rules";
import type { Customer } from "@/lib/domain/customers/rules";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";
import { debtOverview, listDebts } from "@/lib/domain/debts/store";
import { DebtList, financeLink, financialDate } from "./debt-display";

const groups = [
  { status: "vencido", title: "Vencidos" },
  { status: "vigentes", title: "Por vencer" },
  { status: "pagado", title: "Liquidados" },
];

export async function CustomerDebts({ supabase, businessId, customer, edit, remove }: {
  supabase: Parameters<typeof debtOverview>[0];
  businessId: string;
  customer: Customer;
  edit: string;
  remove?: string;
}) {
  const [overview, ...results] = await Promise.all([
    debtOverview(supabase, businessId, customer.id),
    ...groups.map(({ status }) => listDebts(supabase, businessId, { customer: customer.id, status, size: 3 })),
  ]);
  const scope = { cliente: customer.id };
  const newDebt = debtUrl(businessId, { ...scope, vista: "nuevo" });
  const visibleGroups = groups.map((group, index) => ({ ...group, result: results[index] }))
    .filter(({ result }) => result.error || result.data?.length);

  return (
    <>
      <SectionCard className="space-y-4 p-4 sm:p-6">
        <RecordHeading title={customer.name}
          subtitle={customer.contact ?? "Sin contacto registrado"}
          actions={<>
            <Link href={newDebt} className="ui-button ui-button-primary">Nuevo adeudo</Link>
            <Link href={edit} className="ui-button ui-button-secondary">Editar ficha</Link>
            <Link href={agreementUrl(businessId, { cliente: customer.id })} className="ui-button ui-button-secondary">Acuerdos del cliente</Link>
          </>}
        />
        <div className="flex flex-col gap-4 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <dl className="min-w-0 rounded-control bg-mist px-4 py-3 sm:min-w-52">
            <dt className="text-sm font-medium text-muted">Saldo pendiente</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight text-action tabular-nums [overflow-wrap:anywhere]">{overview.data ? mxn(overview.data.total_pending) : "—"}</dd>
          </dl>
          <div className="space-y-1 text-sm text-muted">
            <p>Alta <time dateTime={customer.created_at}>{financialDate(customer.created_at)}</time></p>
            <p>Última edición <time dateTime={customer.updated_at}>{financialDate(customer.updated_at)}</time></p>
          </div>
        </div>
        {overview.error && <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar el saldo del cliente.</p>}
      </SectionCard>

      <SectionCard>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-6">
          <h2 className="text-lg font-semibold tracking-tight">Historial de adeudos</h2>
          {visibleGroups.length > 0 && <Link href={debtUrl(businessId, scope)} className="ui-button ui-button-ghost">Ver todos <span aria-hidden="true">→</span></Link>}
        </header>
        {visibleGroups.length > 0 ? (
          <div className="divide-y divide-line">
            {visibleGroups.map(({ status, title, result }) => (
              <section key={status}>
                <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 bg-canvas/70 px-4 sm:px-6">
                  <h3 className={"text-sm font-semibold " + (status === "vencido" ? "text-danger-text" : "")}>{title}</h3>
                  {result.count !== null && !result.error && <span className="text-sm text-muted">{result.count}</span>}
                </div>
                {result.error ? (
                  <div className="p-4 sm:px-6">
                    <p role="alert" className="text-sm text-error-text">No pudimos cargar estos adeudos.</p>
                    <Link className={financeLink} href={debtUrl(businessId, { ...scope, estado: status })}>Abrir lista</Link>
                  </div>
                ) : (
                  <>
                    <DebtList rows={result.data} businessId={businessId} context={{ ...scope, estado: status }} />
                    {(result.count ?? 0) > result.data.length && <div className="px-4 sm:px-6">
                      <Link className={financeLink} href={debtUrl(businessId, { ...scope, estado: status })}>Ver más <span className="sr-only">{title.toLocaleLowerCase("es-MX")}</span></Link>
                    </div>}
                  </>
                )}
              </section>
            ))}
          </div>
        ) : <div className="p-4 sm:p-6"><EmptyState title="Este cliente aún no tiene adeudos" description="Puedes registrar el primero desde su ficha." /></div>}
      </SectionCard>
      {remove && <Link href={remove} className="ui-button ui-button-ghost w-fit text-error-text">Eliminar ficha</Link>}
    </>
  );
}
