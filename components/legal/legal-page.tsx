import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { LegalLinks } from "./legal-links";

export type LegalSection = { title: string; paragraphs: readonly string[] };
export const legalEmail = "adrianleanos102@outlook.com";
export const legalAddress = "De las Canillas 35, El Dorado, Tlalnepantla de Baz, Estado de México, C.P. 54020, México.";

export function LegalPage({ title, version, sections }: { title: string; version: string; sections: readonly LegalSection[] }) {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a href="#legal-content" className="ui-skip-link">Saltar al contenido</a>
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-8">
          <Link href="/" aria-label="VARK AI, inicio" className="inline-flex min-h-12 items-center"><Brand /></Link>
          <LegalLinks />
        </div>
      </header>
      <main id="legal-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
        <article>
          <h1 className="ui-page-title text-balance">{title}</h1>
          <p className="mt-2 text-sm text-muted">Versión {version}</p>
          <address className="mt-5 space-y-1 not-italic [overflow-wrap:anywhere]">
            <p>Roberto Adrian Espinal Leaños, titular de Mexvark y responsable de VARK AI.</p>
            <p>{legalAddress}</p>
            <a className="inline-flex min-h-11 items-center underline" href={`mailto:${legalEmail}`}>{legalEmail}</a>
          </address>
          {sections.map(({ title: heading, paragraphs }, index) => (
            <section key={heading} aria-labelledby={`legal-section-${index}`} className="mt-7 border-t border-line pt-5">
              <h2 id={`legal-section-${index}`} className="text-lg font-semibold">{heading}</h2>
              {paragraphs.map(paragraph => <p key={paragraph} className="mt-3 leading-relaxed">{paragraph}</p>)}
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
