export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "vark-theme";
export const THEME_COOKIE_NAME = "vark-theme";

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

export function normalizeThemePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : "system";
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === "light" || preference === "dark") return preference;
  return systemDark ? "dark" : "light";
}

/**
 * Inline boot script executed synchronously before first paint to prevent light/dark flash.
 * Stores normalized preference in data-theme-preference and resolved light/dark in data-theme.
 */
export function themeBootScript(): string {
  const key = JSON.stringify(THEME_STORAGE_KEY);
  return `(function(){try{var p=localStorage.getItem(${key});if(p!=="light"&&p!=="dark"&&p!=="system"){p="system";}var m=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches;var r=p==="system"?(m?"dark":"light"):p;var root=document.documentElement;root.dataset.theme=r;root.dataset.themePreference=p;root.style.colorScheme=r;}catch(e){}})();`;
}
