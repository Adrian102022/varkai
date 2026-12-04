import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/lib/auth/actions";
import { NavigationProgress } from "@/components/motion/navigation-progress";
import { Brand } from "@/components/ui/brand";
import { WorkspaceGlyph, type WorkspaceGlyphName } from "@/components/ui/workspace-glyph";

const destinations = [
  { key: "resumen", label: "Resumen", path: "/app" },
  { key: "clientes", label: "Clientes", path: "/app/clientes" },
  { key: "adeudos", label: "Adeudos", path: "/app/adeudos" },
  { key: "acuerdos", label: "Acuerdos", path: "/app/acuerdos" },
  { key: "inteligencia", label: "Asistente", path: "/app/inteligencia" },
  { key: "cobros", label: "Cobros", path: "/app/cobros" },
] as const;

function WorkspaceNav({ businessId, activePage, mobile = false }: {
  businessId: string;
  activePage: WorkspaceGlyphName;
  mobile?: boolean;
}) {
  const query = new URLSearchParams({ negocio: businessId }).toString();
  return (
    <nav aria-label="Navegación del negocio" className={mobile ? "vark-mobile-nav border-t border-line px-3 py-1.5 sm:px-6" : "mt-9"}>
      <ul className={mobile ? "grid grid-cols-3 gap-1 min-[24rem]:grid-cols-6" : "space-y-1"}>
        {destinations.map(({ key, label, path }) => {
          const selected = key === activePage;
          const style = mobile
            ? "flex-col justify-center gap-0.5 rounded-control px-0.5 text-center leading-tight " + (selected ? "font-semibold text-action" : "font-medium text-muted hover:bg-subtle hover:text-ink")
            : "gap-3 rounded-control px-3 " + (selected ? "bg-nav font-semibold text-paper" : "text-on-dark hover:bg-nav hover:text-paper");
          return (
            <li key={key} className="min-w-0">
              <Link href={path + "?" + query} aria-current={selected ? "page" : undefined}
                data-nav={mobile ? "mobile" : "desktop"} className={"vark-nav-link flex min-h-12 items-center text-xs sm:text-sm " + style}>
                <span data-motion-icon className="inline-flex"><WorkspaceGlyph name={key} /></span>{label}
                <NavigationProgress />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function WorkspaceShell({ activePage, businessId, businessName, children }: {
  activePage: WorkspaceGlyphName;
  businessId: string;
  businessName: string;
  children: ReactNode;
}) {
  const current = destinations.find(({ key }) => key === activePage)?.label;
  const dashboard = "/app?" + new URLSearchParams({ negocio: businessId }).toString();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[14.5rem_minmax(0,1fr)]">
      <a href="#workspace-content" className="ui-skip-link">
        Saltar al contenido
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col self-start overflow-y-auto bg-ink px-4 py-5 text-paper lg:flex xl:px-5">
        <Link href={dashboard} className="flex min-h-12 w-fit items-center rounded-control" aria-label="VARK AI, resumen">
          <Brand inverse />
        </Link>
        <WorkspaceNav activePage={activePage} businessId={businessId} />
        <form action={signOutAction} className="mt-auto border-t border-on-dark/20 pt-3">
          <button type="submit" className="ui-button w-full justify-start text-on-dark hover:bg-nav hover:text-paper">Cerrar sesión</button>
        </form>
      </aside>
      <div className="min-w-0">
        <header className="border-b border-line bg-paper">
          <div className="mx-auto flex min-h-16 max-w-360 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 xl:px-10">
            <div className="min-w-0 lg:hidden">
              <Link href={dashboard} className="flex min-h-11 w-fit items-center rounded-control" aria-label="VARK AI, resumen">
                <Brand />
              </Link>
              <p className="mb-2 truncate text-xs font-medium text-muted" title={businessName}>{businessName}</p>
            </div>
            <div className="hidden min-w-0 items-center gap-3 text-sm lg:flex">
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control border border-line bg-subtle font-display text-lg text-ink">{Array.from(businessName.trim())[0]?.toLocaleUpperCase("es-MX")}</span>
              <p className="truncate font-semibold" title={businessName}>{businessName}</p>
              <span aria-hidden="true" className="text-field">/</span>
              <span className="shrink-0 text-muted">{current}</span>
            </div>
            <form action={signOutAction} className="shrink-0 lg:hidden">
              <button type="submit" className="ui-button ui-button-ghost">Cerrar sesión</button>
            </form>
          </div>
          <div className="lg:hidden"><WorkspaceNav activePage={activePage} businessId={businessId} mobile /></div>
        </header>
        <main id="workspace-content" tabIndex={-1} className="vark-motion-page mx-auto min-w-0 max-w-360 space-y-5 px-4 pt-6 pb-12 sm:px-6 md:space-y-7 md:pt-8 lg:px-8 xl:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
