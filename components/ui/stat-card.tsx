import type { ReactNode } from "react";

export function StatCard({ label, value, emphasis = false, detail, className = "" }: {
  label: string;
  value: ReactNode;
  emphasis?: boolean;
  detail?: string;
  className?: string;
}) {
  return (
    <div className={"ui-surface min-w-0 px-4 py-4 sm:px-5 " + (emphasis ? "border-action/30 bg-mist " : "") + className}>
      <dt className="text-sm leading-snug font-medium text-muted">{label}</dt>
      <dd className={"mt-2 text-[1.35rem] leading-tight font-semibold tracking-[-0.045em] tabular-nums [overflow-wrap:anywhere] md:text-[1.8rem] " + (emphasis ? "text-action" : "text-ink")}>{value}</dd>
      {detail && <dd className="mt-1.5 text-xs leading-snug text-muted">{detail}</dd>}
    </div>
  );
}
