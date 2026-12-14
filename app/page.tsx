import { LegalLinks } from "@/components/legal/legal-links";
import Link from "next/link";
import { IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import { Brand } from "@/components/ui/brand";
import { StatusBadge } from "@/components/ui/status-badge";
import { siteDescription, siteUrl } from "@/lib/site";

const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });

export const metadata = { alternates: { canonical: "/" } };

// Datos estructurados solo con hechos de la página: nombre, descripción, idioma y dominio
const jsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": new URL("/#organizacion", siteUrl).href, name: "VARK AI", url: siteUrl.href, logo: new URL("/icon.svg", siteUrl).href },
    { "@type": "WebSite", "@id": new URL("/#sitio", siteUrl).href, name: "VARK AI", url: siteUrl.href, inLanguage: "es-MX", publisher: { "@id": new URL("/#organizacion", siteUrl).href } },
    { "@type": "SoftwareApplication", name: "VARK AI", applicationCategory: "FinanceApplication", operatingSystem: "Web", inLanguage: "es-MX", description: siteDescription, publisher: { "@id": new URL("/#organizacion", siteUrl).href } },
  ],
}).replace(/</g, "\\u003c");

const movements = [
  { customer: "Alma Romero", concept: "Pedido de mercancía", amount: "$1,400.00", status: "Parcial", tone: "info" },
  { customer: "Carlos Flores", concept: "Pedido anterior", amount: "$650.00", status: "Vencido", tone: "danger" },
  { customer: "Sofía Reyes", concept: "Abono CoDi", amount: "$300.00", status: "Verificado", tone: "success" },
] as const;

// ponytail: el estado de cuenta es la firma de la portada; usa los mismos datos ficticios que la vista previa anterior
function AccountStatement() {
  return (
    <figure aria-label="Ejemplo de estado de cobranza con datos ficticios"
      className="vark-hero-preview min-w-0 overflow-hidden rounded-panel border border-line bg-paper text-ink">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-ink px-5 py-4 text-paper sm:px-7">
        <p className="font-display text-lg">Abarrotes La Estación</p>
        <p className="text-xs text-on-dark">Datos de ejemplo</p>
      </div>
      <div className="px-5 pt-5 sm:px-7">
        <p className="font-display text-xl">Resumen de cobranza</p>
        <table className="mt-4 w-full text-sm">
          <caption className="sr-only">Movimientos recientes</caption>
          <thead>
            <tr className="border-b border-ink text-left text-xs text-muted">
              <th scope="col" className="pb-2 font-medium">Cliente y concepto</th>
              <th scope="col" className="hidden pb-2 font-medium sm:table-cell">Estado</th>
              <th scope="col" className="pb-2 text-right font-medium">Importe</th>
            </tr>
          </thead>
          <tbody className="vark-motion-stagger divide-y divide-line">
            {movements.map(item => (
              <tr key={item.customer}>
                <td className="py-3 pr-3">
                  <p className="font-medium">{item.customer}</p>
                  <p className="mt-0.5 text-xs text-muted">{item.concept}</p>
                  <span className="mt-1.5 inline-flex sm:hidden"><StatusBadge tone={item.tone}>{item.status}</StatusBadge></span>
                </td>
                <td className="hidden py-3 pr-3 sm:table-cell"><StatusBadge tone={item.tone}>{item.status}</StatusBadge></td>
                <td className="py-3 text-right align-top font-medium tabular-nums">{item.amount}</td>
              </tr>
            ))}
          </tbody>
          {/* estructura tomada de «Invoice Table» de 21st.dev (@felipemenezes098/table-01): fila de total en el pie */}
          <tfoot className="border-t border-ink">
            <tr>
              <th scope="row" className="pt-4 text-left font-normal text-muted">Vencimientos</th>
              <td aria-hidden="true" className="hidden sm:table-cell" />
              <td className="pt-4 text-right">1 vigente y 1 vencido</td>
            </tr>
            <tr>
              <th scope="row" className="pt-3 pb-6 text-left font-medium">Por cobrar</th>
              <td aria-hidden="true" className="hidden sm:table-cell" />
              <td className="pt-3 pb-6 text-right whitespace-nowrap">
                <span className="ui-total font-display text-3xl text-action sm:text-4xl">$2,050.00</span>
                <span className="ml-1.5 text-xs text-muted">MXN</span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </figure>
  );
}

const steps = [
  { title: "Registra lo que te deben", description: "Crea la ficha del cliente y registra el adeudo con su importe y vencimiento.", modules: "Clientes y Adeudos" },
  { title: "Dale seguimiento", description: "Consulta el saldo y registra los abonos. Si el cliente lo necesita, acuerda fechas o cuotas.", modules: "Acuerdos, VARK Intelligence y VARK Voice" },
  { title: "Prepara el cobro y verifica el pago", description: "Revisa la operación antes de solicitar el cobro CoDi. Cuando llegue el pago, consulta su evidencia.", modules: "Cobros, VARK Pay y VARK Verify" },
] as const;

