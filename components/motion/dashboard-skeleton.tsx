export function DashboardSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">Cargando resumen de cobranza…</p>
      <section aria-hidden="true" className="vark-dashboard-grid">
        <div className="vark-dashboard-balance min-h-43 space-y-3 rounded-panel bg-ink p-4 sm:p-5">
          <div className="vark-motion-skeleton h-3 w-2/5 rounded-full bg-on-dark/30" />
          <div className="vark-motion-skeleton h-8 w-2/3 rounded-control bg-on-dark/30" />
          <div className="vark-motion-skeleton h-4 w-1/2 rounded-full bg-on-dark/20" />
        </div>
        <div className="ui-surface vark-dashboard-actions min-h-43 space-y-3 p-4 min-[23rem]:min-h-38 sm:px-5 xl:min-h-24">
          <div className="vark-motion-skeleton h-4 w-1/3 rounded-control bg-field/25" />
          <div className="vark-motion-skeleton h-12 rounded-control bg-subtle" />
        </div>
        <div className="ui-surface vark-dashboard-chart min-h-40 space-y-3 p-4 sm:p-5">
          <div className="vark-motion-skeleton h-4 w-2/3 rounded-control bg-field/25" />
          <div className="vark-motion-skeleton h-3 rounded-full bg-subtle" />
          <div className="vark-motion-skeleton h-4 w-2/5 rounded-control bg-field/25" />
        </div>
      </section>
    </>
  );
}
