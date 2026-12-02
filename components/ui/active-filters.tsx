import Link from "next/link";

export function ActiveFilters({ items, clear }: {
  items: { label: string; value: string; href: string }[];
  clear?: string;
}) {
  if (!items.length) return null;
  return (
    <ul aria-label="Filtros aplicados" className="flex flex-wrap items-center gap-2">
      {items.map(({ label, value, href }) => (
        <li key={label} className="min-w-0 max-w-full">
          <Link href={href} aria-label={"Quitar filtro " + label + " " + value} className="ui-button ui-button-secondary max-w-full text-left">
            <span className="min-w-0 [overflow-wrap:anywhere]">{value}</span>
            <span aria-hidden="true" className="shrink-0">×</span>
          </Link>
        </li>
      ))}
      {clear && <li><Link href={clear} className="ui-button ui-button-ghost">Limpiar filtros</Link></li>}
    </ul>
  );
}
