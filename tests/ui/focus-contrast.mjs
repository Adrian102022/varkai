import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");

function token(name) {
  const value = css.match(new RegExp("--color-" + name + ":\\s*#([0-9a-f]{6});", "i"))?.[1];
  assert.ok(value, "Falta el color " + name);
  return value;
}

function luminance(hex) {
  const channels = hex.match(/../g).map((pair) => {
    const value = Number.parseInt(pair, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function checkContrast(foreground, background, minimum = 3) {
  const colors = [luminance(token(foreground)), luminance(token(background))];
  const ratio = (Math.max(...colors) + 0.05) / (Math.min(...colors) + 0.05);
  assert.ok(ratio >= minimum, foreground + " sobre " + background + " debe alcanzar " + minimum + ":1");
  return ratio.toFixed(2);
}

const darkFocus = css.match(/\.bg-ink\s+:focus-visible\s*\{[^}]*outline-color:\s*var\(--color-([\w-]+)\)/)?.[1];
assert.ok(darkFocus, "Las superficies oscuras requieren un color de foco propio");
console.log("OK contraste de foco (claro / oscuro): " + checkContrast("focus", "canvas") + ":1 / " + checkContrast(darkFocus, "ink") + ":1");

for (const [text, background] of [
  ["muted", "canvas"], ["muted", "subtle"], ["paper", "action"], ["ink", "mint"],
  ["on-dark", "ink"], ["on-dark", "nav"], ["success-text", "success-bg"],
  ["warning-ink", "warning-bg"], ["info-text", "info-bg"], ["error-text", "error-bg"],
]) {
  checkContrast(text, background, 4.5);
}
checkContrast("field", "paper");
console.log("OK contraste de texto, estados y borde del campo");
