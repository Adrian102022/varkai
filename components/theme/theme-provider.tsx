"use client";

import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { saveAppearance } from "@/app/app/preferencias/actions";
import type { Appearance } from "@/lib/theme/theme";

type SaveStatus = "idle" | "saving" | "saved" | "error";

const messages: Record<SaveStatus, string> = {
  idle: "",
  saving: "Guardando apariencia…",
  saved: "Apariencia guardada.",
  error: "No pudimos guardar la apariencia. Vuelve a elegirla para reintentar.",
};

const ThemeContext = createContext<{
  appearance: Appearance;
  changeAppearance: (change: Partial<Appearance>) => Promise<void>;
  message: string;
  failed: boolean;
} | null>(null);

export function ThemeProvider({ account, initial, readError, children }: {
  account: string;
  initial: Appearance;
  readError: boolean;
  children: ReactNode;
}) {
  const [appearance, setAppearance] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const saved = useRef(initial);
  const desired = useRef(initial);
  const saving = useRef(false);

  async function changeAppearance(change: Partial<Appearance>) {
    desired.current = { ...desired.current, ...change };
    setAppearance(desired.current);
    if (saving.current) return;

    saving.current = true;
    setStatus("saving");
    // Send one write at a time and keep the user's latest selection while a write is in flight.
    while (true) {
      const next = desired.current;
      const theme = next.theme !== saved.current.theme ? next.theme : null;
      const mode = next.mode !== saved.current.mode ? next.mode : null;
      if (theme === null && mode === null) {
        setStatus("saved");
        break;
      }
      const success = await saveAppearance(account, theme, mode).catch(() => false);
      if (success) {
        saved.current = next;
      } else if (desired.current === next) {
        desired.current = saved.current;
        setAppearance(saved.current);
        setStatus("error");
        break;
      }
    }
    saving.current = false;
  }

  const failed = status === "error" || (status === "idle" && readError);
  const message = status === "idle" && readError
    ? "No pudimos cargar la apariencia de tu cuenta."
    : messages[status];

  return (
    <ThemeContext.Provider value={{ appearance, changeAppearance, failed, message }}>
      <div data-vark-appearance="" data-theme={appearance.theme} data-mode={appearance.mode}>
        {children}
        <p role="status" className="sr-only">{message}</p>
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("ThemeProvider is required in the workspace");
  return value;
}
