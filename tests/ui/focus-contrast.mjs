import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../../app/globals.css", import.meta.url), "utf8");
const lightBlock = css.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1];
const darkBlock = css.match(/:root\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/)?.[1];
assert.ok(lightBlock && darkBlock, "Faltan bloques de tema claro y oscuro en globals.css");

function token(block, name) {
  const value = block.match(new RegExp("--color-" + name + ":\\s*#([0-9a-f]{6});", "i"))?.[1];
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

function checkContrast(block, foreground, background, minimum = 3) {
  const colors = [luminance(token(block, foreground)), luminance(token(block, background))];
  const ratio = (Math.max(...colors) + 0.05) / (Math.min(...colors) + 0.05);
  assert.ok(ratio >= minimum, `${foreground} sobre ${background} debe alcanzar ${minimum}:1 (actual ${ratio.toFixed(2)}:1)`);
  return ratio.toFixed(2);
}

const darkFocus = css.match(/\.bg-petrol\s+:focus-visible\s*\{[^}]*outline-color:\s*var\(--color-([\w-]+)\)/)?.[1];
assert.ok(darkFocus, "Las superficies petróleo requieren un color de foco propio");

for (const [mode, block] of [["claro", lightBlock], ["oscuro", darkBlock]]) {
  const pairs = [
    ["muted", "canvas"], ["muted", "paper"], ["muted", "subtle"], ["action-ink", "action"],
    ["mint-ink", "mint"], ["ink", "canvas"], ["ink", "paper"], ["ink", "subtle"], ["action", "mist"],
    ["petrol-ink", "petrol"], ["on-dark", "petrol"], ["on-dark", "nav"], ["success-text", "success-bg"],
    ["warning-ink", "warning-bg"], ["info-text", "info-bg"], ["error-text", "error-bg"], ["petrol-ink", "warning"],
  ];
  for (const [text, background] of pairs) {
    checkContrast(block, text, background, 4.5);
  }
  const focusCanvas = checkContrast(block, "focus", "canvas");
  const focusPetrol = checkContrast(block, darkFocus, "petrol");
  checkContrast(block, "field", "paper");
  checkContrast(block, "focus", "paper");
  console.log(`OK ${mode}: foco (${focusCanvas}:1 / ${focusPetrol}:1), texto y estados WCAG AA`);
}
