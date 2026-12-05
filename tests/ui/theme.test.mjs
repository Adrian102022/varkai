import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import {
  isThemePreference,
  normalizeThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  themeBootScript,
} from "../../lib/theme/theme.ts";

test("normaliza y resuelve preferencias de tema Claro, Oscuro y Automático", () => {
  assert.equal(isThemePreference("light"), true);
  assert.equal(isThemePreference("dark"), true);
  assert.equal(isThemePreference("system"), true);
  assert.equal(isThemePreference("sepia"), false);

  assert.equal(normalizeThemePreference("dark"), "dark");
  assert.equal(normalizeThemePreference("unexpected"), "system");
  assert.equal(normalizeThemePreference(null), "system");

  assert.equal(resolveTheme("light", true), "light");
  assert.equal(resolveTheme("dark", false), "dark");
  assert.equal(resolveTheme("system", false), "light");
  assert.equal(resolveTheme("system", true), "dark");
});

test("el script previo a hidratación aplica tema sin flash inicial según almacenamiento o sistema", () => {
  const script = themeBootScript();
  const root = { dataset: {}, style: {} };
  runInNewContext(script, {
    localStorage: { getItem: key => (key === THEME_STORAGE_KEY ? "dark" : null) },
    window: { matchMedia: () => ({ matches: false }) },
    document: { documentElement: root },
  });
  assert.equal(root.dataset.theme, "dark");
  assert.equal(root.dataset.themePreference, "dark");
  assert.equal(root.style.colorScheme, "dark");

  const systemRoot = { dataset: {}, style: {} };
  runInNewContext(script, {
    localStorage: { getItem: () => null },
    window: { matchMedia: () => ({ matches: true }) },
    document: { documentElement: systemRoot },
  });
  assert.equal(systemRoot.dataset.theme, "dark");
  assert.equal(systemRoot.dataset.themePreference, "system");
  assert.equal(systemRoot.style.colorScheme, "dark");
});

test("root layout usa suppressHydrationWarning y el selector de tema vive en preferencias", () => {
  const layout = readFileSync(new URL("../../app/layout.tsx", import.meta.url), "utf8");
  const preferences = readFileSync(new URL("../../app/app/preferencias/page.tsx", import.meta.url), "utf8");
  assert.match(layout, /suppressHydrationWarning/);
  assert.match(layout, /themeBootScript/);
  assert.match(layout, /ThemeProvider/);
  assert.match(preferences, /ThemeSelector/);
});
