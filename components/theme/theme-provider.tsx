"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  normalizeThemePreference,
  resolveTheme,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "@/lib/theme/theme";

type ThemeContextValue = {
  preference: ThemePreference;
  resolved: ResolvedTheme;
  systemDark: boolean;
  mounted: boolean;
  setTheme: (next: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) listener();
}

function readStoredPreference(): ThemePreference {
  try {
    return normalizeThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function readSystemDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyDocumentTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  const resolved = resolveTheme(preference, systemDark);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  root.style.colorScheme = resolved;
  return resolved;
}

function persistThemePreference(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    /* Storage may be blocked in strict privacy contexts. */
  }
  try {
    document.cookie = `${THEME_COOKIE_NAME}=${preference}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    /* Cookie write may fail cleanly without blocking state. */
  }
}

function subscribeThemeStore(callback: () => void) {
  listeners.add(callback);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(callback);
    };
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onExternalChange = () => callback();
  const onStorageChange = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) callback();
  };
  media.addEventListener("change", onExternalChange);
  window.addEventListener("storage", onStorageChange);
  return () => {
    listeners.delete(callback);
    media.removeEventListener("change", onExternalChange);
    window.removeEventListener("storage", onStorageChange);
  };
}

function subscribeClientMount() {
  return () => {};
}

const serverPreference = (): ThemePreference => "system";
const serverSystemDark = () => false;
const clientMounted = () => true;
const serverMounted = () => false;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference = useSyncExternalStore(subscribeThemeStore, readStoredPreference, serverPreference);
  const systemDark = useSyncExternalStore(subscribeThemeStore, readSystemDark, serverSystemDark);
  const mounted = useSyncExternalStore(subscribeClientMount, clientMounted, serverMounted);

  useEffect(() => {
    applyDocumentTheme(preference, systemDark);
  }, [preference, systemDark]);

  const setTheme = useCallback((next: ThemePreference) => {
    const normalized = normalizeThemePreference(next);
    const currentSystemDark = readSystemDark();
    persistThemePreference(normalized);
    applyDocumentTheme(normalized, currentSystemDark);
    notifyListeners();
  }, []);

  const resolved = resolveTheme(preference, systemDark);

  return (
    <ThemeContext.Provider value={{ preference, resolved, systemDark, mounted, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    return {
      preference: "system",
      resolved: "light",
      systemDark: false,
      mounted: false,
      setTheme: () => {},
    };
  }
  return value;
}
