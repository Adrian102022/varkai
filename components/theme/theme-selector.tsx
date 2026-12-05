"use client";

import { useTheme } from "@/components/theme/theme-provider";
import type { ThemePreference } from "@/lib/theme/theme";

const options: {
  id: ThemePreference;
  label: string;
  description: string;
}[] = [
  {
    id: "light",
    label: "Claro",
    description: "Superficies claras para espacios con luz intensa.",
  },
  {
    id: "dark",
    label: "Oscuro",
    description: "Superficies oscuras profundas con acentos menta de alto contraste.",
  },
  {
    id: "system",
    label: "Automático",
    description: "Sigue la apariencia configurada en tu dispositivo.",
  },
];

function ThemeIcon({ mode }: { mode: ThemePreference }) {
  if (mode === "light") {
    return (
      <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="10" cy="10" r="3.5" />
        <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M15.3 4.7l-1.1 1.1M5.8 14.2l-1.1 1.1" />
      </svg>
    );
  }
  if (mode === "dark") {
    return (
      <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2a6.6 6.6 0 1 0 8.4 8.4Z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="3.5" width="15" height="10" rx="1.75" />
      <path d="M7.5 16.5h5M10 13.5v3" />
    </svg>
  );
}

/**
 * Selector completo de apariencia para Preferencias (Claro, Oscuro y Automático).
 */
export function ThemeSelector() {
  const { preference, resolved, mounted, setTheme } = useTheme();

  const currentPreference = mounted ? preference : "system";
  const currentResolved = mounted ? resolved : "light";

  return (
    <div className="space-y-3">
      <div role="radiogroup" aria-label="Tema de la interfaz" className="grid gap-2.5 sm:grid-cols-3">
        {options.map(option => {
          const selected = currentPreference === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setTheme(option.id)}
              className={
                "flex min-h-20 flex-col items-start justify-between gap-2 rounded-control border p-3.5 text-left transition-colors active:scale-[0.99] " +
                (selected
                  ? "border-action bg-mist text-ink"
                  : "border-line bg-canvas text-ink hover:bg-subtle")
              }
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <span className={selected ? "text-action" : "text-muted"}>
                    <ThemeIcon mode={option.id} />
                  </span>
                  <span>{option.label}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={
                    "size-2.5 shrink-0 rounded-full border " +
                    (selected ? "border-action bg-action" : "border-field bg-transparent")
                  }
                />
              </span>
              <span className="text-xs leading-relaxed text-muted">
                {option.description}
                {option.id === "system" && mounted
                  ? ` (Ahora: ${currentResolved === "dark" ? "oscuro" : "claro"})`
                  : ""}
              </span>
            </button>
          );
        })}
      </div>
      <p role="status" className="text-xs text-muted">
        {mounted
          ? `Apariencia activa: ${currentPreference === "system" ? `automático (${currentResolved === "dark" ? "oscuro" : "claro"})` : currentPreference === "dark" ? "oscuro" : "claro"}. El cambio aplica de inmediato en toda la plataforma.`
          : "Cargando preferencia de apariencia…"}
      </p>
    </div>
  );
}

const nextOrder: Record<ThemePreference, ThemePreference> = {
  system: "dark",
  dark: "light",
  light: "system",
};

const cycleLabels: Record<ThemePreference, string> = {
  light: "Tema: Claro",
  dark: "Tema: Oscuro",
  system: "Tema: Automático",
};

/**
 * Acceso rápido discreto para alternar Claro / Oscuro / Automático sin recargar la página.
 */
export function ThemeQuickToggle({ className = "" }: { className?: string }) {
  const { preference, resolved, mounted, setTheme } = useTheme();

  const active = mounted ? preference : "system";
  const next = nextOrder[active];
  const nextLabel = next === "dark" ? "oscuro" : next === "light" ? "claro" : "automático";
  const resolvedLabel = mounted && active === "system" ? (resolved === "dark" ? "oscuro" : "claro") : "";

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`${cycleLabels[active]}. Cambiar a tema ${nextLabel}`}
      title={`Cambiar a tema ${nextLabel}`}
      className={"vark-workspace-link w-full justify-between " + className}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <ThemeIcon mode={active} />
        <span className="truncate">{cycleLabels[active]}</span>
      </span>
      {resolvedLabel && <span className="text-[0.7rem] text-muted">({resolvedLabel})</span>}
    </button>
  );
}
