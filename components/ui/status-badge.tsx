import type { ReactNode } from "react";

const tones = {
  neutral: "bg-subtle text-muted",
  success: "bg-success-bg text-success-text",
  warning: "bg-warning-bg text-warning-ink",
  danger: "bg-error-bg text-error-text",
  info: "bg-info-bg text-info-text",
};

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof tones }) {
  return <span className={"inline-flex min-h-6 w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-semibold " + tones[tone]}>{children}</span>;
}
