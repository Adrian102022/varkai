import type { ReactNode } from "react";

export function SectionCard({ children, className = "", id, labelledBy }: {
  children: ReactNode; className?: string; id?: string; labelledBy?: string;
}) {
  return <section id={id} aria-labelledby={labelledBy} className={"ui-surface min-w-0 " + className}>{children}</section>;
}
