import type { ReactNode } from "react";
import { MotionAmount } from "@/components/motion/feedback";
import { checkoutMethods, type CheckoutMethod } from "@/lib/domain/checkout/rules";

export function CheckoutSummary({ method, count, total, children }: {
  method: CheckoutMethod;
  count: number;
  total: string;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby="checkout-summary-title" className="vark-checkout-summary">
      <div className="min-w-0">
        <h2 id="checkout-summary-title" className="font-semibold">Resumen de operación</h2>
        <p className="mt-0.5 text-sm text-muted">{checkoutMethods[method]} · {count} {count === 1 ? "concepto" : "conceptos"}</p>
      </div>
      <div className="vark-checkout-summary-end">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted">Total de la operación</p>
          <p aria-live="polite" className="text-2xl font-semibold tracking-tight text-action tabular-nums [overflow-wrap:anywhere] sm:text-3xl">
            <MotionAmount value={total} />
          </p>
        </div>
        {children}
      </div>
    </section>
  );
}
