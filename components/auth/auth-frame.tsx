import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/ui/brand";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";

type Context = "access" | "business";

const workspaceDetails = {
  access: {
    title: "Tu libreta de cobranza, en un solo lugar.",
    rows: [
      ["clientes", "Clientes", "Contactos e historial"],
      ["adeudos", "Adeudos", "Saldos y vencimientos"],
      ["cobros", "Cobros", "Abonos y pagos CoDi"],
    ],
  },
  business: {
    title: "Un espacio para cada negocio.",
    rows: [
      ["resumen", "Abre el panel", "Consulta saldos y movimientos"],
      ["clientes", "Agrega a tus clientes", "Empieza a llevar su historial"],
    ],
  },
} as const;

export function AuthFrame({
  title,
  description,
  children,
  context,
  headerAction,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  context?: Context;
  headerAction?: ReactNode;
}) {
  const workspace = context ? workspaceDetails[context] : undefined;

  return (
    <div className="min-h-screen">
      <a className="ui-skip-link" href="#auth-content">Saltar al contenido</a>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <Link href="/" aria-label="VARK AI, inicio" className="inline-flex min-h-12 items-center rounded-control"><Brand /></Link>
          {headerAction}
        </div>
      </header>

      <main id="auth-content" tabIndex={-1} className={"mx-auto min-w-0 px-4 py-7 sm:px-8 sm:py-14 " + (workspace ? "max-w-xl md:max-w-6xl" : "max-w-xl")}>
        <div className={"ui-surface ui-elevated grid min-w-0 " + (workspace ? "md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : "")}>
          <section aria-labelledby="auth-title" className="min-w-0 p-5 sm:p-10 lg:p-12">
            <h1 id="auth-title" className="ui-page-title">{title}</h1>
            {description && <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted sm:text-base">{description}</p>}
            <div className="mt-6 min-w-0 sm:mt-8">{children}</div>
          </section>

          {workspace && (
            <aside aria-label="Espacio de trabajo" className="hidden min-w-0 flex-col justify-between gap-10 rounded-r-[inherit] bg-ink p-8 text-paper md:flex lg:p-11">
              <h2 className="max-w-[15ch] font-display text-4xl leading-[1.08] tracking-tight text-balance lg:text-5xl">{workspace.title}</h2>
              <dl className="divide-y divide-on-dark/20 border-y border-on-dark/20">
                {workspace.rows.map(([icon, label, value]) => (
                  <div key={label} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 py-3 text-sm">
                    <span className="row-span-2 text-mint"><WorkspaceGlyph name={icon} /></span>
                    <dt className="font-semibold text-paper">{label}</dt>
                    <dd className="text-on-dark">{value}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}

export function AuthLoading() {
  return (
    <div role="status" className="space-y-4 text-sm text-muted">
      <span>Cargando formulario…</span>
      <div aria-hidden="true" className="vark-motion-skeleton h-12 rounded-control bg-subtle" />
      <div aria-hidden="true" className="vark-motion-skeleton h-12 rounded-control bg-subtle" />
    </div>
  );
}
