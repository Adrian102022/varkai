import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import shopPhoto from "./home-assets/comercio-vark.webp";

const steps = [
  { icon: "adeudos", title: "Registra lo que te deben", description: "Anota el cliente, el importe y la fecha de vencimiento de cada adeudo." },
  { icon: "acuerdos", title: "Consulta saldos y acuerda fechas", description: "Revisa lo que queda por cobrar y prepara plazos o cuotas con el cliente." },
  { icon: "cobros", title: "Solicita y verifica el cobro", description: "Revisa los datos, genera el cobro CoDi y consulta si el proveedor confirmó el pago." },
] as const;

function ConversationPreview() {
  return (
    <figure className="vark-public-preview">
      <div className="vark-public-preview-window">
        <figcaption className="vark-thread-header">
          <span className="flex items-center gap-2.5 text-sm font-semibold">
            <span className="vark-assistant-icon"><WorkspaceGlyph name="inteligencia" /></span>
            VARK AI
          </span>
          <span className="text-xs text-muted">Ejemplo de conversación</span>
        </figcaption>
        <div className="vark-thread-turn p-4 sm:p-6">
          <p className="vark-thread-user">¿Quién tiene adeudos vencidos?</p>
          <div className="vark-thread-reply">
            <p className="vark-thread-author">VARK AI</p>
            <p className="text-sm leading-relaxed">Carlos Flores tiene un adeudo vencido por un pedido anterior.</p>
            <dl className="vark-thread-readouts grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5">
              <div>
                <dt className="text-xs text-muted">Saldo pendiente</dt>
                <dd className="text-xl font-semibold tracking-tight text-ink tabular-nums">$650.00 <span className="text-[0.72em]">MXN</span></dd>
              </div>
              <div><dt className="sr-only">Estado</dt><dd><StatusBadge tone="danger">Vencido</StatusBadge></dd></div>
            </dl>
          </div>
        </div>
      </div>
      <p className="flex items-center gap-2 text-sm text-on-dark">
        <WorkspaceGlyph name="voz" /> Consulta, dicta y revisa antes de autorizar.
      </p>
    </figure>
  );
}

export default function Home() {
  return (
    <div className="vark-public">
      <a href="#inicio" className="ui-skip-link">Saltar al contenido</a>
      <header className="border-b border-line bg-paper">
        <div className="vark-public-width flex min-h-16 items-center justify-between gap-2">
          <Link href="/" aria-label="VARK AI, inicio" className="inline-flex min-h-12 items-center rounded-control"><Brand /></Link>
          <nav aria-label="Navegación principal" className="flex items-center gap-2">
            <a href="#como-funciona" className="ui-button ui-button-ghost hidden sm:inline-flex">Cómo funciona</a>
            <Link href="/iniciar-sesion" className="ui-button ui-button-secondary">Iniciar sesión</Link>
          </nav>
        </div>
      </header>

      <main id="inicio" tabIndex={-1}>
        <section className="vark-public-width vark-public-hero" aria-labelledby="inicio-titulo">
          <div className="min-w-0">
            <h1 id="inicio-titulo" className="ui-display-title max-w-[12ch]">Administra tu negocio hablando.</h1>
            <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-muted sm:text-lg">
              Consulta saldos, anota adeudos y prepara cobros CoDi por voz o por escrito. Tú revisas y autorizas cada movimiento.
            </p>
            <Link href="/registro" className="ui-button ui-button-primary mt-6">Crear cuenta <WorkspaceGlyph name="flecha" /></Link>
          </div>
          <ConversationPreview />
        </section>

        <section id="como-funciona" tabIndex={-1} aria-labelledby="flujo-titulo" className="vark-public-story">
          <div className="vark-public-width vark-public-story-grid">
            <div className="vark-public-photo">
              <Image src={shopPhoto} alt="Comerciante anotando un pedido en el mostrador" fill loading="eager"
                sizes="(max-width: 767px) calc(100vw - 32px), (max-width: 1279px) 45vw, 510px"
                className="object-cover object-[65%_47%]" />
            </div>
            <div className="min-w-0">
              <h2 id="flujo-titulo" className="font-display text-4xl leading-tight tracking-tight sm:text-5xl">Del adeudo al pago</h2>
              <ol className="mt-4 divide-y divide-line border-y border-line">
                {steps.map(({ icon, title, description }) => (
                  <li key={icon} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-4">
                    <span className="vark-assistant-icon"><WorkspaceGlyph name={icon} /></span>
                    <div>
                      <h3 className="font-semibold">{title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="bg-petrol text-petrol-ink" aria-labelledby="revision-titulo">
          <div className="vark-public-width flex flex-wrap items-center justify-between gap-5 py-9 sm:py-12">
            <div>
              <h2 id="revision-titulo" className="font-display text-3xl leading-tight tracking-tight sm:text-4xl">Revisa antes de autorizar</h2>
              <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-on-dark">
                VARK Confirm muestra los datos de la operación. VARK Verify comprueba la evidencia de los pagos CoDi.
              </p>
            </div>
            <Link href="/registro" className="ui-button bg-mint text-mint-ink hover:bg-on-dark">Crear cuenta</Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line bg-paper">
        <div className="vark-public-width flex min-h-18 items-center justify-between gap-3">
          <Brand />
          <Link href="/iniciar-sesion" className="ui-button ui-button-ghost">Iniciar sesión</Link>
        </div>
      </footer>
    </div>
  );
}
