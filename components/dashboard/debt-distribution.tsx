import { SectionCard } from "@/components/ui/section-card";

export function DebtDistribution({ pending, overdue, paid }: {
  pending: number;
  overdue: number;
  paid: number;
}) {
  const total = pending + paid;
  const items = [
    { label: "Vigentes", value: pending - overdue, color: "bg-action" },
    { label: "Vencidos", value: overdue, color: "bg-error-text" },
    { label: "Pagados", value: paid, color: "bg-chart-paid" },
  ];

  return (
    <SectionCard className="flex h-full flex-col gap-3 p-4 sm:p-5">
      <div>
        <h2 className="font-semibold">Estado de los adeudos</h2>
        <p className="mt-0.5 text-xs text-muted">{total ? "Por número de registros" : "Aquí verás tus adeudos por estado."}</p>
      </div>
      <div aria-hidden="true" className="vark-motion-chart flex h-3 overflow-hidden rounded-full bg-subtle">
        {items.filter(item => item.value > 0).map(item => (
          <span key={item.label} className={item.color} style={{ flexGrow: item.value, flexBasis: 0 }} />
        ))}
      </div>
      <dl className="grid grid-cols-3 gap-2 border-t border-line pt-3">
        {items.map(item => (
          <div key={item.label} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs text-muted">
              <span aria-hidden="true" className={"size-2 shrink-0 rounded-full " + item.color} />{item.label}
            </dt>
            <dd className="mt-0.5 text-xl font-semibold tabular-nums">{item.value.toLocaleString("es-MX")}</dd>
          </div>
        ))}
      </dl>
    </SectionCard>
  );
}
