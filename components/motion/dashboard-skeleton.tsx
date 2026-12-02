export function DashboardSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">Cargando resumen de cobranza…</p>
      <section aria-hidden="true" className="grid gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="ui-surface min-h-43 space-y-3 bg-ink p-4 sm:p-5">
          <div className="vark-motion-skeleton h-3 w-2/5 rounded-full bg-on-dark/30" />
          <div className="vark-motion-skeleton h-8 w-2/3 rounded-control bg-on-dark/30" />
          <div className="vark-motion-skeleton h-4 w-1/2 rounded-full bg-on-dark/20" />
        </div>
        <div className="ui-surface min-h-40 space-y-3 p-4 sm:p-5">
          <div className="vark-motion-skeleton h-4 w-2/3 rounded-control bg-field/25" />
          <div className="vark-motion-skeleton h-3 rounded-full bg-subtle" />
          <div className="vark-motion-skeleton h-4 w-2/5 rounded-control bg-field/25" />
        </div>
      </section>
    </>
  );
}
