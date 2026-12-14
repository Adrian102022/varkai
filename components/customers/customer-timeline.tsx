import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { agreementUrl } from "@/lib/domain/agreements/rules";
import { debtUrl, mxn, paymentMethods } from "@/lib/domain/debts/rules";
import { paymentOrigins, timelineLabel, timelineSource, timelineStatus, type PaymentOrigin, type TimelineEvent } from "@/lib/domain/customers/profile-rules";

type Tone = "neutral" | "success" | "warning" | "danger" | "info";

function tone(event: TimelineEvent): Tone {
  if (event.kind === "payment") {
    if (event.status === "reversed") return "neutral";
    return event.origin && Object.hasOwn(paymentOrigins, event.origin) ? paymentOrigins[event.origin as PaymentOrigin].tone : "neutral";
  }
  if (event.kind === "payment_reversal") return "warning";
  if (event.kind === "debt_settled" || event.kind === "agreement_fulfilled") return "success";
  if (event.kind === "payment_request") return event.status === "confirmed" ? "success" : event.status === "failed" || event.status === "review" ? "danger" : "info";
  if (event.kind === "agreement_cancelled") return "neutral";
  if (event.kind === "debt_created") return event.status === "vencido" ? "danger" : "neutral";
  return "neutral";
}

const markers: Record<Tone, string> = {
  neutral: "bg-field",
  success: "bg-success-text",
  warning: "bg-warning-ink",
  danger: "bg-error-text",
  info: "bg-info-text",
};

function description(event: TimelineEvent) {
  switch (event.kind) {
    case "customer_created": return "Alta en el directorio del negocio.";
    case "customer_updated": return "Último cambio registrado de nombre o contacto. Las ediciones anteriores no se conservan.";
    case "payment": return [event.concept, event.detail && Object.hasOwn(paymentMethods, event.detail) ? paymentMethods[event.detail as keyof typeof paymentMethods] : null].filter(Boolean).join(" · ");
    case "payment_reversal": return [event.concept, event.detail ? "Motivo: " + event.detail : null].filter(Boolean).join(" · ");
    case "payment_request": return (event.concept ?? "Cobro sin adeudo vinculado")
      + (event.status === "pending" || event.status === "processing" ? ". No es dinero recibido hasta que VARK Verify lo confirme." : "");
    default: return event.concept ?? "";
  }
}

function amountLabel(event: TimelineEvent) {
  if (!event.amount) return null;
  if (event.kind === "payment_request") return "Solicitado " + mxn(event.amount);
  if (event.kind === "agreement_created") return "Comprometido " + mxn(event.amount);
  if (event.kind === "debt_created" || event.kind === "debt_settled") return "Importe original " + mxn(event.amount);
  return mxn(event.amount);
}

export function CustomerTimeline({ events, businessId, timeZone, compact = false }: {
  events: TimelineEvent[]; businessId: string; timeZone: string; compact?: boolean;
}) {
  const stamp = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone });
  return (
    <ol aria-label="Actividad del cliente" className="relative space-y-0">
      {events.map(event => {
        const amount = amountLabel(event);
        const eventTone = tone(event);
        const strike = event.kind === "payment" && event.status === "reversed";
        return (
          <li key={event.event_key} className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 pb-4 last:pb-0">
            <span aria-hidden="true" className="relative flex justify-center">
              <span className={"mt-1.5 size-2.5 rounded-full " + markers[eventTone]} />
              <span className="absolute top-5 bottom-[-0.25rem] w-px bg-line" />
            </span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="text-sm font-semibold">{timelineLabel(event)}</h3>
                {amount && <p className={"text-sm font-semibold tabular-nums " + (strike ? "text-muted line-through" : "text-ink")}>{amount}</p>}
              </div>
              {description(event) && <p className="text-sm text-muted [overflow-wrap:anywhere]">{description(event)}</p>}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <time dateTime={event.occurred_at}>{stamp.format(new Date(event.occurred_at))}</time>
                <span aria-hidden="true">·</span>
                <StatusBadge tone={eventTone}>{timelineStatus(event)}</StatusBadge>
                {!compact && <><span aria-hidden="true">·</span><span>Origen: {timelineSource(event)}</span></>}
              </div>
              {!compact && (event.debt_id || event.agreement_id) && (
                <div className="flex flex-wrap gap-x-4">
                  {event.debt_id && <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-action underline underline-offset-4"
                    href={debtUrl(businessId, { folio: event.debt_id })}>Ver adeudo<span className="sr-only">: {event.concept}</span></Link>}
                  {event.agreement_id && <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-action underline underline-offset-4"
                    href={agreementUrl(businessId, { acuerdo: event.agreement_id })}>Ver acuerdo</Link>}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
