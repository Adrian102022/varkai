import type { ReactNode } from "react";

export function SectionCard({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={"ui-surface min-w-0 " + className}>{children}</section>;
}
