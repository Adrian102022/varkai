export function DashboardSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">Cargando resumen de cobranza…</p>
      <div className="vark-ledger-metrics" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => <div key={index}>
          <div className="vark-motion-skeleton h-4 w-24 max-w-full rounded-full bg-line" />
          <div className="vark-motion-skeleton mt-2 h-8 w-3/4 rounded-control bg-line" />
        </div>)}
      </div>
      <div aria-hidden="true" className="vark-overview-strip">
        <div className="vark-overview-assistant min-h-20 rounded-panel bg-ink">
          <div className="vark-motion-skeleton h-8 w-48 rounded-control bg-on-dark/30" />
        </div>
        <div className="vark-motion-skeleton min-h-16 rounded-panel bg-line" />
      </div>
    </>
  );
}
