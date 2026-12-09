import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { themes } from "../../lib/theme/theme.ts";

const css = await readFile(new URL("../../app/themes.css", import.meta.url), "utf8");
const shared = css.match(/^:root \{([\s\S]*?)^}/m)?.[1];
assert.ok(shared, "Faltan los estados semánticos en themes.css");

function luminance(hex) {
  const channels = hex.match(/../g).map(pair => {
    const value = Number.parseInt(pair, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

const textPairs = [
  ...["canvas", "paper", "elevated", "subtle", "mist", "receipt"].flatMap(surface => [["ink", surface], ["muted", surface]]),
  ...["canvas", "paper", "elevated", "subtle", "mist"].map(surface => ["action", surface]),
  ["action-ink", "action"], ["action-ink", "action-hover"], ["mint-ink", "mint"],
  ["petrol-ink", "petrol"], ["petrol-ink", "warning"], ["petrol-ink", "warning-hover"],
  ["on-dark", "petrol"], ["on-dark", "nav"], ["success-text", "success-bg"],
  ["warning-ink", "warning-bg"], ["info-text", "info-bg"], ["error-text", "error-bg"],
];
const controlPairs = [
  ...["canvas", "paper", "elevated", "subtle", "mist"].flatMap(surface => [["focus", surface], ["field", surface]]),
  ["mint", "petrol"], ["mint", "nav"], ["action", "subtle"], ["error-text", "subtle"],
  ["chart-paid", "subtle"], ["error-text", "paper"],
];

for (const { id, name } of themes) {
  const block = css.match(new RegExp(`^\\[data-theme="${id}"\\][^{]*\\{([\\s\\S]*?)^}`, "m"))?.[1];
  assert.ok(block, `Faltan los colores de ${name}`);
  for (const mode of id === "graphite" ? [1] : [0, 1]) {
    const token = name => {
      const value = `${block}${shared}`.match(new RegExp(`--vark-${name}: ([^;]+);`))?.[1];
      const colors = value?.match(/#[\da-f]{6}/gi);
      assert.ok(colors, `Falta el color ${name}`);
      return luminance((colors[mode] ?? colors[0]).slice(1));
    };
    const label = `${name} ${mode ? "oscuro" : "claro"}`;
    const minimum = (pairs, threshold) => Math.min(...pairs.map(([foreground, background]) => {
      const a = token(foreground);
      const b = token(background);
      const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      assert.ok(contrast >= threshold, `${label}: ${foreground}/${background} ${contrast.toFixed(2)} < ${threshold}`);
      return contrast;
    })).toFixed(2);
    console.log(`${label}: texto ${minimum(textPairs, 4.5)}:1, controles ${minimum(controlPairs, 3)}:1`);
  }
}
