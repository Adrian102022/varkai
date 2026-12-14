import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { defaultAppearance, isColorMode, isThemeId, modes, normalizeAppearance, themes } from "../../lib/theme/theme.ts";

test("normaliza selecciones ausentes o desconocidas y conserva cada modo de Graphite", () => {
  assert.deepEqual(normalizeAppearance(null, undefined), defaultAppearance);
  assert.deepEqual(normalizeAppearance("dark", "light"), { theme: "classic", mode: "light" });
  for (const { id: theme } of themes) {
    assert.equal(isThemeId(theme), true);
    for (const { id: mode } of modes) {
      assert.equal(isColorMode(mode), true);
      assert.deepEqual(normalizeAppearance(theme, mode), { theme, mode });
    }
  }
  for (const value of [{}, ["light"], "inventado", null]) {
    assert.equal(isThemeId(value), false);
    assert.equal(isColorMode(value), false);
  }
});

test("el catálogo y los predeterminados coinciden con la base de datos", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261205213000_preferencias_apariencia.sql", import.meta.url), "utf8");
  for (const [column, entries, fallback] of [["theme_id", themes, defaultAppearance.theme], ["color_mode", modes, defaultAppearance.mode]]) {
    const allowed = sql.match(new RegExp(`check \\(${column} in \\(([^)]+)\\)\\)`))?.[1];
    assert.deepEqual(allowed?.split(", "), entries.map(({ id }) => `'${id}'`));
    assert.match(sql, new RegExp(`add column ${column} text not null default '${fallback}'`));
  }
});
