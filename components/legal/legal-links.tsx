import Link from "next/link";

export function LegalLinks() {
  return (
    <nav aria-label="Información legal" className="flex flex-wrap items-center gap-x-4 text-sm text-muted">
      <Link href="/terminos" className="inline-flex min-h-11 items-center underline underline-offset-4">Términos y condiciones</Link>
      <Link href="/privacidad" className="inline-flex min-h-11 items-center underline underline-offset-4">Aviso de privacidad</Link>
    </nav>
  );
}
