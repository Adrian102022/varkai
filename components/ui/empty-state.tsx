import type { ReactNode } from "react";

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="vark-motion-fade flex flex-wrap items-start gap-3 rounded-panel border border-dashed border-line bg-subtle p-4 sm:gap-4 sm:p-5">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-paper text-action">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 4h14v16H5zM9 8h6m-6 4h6m-6 4h3" />
        </svg>
      </span>
      <div className="min-w-0 flex-1 basis-32">
        <p className="font-semibold text-ink">{title}</p>
        {description && <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted">{description}</p>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}
