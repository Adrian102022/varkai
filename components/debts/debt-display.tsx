import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { debtStatuses, debtUrl, mxn, type Debt } from "@/lib/domain/debts/rules";

const dateOnly = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" });
const timestamp = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });

export function financialDate(value: string) {
  return value.length === 10 ? dateOnly.format(new Date(value + "T00:00:00Z")) : timestamp.format(new Date(value));
}

export const financeLink = "inline-flex min-h-12 items-center font-semibold text-action underline underline-offset-4";
export const financeInput = "ui-input mt-1 block w-full min-w-0";
export const debtStatusLabels = { ...debtStatuses, pagado: "Liquidado" };

const tones = {
  pendiente: "neutral",
  parcial: "info",
  pagado: "success",
  vencido: "danger",
} as const satisfies Record<Debt["status"], "neutral" | "info" | "success" | "danger">;

const rowTemplate = "@2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,0.8fr)_5.75rem]";

export function DebtStatus({ status }: { status: Debt["status"] }) {
  return <StatusBadge tone={tones[status]}>{debtStatusLabels[status]}</StatusBadge>;
}

export function DebtList({ businessId, rows, context }: { businessId: string; rows: Debt[]; context?: Record<string, string> }) {
  return (
    <div className="@container min-w-0">
      <div aria-hidden="true" className={"hidden gap-4 border-b border-line bg-canvas/60 px-4 py-3 text-xs font-semibold text-muted sm:px-6 @2xl:grid " + rowTemplate}>
        <span>Concepto y cliente</span><span className="text-right">Saldo pendiente</span><span>Estado y vencimiento</span><span className="text-right">Acción</span>
      </div>
      <ul aria-label="Adeudos" className="vark-record-list divide-y divide-line">
        {rows.map((row) => {
          const detail = { ...context, folio: row.id };
          return (
            <li key={row.id} className={"grid grid-cols-[minmax(0,1fr)_minmax(7rem,0.75fr)] items-center gap-x-3 gap-y-1 px-4 py-2.5 hover:bg-subtle/45 sm:px-6 @2xl:gap-x-4 " + rowTemplate}>
              <div className="min-w-0">
                <Link className="inline-flex min-h-11 items-center rounded-control text-sm leading-snug font-semibold text-action [overflow-wrap:anywhere] hover:underline" href={debtUrl(businessId, detail)}>{row.concept}</Link>
                <p className="text-sm text-muted [overflow-wrap:anywhere]">{row.client_name}</p>
              </div>
              <div className="min-w-0 text-right">
                <p className="text-xs text-muted @2xl:sr-only">Saldo pendiente</p>
                <p className="text-base font-semibold tracking-tight text-ink tabular-nums [overflow-wrap:anywhere]">{mxn(row.pending_amount)}</p>
              </div>
              <div className="min-w-0 py-1">
                <DebtStatus status={row.status} />
                <p className="mt-1 text-xs text-muted"><span className="@2xl:sr-only">Vence </span><time dateTime={row.due_date}>{financialDate(row.due_date)}</time></p>
              </div>
              {row.status !== "pagado" && (
                <Link href={debtUrl(businessId, { ...detail, vista: "abono" })}
                  aria-label={"Abonar a " + row.concept + " de " + row.client_name}
                  className="ui-button ui-button-ghost justify-self-end">Abonar</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
