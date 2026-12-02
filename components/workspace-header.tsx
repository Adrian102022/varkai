import { signOutAction } from "@/lib/auth/actions";
import { Brand } from "@/components/ui/brand";

export function WorkspaceHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3 sm:py-5">
      <Brand />
      <form action={signOutAction}>
        <button type="submit" className="ui-button ui-button-ghost">
          Cerrar sesión
        </button>
      </form>
    </header>
  );
}

export function WorkspaceUnavailable() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
      <WorkspaceHeader />
      <main className="py-8 sm:py-12">
        <div className="ui-surface p-6">
          <h1 className="text-2xl font-semibold">No pudimos cargar tus negocios</h1>
          <p className="mt-2 text-muted">Vuelve a cargar esta página para intentarlo de nuevo.</p>
        </div>
      </main>
    </div>
  );
}
