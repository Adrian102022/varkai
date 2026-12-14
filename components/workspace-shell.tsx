"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { BusinessSelector } from "@/components/business-selector";
import { NavigationProgress } from "@/components/motion/navigation-progress";
import { ConnectionStatus, useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { clearWorkspaceStorage } from "@/lib/resilience/drafts";
import { ThemeQuickToggle } from "@/components/theme/theme-selector";
import { Brand } from "@/components/ui/brand";
import { WorkspaceGlyph, type WorkspaceGlyphName } from "@/components/ui/workspace-glyph";
import { signOutAction } from "@/lib/auth/actions";
import type { BusinessMembership, WorkspacePath } from "@/lib/businesses/server";

const destinations = {
  resumen: { label: "Resumen", path: "/app" },
  inteligencia: { label: "VARK AI", path: "/app/inteligencia" },
  cobros: { label: "Cobros", path: "/app/cobros" },
  clientes: { label: "Clientes", path: "/app/clientes" },
  adeudos: { label: "Adeudos", path: "/app/adeudos" },
  acuerdos: { label: "Acuerdos", path: "/app/acuerdos" },
  reportes: { label: "Reportes", path: "/app/reportes" },
  notificaciones: { label: "Avisos", path: "/app/notificaciones" },
  negocio: { label: "Configuración", path: "/app/negocio" },
  preferencias: { label: "Preferencias", path: "/app/preferencias" },
  acerca: { label: "Acerca de VARK", path: "/app/acerca-de" },
} satisfies Partial<Record<WorkspaceGlyphName, { label: string; path: WorkspacePath }>>;

type Page = keyof typeof destinations;
const operations: Page[] = ["resumen", "inteligencia", "cobros", "clientes", "adeudos", "acuerdos"];
const administration: Page[] = ["reportes", "notificaciones", "negocio", "preferencias", "acerca"];
const mobilePrimary: Page[] = ["resumen", "cobros", "clientes", "inteligencia"];
const mobileMore: Page[] = ["adeudos", "acuerdos", ...administration];

function WorkspaceLinks({ pages, current, query, mobile = false }: {
  pages: Page[];
  current: Page;
  query: string;
  mobile?: boolean;
}) {
  const { phase } = useWorkspaceConnection();
  return <ul className={mobile ? "grid grid-cols-4 gap-1" : "space-y-0.5"}>
    {pages.map(page => {
      const { label, path } = destinations[page];
      return <li key={page} className="min-w-0">
        <Link href={path + query} prefetch={phase === "online" ? "auto" : false} aria-current={current === page ? "page" : undefined}
          data-nav={mobile ? "mobile" : "desktop"} className="vark-nav-link vark-workspace-link">
          <WorkspaceGlyph name={page} />
          <span>{label}</span>
          <NavigationProgress />
        </Link>
      </li>;
    })}
  </ul>;
}

function SignOut() {
  return <form action={signOutAction} onSubmit={clearWorkspaceStorage}>
    <button type="submit" className="vark-workspace-link w-full">
      <WorkspaceGlyph name="salir" /> Cerrar sesión
    </button>
  </form>;
}

export function WorkspaceShell({ memberships, children }: {
  memberships: BusinessMembership[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  const activePage = (Object.keys(destinations) as Page[]).find(page => destinations[page].path === pathname);
  const requested = search.getAll("negocio");
  const selected = requested.length === 0 ? memberships[0] : requested.length === 1
    ? memberships.find(({ business }) => business.id === requested[0]) : undefined;
  const active = selected ?? (activePage === "preferencias" || activePage === "acerca" ? memberships[0] : undefined);
  if (!activePage || !active) return children;

  const { id: businessId, name: businessName } = active.business;
  const query = "?" + new URLSearchParams({ negocio: businessId });
  const dashboard = "/app" + query;
  const current = destinations[activePage];
  const initial = Array.from(businessName.trim())[0]?.toLocaleUpperCase("es-MX");
  const businessIdentity = <>
    <span aria-hidden="true" className="vark-business-initial">{initial}</span>
    <span className="min-w-0 truncate font-semibold" title={businessName}>{businessName}</span>
  </>;

  return (
    <div className="vark-workspace">
      <a href="#workspace-content" className="ui-skip-link">Saltar al contenido</a>
      <aside className="vark-workspace-rail print:hidden">
        <Link href={dashboard} className="mb-7 flex min-h-12 w-fit items-center rounded-control px-2" aria-label="VARK AI, resumen">
          <Brand />
        </Link>
        <nav aria-label="Navegación del negocio">
          <WorkspaceLinks pages={operations} current={activePage} query={query} />
          <div className="mt-6 border-t border-line pt-4">
            <WorkspaceLinks pages={administration} current={activePage} query={query} />
          </div>
        </nav>
        <div className="mt-auto space-y-1 border-t border-line pt-3">
          <ThemeQuickToggle />
          <SignOut />
        </div>
      </aside>

      <div className="min-w-0">
        <header className="vark-workspace-bar print:hidden">
          <div className="vark-workspace-width flex min-h-14 min-w-0 items-center gap-2 sm:min-h-16 sm:gap-4">
            <Link href={dashboard} className="vark-compact-brand size-11 shrink-0 items-center justify-center rounded-control" aria-label="VARK AI, resumen">
              <Brand />
            </Link>
            {memberships.length > 1 ? <details key={pathname + businessId} name="workspace-menu" className="vark-workspace-menu min-w-0">
              <summary className="vark-workspace-summary" aria-label={"Cambiar negocio. Negocio activo: " + businessName}>
                {businessIdentity}<span className="vark-menu-chevron" aria-hidden="true" />
              </summary>
              <div className="vark-workspace-popover">
                <BusinessSelector memberships={memberships} activeId={businessId} pathname={current.path} />
              </div>
            </details> : <div className="vark-workspace-summary min-w-0">{businessIdentity}</div>}
            <p className="hidden items-center gap-3 whitespace-nowrap text-sm text-muted sm:flex">
              <span className="vark-breadcrumb-divider" aria-hidden="true" />{current.label}
            </p>
            <details key={pathname} name="workspace-menu" className="vark-mobile-more vark-workspace-menu ms-auto shrink-0">
              <summary className="vark-workspace-summary" aria-label="Más secciones">
                <WorkspaceGlyph name="mas" /><span>Más</span>
              </summary>
              <div className="vark-workspace-popover vark-workspace-popover-end">
                <nav aria-label="Más secciones del negocio">
                  <WorkspaceLinks pages={mobileMore} current={activePage} query={query} />
                </nav>
                <div className="mt-1 space-y-1 border-t border-line pt-1">
                  <ThemeQuickToggle />
                  <SignOut />
                </div>
              </div>
            </details>
          </div>
          <ConnectionStatus />
        </header>
        <div className="vark-workspace-region">
          <div className="vark-workspace-outlet">{children}</div>
          <div className="vark-workspace-width vark-workspace-content vark-workspace-loading" aria-hidden="true">
            <p className="ui-page-title">Cargando sección…</p>
            <div className="ui-surface space-y-4 p-4 sm:p-6">
              <div className="h-4 w-1/3 rounded-control bg-line" />
              <div className="h-4 w-3/4 rounded-control bg-subtle" />
              <div className="h-4 w-2/3 rounded-control bg-subtle" />
            </div>
          </div>
        </div>
        <nav className="vark-workspace-dock print:hidden" aria-label="Accesos del negocio">
          <WorkspaceLinks pages={mobilePrimary} current={activePage} query={query} mobile />
        </nav>
      </div>
    </div>
  );
}