export default function Home() {
  return (
    <div className={`vark-landing min-h-screen ${plex.variable} ${serif.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <header className="border-b border-line bg-paper">
        <a className="ui-skip-link" href="#inicio">Saltar al contenido</a>
        <div className="mx-auto flex min-h-18 max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-8">
          <Link href="/" translate="no" aria-label="VARK AI, inicio" className="inline-flex min-h-12 items-center rounded-control"><Brand /></Link>
          <Link href="/iniciar-sesion" className="ui-button ui-button-ghost">Iniciar sesión</Link>
        </div>
      </header>

      <main id="inicio" tabIndex={-1}>
        <section aria-labelledby="inicio-titulo" className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16 lg:py-20">
          <div className="vark-motion-stagger min-w-0">
            <h1 id="inicio-titulo" className="ui-display-title max-w-[13ch]">La cobranza de tu negocio, al día</h1>
            <p className="mt-6 max-w-[40ch] text-lg leading-relaxed text-muted">
              Registra adeudos, consulta saldos y prepara cobros CoDi desde una sola libreta.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/registro" className="ui-button ui-button-primary px-5">Crear cuenta</Link>
              <a href="#como-funciona" className="ui-button ui-button-secondary px-5">Ver cómo funciona</a>
            </div>
          </div>
          <AccountStatement />
        </section>

        <section id="como-funciona" tabIndex={-1} aria-labelledby="flujo-titulo" className="scroll-mt-4 border-y border-line bg-paper">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
            <div className="lg:sticky lg:top-12 lg:self-start">
              <h2 id="flujo-titulo" className="ui-page-title">Del adeudo al pago</h2>
              <p className="mt-3 max-w-[32ch] text-muted">VARK AI está hecho para pequeños comercios en México.</p>
            </div>
            <ol className="border-t border-ink">
              {steps.map(({ title, description, modules }, index) => (
                <li key={title} className="vark-reveal grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 border-b border-line py-6 sm:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-x-8">
                  <span aria-hidden="true" className="font-display text-3xl leading-none text-action tabular-nums">{index + 1}</span>
                  <h3 className="font-display text-xl leading-snug font-medium text-balance">{title}</h3>
                  <div className="col-start-2 mt-2 sm:col-start-3 sm:mt-0">
                    <p className="max-w-[46ch] text-sm leading-relaxed text-pretty text-muted">{description}</p>
                    <p className="mt-3 text-xs text-ink">{modules}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="asistente-titulo" className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
          <div>
            <h2 id="asistente-titulo" className="ui-page-title max-w-[16ch]">Habla o escribe para avanzar</h2>
            <p className="mt-3 max-w-prose leading-relaxed text-muted">VARK Intelligence consulta tus registros o prepara una operación. Con VARK Voice puedes dictar la instrucción y revisar el texto.</p>
          </div>
          {/* ponytail: la instrucción es un ejemplo, por eso va en papel de recibo (DESIGN.md › Colors) */}
          <div className="grid gap-px overflow-hidden rounded-panel border border-line bg-line sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="vark-reveal bg-receipt p-6 sm:p-8">
              <p className="text-xs text-muted">Instrucción</p>
              <p className="mt-3 font-display text-2xl leading-snug text-balance">«¿Quién tiene adeudos vencidos?»</p>
            </div>
            <div className="vark-reveal vark-reveal-late bg-paper p-6 sm:p-8">
              <p className="text-xs text-muted">Revisión</p>
              <p className="mt-3 text-sm leading-relaxed text-muted">Antes de autorizar un movimiento, VARK Confirm te muestra qué va a cambiar. VARK Verify consulta la evidencia de los pagos CoDi.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="empezar-titulo" className="bg-ink text-paper">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:px-8 sm:py-20">
            <div>
              <h2 id="empezar-titulo" className="ui-page-title">Empieza con tu primer cliente</h2>
              <p className="mt-2 text-on-dark">Crea una cuenta y abre el espacio de tu negocio.</p>
            </div>
            <Link href="/registro" className="ui-button ui-button-inverse px-5">Crear cuenta</Link>
          </div>
        </section>
      </main>
      <footer className="border-t border-line bg-paper">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div translate="no"><Brand /></div>
          <LegalLinks />
          <Link href="/iniciar-sesion" className="ui-button ui-button-ghost">Iniciar sesión</Link>
        </div>
      </footer>
    </div>
  );
}
