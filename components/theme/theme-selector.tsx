"use client";

import { usePathname } from "next/navigation";
import { useTheme } from "@/components/theme/theme-provider";
import { defaultAppearance, modes, themes, type ColorMode, type ThemeId } from "@/lib/theme/theme";

function ThemePreview({ theme, mode }: { theme: ThemeId; mode: ColorMode }) {
  return (
    <span aria-hidden="true" className="vark-theme-sample" data-theme={theme} data-mode={mode}>
      <span className="vark-theme-thumbnail">
        <span className="vark-theme-thumbnail-rail">
          <span className="size-3 rounded-xs bg-petrol" />
          <span className="mt-1 h-1.5 w-4/5 rounded-xs bg-action" />
          <span className="h-1 w-3/5 rounded-xs bg-field" />
          <span className="h-1 w-3/5 rounded-xs bg-field" />
        </span>
        <span className="vark-theme-thumbnail-content">
          <span className="h-1.5 w-2/3 rounded-xs bg-ink" />
          <span className="flex min-h-6 flex-1 items-end gap-1.5 rounded-xs bg-paper p-1.5">
            <span className="h-1/2 w-1.5 rounded-xs bg-mint" />
            <span className="h-3/4 w-1.5 rounded-xs bg-action" />
            <span className="h-full w-1.5 rounded-xs bg-action" />
          </span>
        </span>
      </span>
      <span className="vark-theme-swatches">
        <span className="bg-canvas" /><span className="bg-paper" /><span className="bg-petrol" />
        <span className="bg-action" /><span className="bg-mint" />
      </span>
    </span>
  );
}

export function ThemeSelector() {
  const { appearance, changeAppearance, failed, message } = useTheme();

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Tema de color</legend>
        <div className="vark-theme-grid">
          {themes.map(({ id, name, description }) => (
            <label key={id} className="vark-theme-choice">
              <input type="radio" name="vark-theme" value={id} checked={appearance.theme === id}
                aria-labelledby={`theme-name-${id}`} aria-describedby={`theme-description-${id}`}
                onChange={() => void changeAppearance({ theme: id })} className="sr-only" />
              <ThemePreview theme={id} mode={appearance.mode} />
              <span className="flex items-center justify-between gap-2">
                <span id={`theme-name-${id}`} className="text-sm font-semibold">{name}</span>
                <span aria-hidden="true" className="vark-theme-marker">
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m4 8 2.5 2.5L12 5" />
                  </svg>
                </span>
              </span>
              <span id={`theme-description-${id}`} className="text-xs leading-relaxed text-muted">{description}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset aria-describedby="appearance-mode-hint">
        <legend className="mb-2 text-sm font-semibold">Modo de visualización</legend>
        <div className="vark-mode-grid">
          {modes.map(({ id, label }) => (
            <label key={id} className="vark-mode-choice">
              <input type="radio" name="vark-mode" value={id} checked={appearance.mode === id}
                onChange={() => void changeAppearance({ mode: id })} />
              {label}
            </label>
          ))}
        </div>
        <p id="appearance-mode-hint" className="mt-2 text-xs leading-relaxed text-muted">
          {appearance.theme === "graphite"
            ? "Graphite siempre se muestra en oscuro. Tu modo se aplicará cuando cambies de tema."
            : "Automático sigue la configuración del dispositivo."}
        </p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3">
        <button type="button" className="ui-button ui-button-secondary"
          disabled={appearance.theme === defaultAppearance.theme}
          onClick={() => void changeAppearance({ theme: defaultAppearance.theme })}>
          Restablecer VARK Classic
        </button>
        {message && <p className={failed ? "ui-alert ui-alert-error" : "text-sm text-muted"}>{message}</p>}
      </div>
    </div>
  );
}

export function ThemeQuickToggle() {
  const { appearance, changeAppearance, failed, message } = useTheme();
  const path = usePathname();
  const index = modes.findIndex(mode => mode.id === appearance.mode);
  const next = modes[(index + 1) % modes.length];

  return (
    <>
      <button type="button" onClick={() => void changeAppearance({ mode: next.id })}
        aria-label={`Modo ${modes[index].label}. Cambiar a ${next.label.toLowerCase()}`}
        className="vark-workspace-link w-full">
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <rect x="2.5" y="3.5" width="15" height="10" rx="1.75" />
          <path d="M7.5 16.5h5M10 13.5v3" />
        </svg>
        Modo: {modes[index].label}
      </button>
      {failed && path !== "/app/preferencias" && <p className="ui-alert ui-alert-error">{message}</p>}
    </>
  );
}
