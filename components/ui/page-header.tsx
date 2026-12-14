import type { ReactNode } from "react";

export function PageHeader({ title, description, actions, children }: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="vark-page-header flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-5">
      <div className="min-w-0 flex-1">
        <h1 className="ui-page-title text-ink">{title}</h1>
        {description && <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted md:text-base">{description}</p>}
        {children}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-end gap-2 sm:justify-end">{actions}</div>}
    </header>
  );
}
