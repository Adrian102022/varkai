import { StatusBadge } from "@/components/ui/status-badge";

export function MotionAmount({ value }: { value: string }) {
  return <span key={value} className="vark-motion-value">{value}</span>;
}

export function MotionSpinner() {
  return <span className="vark-spinner" aria-hidden="true" />;
}

const financialStates = {
  pending: { tone: "neutral", label: "Pendiente de confirmación" },
  processing: { tone: "info", label: "Procesando" },
  confirmed: { tone: "success", label: "Pago verificado" },
  failed: { tone: "danger", label: "Fallido" },
  expired: { tone: "neutral", label: "Expirado" },
  review: { tone: "warning", label: "Requiere revisión" },
  manual: { tone: "success", label: "Efectivo registrado" },
} as const;

export function FinancialMotionStatus({ state, label, announce = false }: {
  state: keyof typeof financialStates;
  label?: string;
  announce?: boolean;
}) {
  const { tone, label: defaultLabel } = financialStates[state];
  return (
    <span role={announce ? "status" : undefined} aria-atomic={announce || undefined}>
      <StatusBadge tone={tone}>
        {state === "processing" ? <MotionSpinner /> : (
          <svg aria-hidden="true" className="size-3.5 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {state === "confirmed" && <path className="vark-motion-check" d="m3 8 3 3 7-7" pathLength="1" strokeDasharray="1" />}
            {state === "failed" && <path d="m4 4 8 8m0-8-8 8" />}
            {state === "review" && <path d="M8 3v5m0 3v1" />}
            {(state === "pending" || state === "expired") && <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1" /></>}
            {state === "manual" && <><rect x="2.5" y="4" width="11" height="8" rx="1.5" /><circle cx="8" cy="8" r="1" /></>}
          </svg>
        )}
        {label ?? defaultLabel}
      </StatusBadge>
    </span>
  );
}

const voiceStates = {
  idle: { tone: "bg-subtle text-muted", label: "Inactivo" },
  listening: { tone: "bg-success-bg text-success-text", label: "Escuchando" },
  interpreting: { tone: "bg-info-bg text-info-text", label: "Interpretando" },
  executing: { tone: "bg-info-bg text-info-text", label: "Ejecutando" },
  speaking: { tone: "bg-success-bg text-success-text", label: "Hablando" },
  error: { tone: "bg-error-bg text-error-text", label: "Error" },
} as const;

export function VoiceMotionIndicator({ state, decorative = false }: {
  state: keyof typeof voiceStates;
  decorative?: boolean;
}) {
  const { tone, label } = voiceStates[state];
  return (
    <span className="inline-flex items-center gap-2 text-sm" aria-hidden={decorative || undefined}>
      <span data-state={state} className={"vark-voice inline-grid size-8 shrink-0 place-items-center rounded-full border border-current/20 " + tone}>
        <svg aria-hidden="true" className="size-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          {state === "error" ? <path d="M10 4v7m0 3v1" /> : (
            <>
              <path data-wave="left" d="M5 8v4" />
              <path data-wave="center" d="M10 5v10" />
              <path data-wave="right" d="M15 7v6" />
            </>
          )}
        </svg>
      </span>
      {!decorative && <span>{label}</span>}
    </span>
  );
}
