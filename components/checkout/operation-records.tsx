import Link from "next/link";
import { financialDate } from "@/components/debts/debt-display";
import { FinancialMotionStatus } from "@/components/motion/feedback";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { checkoutMethods, checkoutUrl } from "@/lib/domain/checkout/rules";
import type { CheckoutDebt, CheckoutOperation } from "@/lib/domain/checkout/store";
import { debtUrl, mxn } from "@/lib/domain/debts/rules";

function Settlement({ operation, debt }: { operation: CheckoutOperation; debt?: CheckoutDebt }) {
  if (operation.payment?.verification === "verified") return <FinancialMotionStatus state="confirmed"
    label={operation.payment.verify_provider === "local" ? "Confirmado · Simulación local" : undefined} />;
  if (operation.payment?.verification === "manual") return <FinancialMotionStatus state="manual" />;
  if (operation.modality === "credit") {
    if (!debt) return <StatusBadge>Saldo por consultar</StatusBadge>;
    if (debt.status === "pagado") return <StatusBadge tone="success">Liquidado con abonos</StatusBadge>;
    return <StatusBadge tone={debt.status === "vencido" ? "danger" : "warning"}>{debt.status === "vencido" ? "Fiado vencido" : "Saldo pendiente"}</StatusBadge>;
  }
  return <FinancialMotionStatus state="pending" />;
}

export function OperationHistory({ businessId, operations, debts, previous, next }: {
  businessId: string;
  operations: CheckoutOperation[];
  debts: Record<string, CheckoutDebt>;
  previous?: string;
  next?: string;
}) {
  return (
    <SectionCard>
      <header className="border-b border-line px-4 py-4 sm:px-6"><h2 className="text-lg font-semibold tracking-tight">Operaciones registradas</h2></header>
      {!operations.length ? <div className="p-4 sm:p-6"><EmptyState title="Aún no hay operaciones" action={<Link href={checkoutUrl(businessId)} className="ui-button ui-button-primary">Nuevo cobro</Link>} /></div> : (
        <ul className="divide-y divide-line" aria-label="Operaciones registradas">
          {operations.map(operation => (
            <li key={operation.id}>
              <Link href={checkoutUrl(businessId, { folio: operation.id })} className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] gap-x-3 gap-y-2 px-4 py-4 hover:bg-subtle/70 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)_minmax(0,0.8fr)] sm:px-6">
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  <p className="text-sm font-semibold text-action">{operation.items.slice(0, 2).map(item => item.concept).join(" · ")}</p>
                  {operation.items.length > 2 && <p className="text-xs text-muted">Y {operation.items.length - 2} más</p>}
                  <p className="mt-1 text-xs text-muted">{operation.customer?.name ?? "Sin cliente"}</p>
                </div>
                <div className="col-start-1 row-start-2 min-w-0 sm:col-auto sm:row-auto">
                  <p className="text-sm font-medium">{checkoutMethods[operation.modality]}</p>
                  <time className="text-xs text-muted" dateTime={operation.created_at}>{financialDate(operation.created_at)}</time>
                </div>
                <div className="col-start-2 row-span-2 row-start-1 space-y-1 text-right sm:col-auto sm:row-auto">
                  <p className="font-semibold tabular-nums [overflow-wrap:anywhere]">{mxn(operation.total_amount)}</p>
                  <Settlement operation={operation} debt={operation.debt_id ? debts[operation.debt_id] : undefined} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {(previous || next) && (
        <nav aria-label="Páginas del historial" className="flex justify-end gap-2 border-t border-line px-4 py-2 sm:px-6">
          {previous && <Link href={previous} className="ui-button ui-button-ghost">Anterior</Link>}
          {next && <Link href={next} className="ui-button ui-button-ghost">Siguiente</Link>}
        </nav>
      )}
    </SectionCard>
  );
}

export function OperationReceipt({ businessId, operation, debt }: { businessId: string; operation: CheckoutOperation; debt?: CheckoutDebt }) {
  const payment = operation.payment;
  return (
    <SectionCard className="vark-motion-enter max-w-3xl">
      <header className="space-y-2 border-b border-line p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight">Comprobante interno</h2>
          <Settlement operation={operation} debt={debt} />
        </div>
        <p className="text-sm text-muted"><time dateTime={operation.created_at}>{financialDate(operation.created_at)}</time> · {checkoutMethods[operation.modality]}</p>
        <p className="text-sm text-muted [overflow-wrap:anywhere]">{operation.customer?.name ?? "Sin cliente"} · Sin validez fiscal</p>
        <p className="text-xs text-muted [overflow-wrap:anywhere]">Folio {operation.id}</p>
      </header>
      <ul className="divide-y divide-line px-4 sm:px-6" aria-label="Conceptos de la operación">
        {operation.items.map((item) => (
          <li key={item.position} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 py-3 text-sm">
            <p className="font-semibold [overflow-wrap:anywhere]">{item.concept}</p>
            <p className="text-right text-muted tabular-nums">{item.quantity} × {mxn(item.unit_price)}</p>
          </li>
        ))}
      </ul>
      <div className="space-y-3 border-t border-line p-4 sm:p-6">
        <p className="flex flex-wrap items-baseline justify-between gap-2 rounded-control bg-mist px-4 py-3 font-semibold"><span>Total</span><strong className="text-xl text-action tabular-nums">{mxn(operation.total_amount)}</strong></p>
        {payment?.verification === "manual" && payment.received_amount !== null && payment.change_amount !== null && (
          <>
            <dl className="grid grid-cols-2 gap-3 rounded-control bg-canvas px-4 py-3 text-sm">
              <div><dt className="text-muted">Efectivo recibido</dt><dd className="font-semibold tabular-nums [overflow-wrap:anywhere]">{mxn(payment.received_amount)}</dd></div>
              <div><dt className="text-muted">Cambio</dt><dd className="font-semibold tabular-nums [overflow-wrap:anywhere]">{mxn(payment.change_amount)}</dd></div>
            </dl>
            <p className="text-sm text-muted">Recepción registrada manualmente por el negocio.</p>
          </>
        )}
        {payment?.verification === "verified" && <p className="text-sm text-muted">
          {payment.verify_provider === "local" ? "Conciliación ficticia" : "Confirmación del proveedor"} el {financialDate(payment.paid_at)}.
        </p>}
        {operation.debt_id && (
          <div>
            {debt && <p className="text-sm text-muted">Saldo del adeudo {mxn(debt.pending_amount)} · Vencimiento <time dateTime={debt.due_date}>{financialDate(debt.due_date)}</time></p>}
            <Link href={debtUrl(businessId, { folio: operation.debt_id })} className="ui-button ui-button-ghost">Ver adeudo y abonos <span aria-hidden="true">→</span></Link>
          </div>
        )}
        {operation.notes && <p className="whitespace-pre-wrap rounded-control bg-canvas p-3 text-sm [overflow-wrap:anywhere]">{operation.notes}</p>}
      </div>
    </SectionCard>
  );
}
