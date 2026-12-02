import Image from "next/image";
import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import shopPhoto from "./home-assets/comercio-vark.webp";

const movements = [
  { customer: "Alma Romero", concept: "Pedido de mercancía", amount: "$1,400.00", status: "Parcial", tone: "info" },
  { customer: "Carlos Flores", concept: "Pedido anterior", amount: "$650.00", status: "Vencido", tone: "danger" },
  { customer: "Sofía Reyes", concept: "Abono CoDi", amount: "$300.00", status: "Verificado", tone: "success" },
] as const;

const steps = [
  { icon: "adeudos", title: "Registra lo que te deben", description: "Anota el cliente, el importe y la fecha de vencimiento de cada adeudo." },
  { icon: "acuerdos", title: "Consulta saldos y abonos", description: "Revisa lo que queda por cobrar y acuerda fechas o cuotas con el cliente." },
  { icon: "cobros", title: "Prepara y verifica el cobro", description: "Revisa la operación, solicita el cobro CoDi y consulta la confirmación del pago." },
] as const;

function ProductPreview() {
  return (
    <figure aria-label="Ejemplo del panel de VARK AI con datos ficticios"
      className="vark-home-ledger relative z-10 rounded-panel bg-paper text-ink">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-3 sm:px-5">
        <span className="text-sm font-semibold">Abarrotes La Estación</span>
        <span className="text-xs text-muted">Datos de ejemplo</span>
      </figcaption>
      <dl className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-b border-line px-4 py-3 sm:px-5">
        <dt className="text-sm font-medium text-muted">Saldo pendiente</dt>
        <dd className="font-semibold tracking-tight text-action tabular-nums">
          <span className="text-2xl sm:text-3xl">$2,050.00</span> <span className="text-xs">MXN</span>
        </dd>
      </dl>
      <ul aria-label="Movimientos recientes" className="divide-y divide-line px-4 sm:px-5">
        {movements.map(({ customer, concept, amount, status, tone }) => (
          <li key={customer} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5">
            <div>
              <p className="text-sm font-semibold">{customer}</p>
              <p className="text-xs text-muted">{concept}</p>
            </div>
            <div className="flex flex-col items-end gap-1 text-right sm:flex-row sm:items-center sm:gap-2">
              <p className="text-sm font-semibold tabular-nums">{amount}</p>
              <StatusBadge tone={tone}>{status}</StatusBadge>
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-paper">
      <a className="ui-skip-link" href="#inicio">Saltar al contenido</a>
      <header className="border-b border-on-dark/25 bg-ink text-paper">
        <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/" aria-label="VARK AI, inicio" className="inline-flex min-h-12 items-center rounded-control">
            <Brand inverse />
          </Link>
          <Link href="/iniciar-sesion" className="ui-button text-paper hover:bg-nav">Iniciar sesión</Link>
        </div>
      </header>

      <main id="inicio" tabIndex={-1}>
        <section aria-labelledby="inicio-titulo" className="bg-ink text-paper">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-9 sm:px-8 sm:py-12 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12 xl:gap-16">
            <div className="vark-motion-stagger min-w-0">
              <p className="flex items-center gap-3 text-sm font-medium text-mint">
                <span aria-hidden="true" className="h-px w-6 bg-current" /> Para pequeños comercios en México
              </p>
              <h1 id="inicio-titulo" className="ui-display-title mt-5 max-w-[13ch]">La cobranza de tu negocio, al día</h1>
              <p className="mt-5 max-w-[35ch] text-base leading-relaxed text-on-dark lg:text-lg">
                Registra adeudos, consulta saldos y prepara cobros CoDi desde una sola libreta.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 sm:mt-8">
                <Link href="/registro" className="ui-button bg-mint text-ink hover:bg-paper">Crear cuenta <span aria-hidden="true">→</span></Link>
                <a href="#como-funciona" className="ui-button text-paper underline-offset-4 hover:bg-nav hover:underline">Ver cómo funciona</a>
              </div>
            </div>
            <div className="vark-hero-preview min-w-0">
              <div className="relative aspect-[4/3] overflow-hidden rounded-panel bg-nav sm:aspect-[16/10] lg:aspect-[5/4]">
                <Image src={shopPhoto} alt="" fill fetchPriority="high" loading="eager"
                  sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) calc(100vw - 64px), (max-width: 1279px) 51vw, 640px"
                  className="object-cover object-[70%_42%]" />
              </div>
              <ProductPreview />
            </div>
          </div>
        </section>

        <section id="como-funciona" tabIndex={-1} aria-labelledby="flujo-titulo" className="scroll-mt-4 border-b border-line">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-8 sm:py-18 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14 lg:py-24">
            <div>
              <h2 id="flujo-titulo" className="font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">Del adeudo al pago</h2>
              <p className="mt-4 max-w-[36ch] leading-relaxed">Sigue cada pedido desde que lo anotas hasta que se liquida.</p>
            </div>
            <ol className="list-none divide-y divide-line border-y border-line" role="list">
              {steps.map(({ icon, title, description }) => (
                <li key={icon} className="grid grid-cols-[auto_minmax(0,1fr)] gap-4 py-5 sm:gap-5">
                  <span className="grid size-10 place-items-center rounded-control bg-mist text-action"><WorkspaceGlyph name={icon} /></span>
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                    <p className="mt-1 max-w-[46ch] text-sm leading-relaxed sm:text-base">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="asistente-titulo" className="border-b border-line bg-canvas">
          <div className="mx-auto grid max-w-7xl items-center gap-7 px-4 py-12 sm:px-8 sm:py-18 lg:grid-cols-2 lg:gap-14 lg:py-22">
            <div>
              <h2 id="asistente-titulo" className="font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">Un asistente por voz y texto</h2>
              <p className="mt-4 max-w-[44ch] leading-relaxed">Pregunta por tus saldos o prepara un movimiento con VARK Intelligence. Si dictas, puedes corregir el texto antes de enviarlo.</p>
              <p className="mt-3 max-w-[44ch] text-sm leading-relaxed">VARK Confirm te muestra qué va a cambiar antes de autorizar. VARK Verify comprueba la evidencia del pago CoDi.</p>
            </div>
            <div className="rounded-panel border border-line bg-paper">
              <p className="border-b border-line px-5 py-3 text-sm font-medium text-muted sm:px-7">Ejemplo de conversación</p>
              <dl className="divide-y divide-line px-5 sm:px-7">
                <div className="py-4">
                  <dt className="text-xs font-medium text-muted">Tú</dt>
                  <dd className="mt-1 text-lg font-semibold">¿Quién tiene adeudos vencidos?</dd>
                </div>
                <div className="py-4">
                  <dt className="text-xs font-medium text-action">VARK Intelligence</dt>
                  <dd className="mt-1 text-sm leading-relaxed">Carlos Flores tiene un adeudo vencido de <strong className="whitespace-nowrap tabular-nums">$650.00 MXN</strong>.</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        <section aria-labelledby="empezar-titulo" className="bg-ink text-paper">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-5 px-4 py-9 sm:px-8 sm:py-12">
            <h2 id="empezar-titulo" className="font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">La libreta de tu negocio</h2>
            <Link href="/registro" className="ui-button bg-mint text-ink hover:bg-paper">Crear cuenta <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <Brand />
          <Link href="/iniciar-sesion" className="ui-button ui-button-ghost">Iniciar sesión</Link>
        </div>
      </footer>
    </div>
  );
}
