import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";

const movements = [
  { customer: "Alma Romero", concept: "Pedido de mercancía", amount: "$1,400.00", status: "Parcial", tone: "info" },
  { customer: "Carlos Flores", concept: "Pedido anterior", amount: "$650.00", status: "Vencido", tone: "danger" },
  { customer: "Sofía Reyes", concept: "Abono CoDi", amount: "$300.00", status: "Verificado", tone: "success" },
] as const;

function ProductPreview() {
  return (
    <figure aria-label="Ejemplo del panel de VARK AI con datos ficticios"
      className="ui-home-preview vark-hero-preview min-w-0 rounded-panel bg-ink p-3 text-paper sm:p-5 xl:p-6">
      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2 px-1 text-xs text-on-dark">
        <div className="flex items-center gap-2 font-semibold"><WorkspaceGlyph name="resumen" /> Abarrotes La Estación</div>
        <span>Datos de ejemplo</span>
      </div>
      <div className="min-w-0 rounded-panel bg-paper text-ink">
        <div className="flex items-center gap-2 border-b border-line px-3 py-3 text-sm font-semibold sm:px-5">
          <span className="text-action"><WorkspaceGlyph name="adeudos" /></span> Resumen de cobranza
        </div>
        <div className="grid gap-3 px-3 py-4 sm:px-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <dl className="rounded-control bg-mist p-3">
            <dt className="text-xs font-semibold text-muted">Por cobrar</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight text-action tabular-nums [overflow-wrap:anywhere] sm:text-3xl">$2,050.00 <span className="text-xs">MXN</span></dd>
          </dl>
          <div className="min-w-0 rounded-control border border-line p-3">
            <p className="text-xs font-semibold">Vencimientos</p>
            <div aria-hidden="true" className="mt-2 flex h-2 overflow-hidden rounded-full bg-subtle">
              <span className="w-1/2 bg-action" /><span className="w-1/2 bg-error-text" />
            </div>
            <p className="mt-2 text-xs text-muted">1 vigente · 1 vencido</p>
          </div>
        </div>
        <div className="border-t border-line px-3 pb-2 sm:px-5">
          <p className="pt-3 text-xs font-semibold text-muted">Movimientos recientes</p>
          <ul className="divide-y divide-line">
            {movements.map(item => (
              <li key={item.customer} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2.5 sm:gap-x-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{item.customer}</p>
                  <p className="mt-0.5 text-xs text-muted">{item.concept}</p>
                </div>
                <div className="space-y-1 text-right">
                  <p className="text-sm font-semibold tabular-nums">{item.amount}</p>
                  <StatusBadge tone={item.tone}>{item.status}</StatusBadge>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}

const steps = [
  { icon: "clientes", title: "Registra lo que te deben", description: "Crea la ficha del cliente y registra el adeudo con su importe y vencimiento.", modules: "Clientes · Adeudos" },
  { icon: "acuerdos", title: "Dale seguimiento", description: "Consulta el saldo, registra abonos y acuerda fechas o cuotas con el cliente.", modules: "Acuerdos · VARK Intelligence · VARK Voice" },
  { icon: "cobros", title: "Prepara el cobro y verifica el pago", description: "Revisa la operación, solicita el cobro CoDi y consulta la evidencia del pago cuando se reciba.", modules: "Cobros · VARK Pay · VARK Verify" },
] as const;

export default function Home() {
  return (
    <div className="min-h-screen">
      <a className="ui-skip-link" href="#inicio">Saltar al contenido</a>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <Link href="/" aria-label="VARK AI, inicio" className="inline-flex min-h-12 items-center rounded-control"><Brand /></Link>
          <Link href="/iniciar-sesion" className="ui-button ui-button-ghost">Iniciar sesión</Link>
        </div>
      </header>

      <main id="inicio" tabIndex={-1}>
        <section aria-labelledby="inicio-titulo" className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-10 lg:py-20 xl:gap-16">
          <div className="vark-motion-stagger min-w-0">
            <h1 id="inicio-titulo" className="ui-display-title max-w-[14ch]">La cobranza de tu negocio, al día.</h1>
            <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-muted lg:text-xl">
              Registra adeudos, consulta saldos y prepara cobros CoDi desde una sola libreta. VARK AI está hecho para pequeños comercios en México.
            </p>
            <div className="mt-7 flex flex-wrap gap-2.5 sm:mt-8">
              <Link href="/registro" className="ui-button ui-button-primary">Crear cuenta <span aria-hidden="true">→</span></Link>
              <a href="#como-funciona" className="ui-button ui-button-secondary">Ver cómo funciona</a>
            </div>
          </div>
          <ProductPreview />
        </section>

        <section id="como-funciona" tabIndex={-1} aria-labelledby="flujo-titulo" className="scroll-mt-4 border-y border-line bg-paper">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
            <h2 id="flujo-titulo" className="ui-page-title">Del adeudo al pago</h2>
            <ol className="mt-6 grid gap-px overflow-hidden rounded-panel border border-line bg-line lg:grid-cols-3">
              {steps.map(({ icon, title, description, modules }, index) => (
                <li key={icon} className="flex min-w-0 flex-col gap-3 bg-paper p-4 sm:p-6">
                  <span className="flex items-center gap-2 text-action">
                    <span aria-hidden="true" className="font-semibold tabular-nums">{index + 1}.</span><WorkspaceGlyph name={icon} />
                  </span>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
                    <p className="mt-1 max-w-[42ch] text-sm leading-relaxed text-muted">{description}</p>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-action">{modules}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 sm:py-14">
          <section aria-labelledby="asistente-titulo" className="grid items-start gap-6 rounded-panel bg-mist p-5 sm:p-8 md:grid-cols-2 lg:p-10">
            <div>
              <h2 id="asistente-titulo" className="ui-page-title max-w-[18ch]">Habla o escribe para avanzar</h2>
              <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted sm:text-base">VARK Intelligence consulta tus registros o prepara una operación. Con VARK Voice puedes dictar la instrucción y revisar el texto.</p>
            </div>
            <div className="rounded-control border border-line bg-paper p-4 sm:p-5">
              <p className="font-semibold">«¿Quién tiene adeudos vencidos?»</p>
              <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-muted">Antes de autorizar un movimiento, VARK Confirm te muestra qué va a cambiar. VARK Verify consulta la evidencia de los pagos CoDi.</p>
            </div>
          </section>

          <section aria-labelledby="empezar-titulo" className="mt-6 flex flex-wrap items-center justify-between gap-5 rounded-panel bg-ink p-5 text-paper sm:p-8 lg:p-10">
            <div>
              <h2 id="empezar-titulo" className="ui-page-title">Empieza con tu primer cliente</h2>
              <p className="mt-2 text-sm leading-relaxed text-on-dark sm:text-base">Crea una cuenta y abre el espacio de tu negocio.</p>
            </div>
            <Link href="/registro" className="ui-button bg-mint text-ink hover:bg-mist">Crear cuenta <span aria-hidden="true">→</span></Link>
          </section>
        </div>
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
