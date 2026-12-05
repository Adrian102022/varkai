import Link from "next/link";
import { DebtStatus, financialDate } from "@/components/debts/debt-display";
import { EmptyState } from "@/components/ui/empty-state";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { SectionCard } from "@/components/ui/section-card";
import type { DashboardActivity } from "@/lib/domain/debts/dashboard";
import { debtUrl, mxn, paymentMethods, type Debt } from "@/lib/domain/debts/rules";

export function DueDebts({ businessId, overdue, upcoming }: {
  businessId: string;
  overdue: Debt[] | null;
  upcoming: Debt[] | null;
}) {
  const groups = [
    { title: "Vencidos", filter: "vencido", rows: overdue, empty: "Estás al día con los vencimientos." },
    { title: "Próximos vencimientos", filter: "vigentes", rows: upcoming, empty: "Sin adeudos por vencer." },
  ];
  return (
    <SectionCard>
      <section id="por-cobrar" tabIndex={-1} className="scroll-mt-4 rounded-panel">
        <header className="border-b border-line px-4 py-4 sm:px-5">
          <h2 className="text-lg font-semibold tracking-tight">Por cobrar</h2>
        </header>
        {overdue?.length === 0 && upcoming?.length === 0 ? (
          <div className="p-4 sm:p-5"><EmptyState title="Al día con la cobranza" description="Aquí verás los adeudos cuando tengan saldo pendiente." /></div>
        ) : (
          <div className="divide-y divide-line">
            {groups.map(({ title, filter, rows, empty }) => (
              <section key={filter} className="min-w-0">
                <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-2 bg-canvas/65 px-4 sm:px-5">
                  <h3 className={"text-sm font-semibold " + (filter === "vencido" ? "text-error-text" : "text-ink")}>{title}</h3>
                  {!!rows?.length && (
                    <Link href={debtUrl(businessId, { estado: filter })} className="ui-button ui-button-ghost">
                      Ver todos <span className="sr-only">{filter === "vencido" ? "los adeudos vencidos" : "los adeudos por vencer"}</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  )}
                </div>
                {rows === null ? <p role="alert" className="m-4 ui-alert ui-alert-error">No pudimos cargar estos adeudos.</p>
                  : rows.length === 0 ? <p className="px-4 py-3 text-sm text-muted sm:px-5">{empty}</p>
                  : <ul className="divide-y divide-line">
                    {rows.map((debt) => (
                      <li key={debt.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-start gap-x-2 px-4 py-3 sm:gap-x-4 sm:px-5">
                        <div className="min-w-0">
                          <Link href={debtUrl(businessId, { folio: debt.id })} className="inline-flex min-h-11 items-center text-sm font-semibold text-action [overflow-wrap:anywhere] hover:underline">{debt.concept}</Link>
                          <p className="text-xs text-muted [overflow-wrap:anywhere]">{debt.client_name} · <time dateTime={debt.due_date}>{financialDate(debt.due_date)}</time></p>
                          <div className="mt-1.5"><DebtStatus status={debt.status} /></div>
                        </div>
                        <div className="flex min-w-0 flex-col items-end pt-2 text-right">
                          <p className="text-sm font-semibold tabular-nums [overflow-wrap:anywhere]">{mxn(debt.pending_amount)}</p>
                          <Link href={debtUrl(businessId, { folio: debt.id, vista: "abono" })} aria-label={"Abonar a " + debt.concept + " de " + debt.client_name} className="ui-button ui-button-ghost">Abonar</Link>
                        </div>
                      </li>
                    ))}
                  </ul>}
              </section>
            ))}
          </div>
        )}
      </section>
    </SectionCard>
  );
}

export function RecentActivity({ businessId, entries }: { businessId: string; entries: DashboardActivity[] | null }) {
  return (
    <SectionCard>
      <section aria-labelledby="recent-activity">
        <header className="border-b border-line px-4 py-4 sm:px-5">
          <h2 id="recent-activity" className="text-lg font-semibold tracking-tight">Actividad reciente</h2>
        </header>
        {entries === null ? <p role="alert" className="m-4 ui-alert ui-alert-error">No pudimos cargar la actividad.</p>
          : entries.length === 0 ? <div className="p-4 sm:p-5"><EmptyState title="Aún no hay movimientos" description="Los adeudos y abonos que registres aparecerán aquí." /></div>
          : <ul className="vark-motion-stagger divide-y divide-line">
            {entries.map((entry) => (
              <li key={entry.id}>
                <Link href={debtUrl(businessId, { folio: entry.debtId })} className="vark-motion-lift grid min-h-16 grid-cols-[auto_minmax(0,1fr)_minmax(0,auto)] items-start gap-x-2 px-4 py-3 hover:bg-subtle/65 sm:gap-x-3 sm:px-5">
                  <span aria-hidden="true" className={"grid size-7 place-items-center rounded-full text-sm font-semibold " + (entry.method && !entry.reversal ? "bg-success-bg text-success-text" : "bg-info-bg text-info-text")}><WorkspaceGlyph name={entry.reversal ? "reversion" : entry.method ? "cobros" : "adeudos"} /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{entry.reversal ? "Abono revertido" : entry.method ? "Abono registrado" : "Nuevo adeudo"}</p>
                    <p className="mt-0.5 text-xs text-muted [overflow-wrap:anywhere]">{entry.customer} · {entry.concept}</p>
                    <p className="mt-1 text-xs text-muted"><time dateTime={entry.date}>{financialDate(entry.date)}</time>{entry.method && " · " + paymentMethods[entry.method]}</p>
                  </div>
                  <p className={"text-right text-sm font-semibold tabular-nums [overflow-wrap:anywhere] " + (entry.method && !entry.reversal ? "text-success-text" : "text-ink")}>{mxn(entry.amount)}</p>
                </Link>
              </li>
            ))}
          </ul>}
      </section>
    </SectionCard>
  );
}
