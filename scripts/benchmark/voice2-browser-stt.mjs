// VARK Voice 2.0 · Vosk (local, en Chrome) con el mismo audio del benchmark que Cartesia.
// Uso: node --no-warnings scripts/benchmark/voice2-browser-stt.mjs --dir=build/voice2-bench [--playwright=<ruta>]
// El modelo de producción (verificado por SHA-256) reconoce el mismo PCM dentro del navegador.
// Web Speech no se mide aquí: con el micrófono simulado de Chrome (--use-file-for-fake-audio-capture) el servicio
// detecta voz (speechstart) pero no devuelve texto, así que su medición requiere un micrófono real (ver docs/VARK_VOICE_2.md).
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { paused, spoken } from "./voice2-corpus.mjs";

const arg = name => process.argv.find(item => item.startsWith("--" + name + "="))?.split("=").slice(1).join("=");
const root = resolve(arg("dir") ?? "build/voice2-bench");
const after = resolve(new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const playwrightPath = arg("playwright") ?? "C:/Users/adria/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs";
const only = arg("only");
const { chromium } = await import(pathToFileURL(playwrightPath).href);

const modelUrl = "https://huggingface.co/Andesprit/vosk-small/resolve/4d38d0a236510fb9877d125f2d79e7e6d8edd4a5/vosk-model-small-es-0.42.tar.gz";
const modelSha = "357867a8d602f1ce7f605c8ccafadf42ab441e5b34c6b55ba3c65cdad2c28fa2";
const modelFile = resolve(root, "vosk-model-small-es-0.42.tar.gz");
if (!existsSync(modelFile)) writeFileSync(modelFile, Buffer.from(await (await fetch(modelUrl)).arrayBuffer()));
if (createHash("sha256").update(readFileSync(modelFile)).digest("hex") !== modelSha) throw new Error("El modelo Vosk no coincide con el de producción.");

const assets = {
  "/vosk.js": ["text/javascript", readFileSync(resolve(after, "../../../node_modules/vosk-browser/dist/vosk.js"))],
  "/": ["text/html", "<!doctype html><meta charset=utf-8><title>VARK Voice benchmark</title><p>VARK Voice 2.0 · benchmark</p>"],
};
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (path === "/model.tar.gz") { response.writeHead(200, { "content-type": "application/gzip" }); response.end(readFileSync(modelFile)); return; }
  if (path.startsWith("/audio/")) { response.writeHead(200, { "content-type": "audio/wav" }); response.end(readFileSync(resolve(root, "audio", path.slice(7)))); return; }
  const asset = assets[path];
  if (!asset) { response.writeHead(404); response.end(); return; }
  response.writeHead(200, { "content-type": asset[0] });
  response.end(asset[1]);
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const origin = "http://localhost:" + server.address().port;

const items = [
  ...spoken.map(row => ({ id: row.id, variant: "limpio", file: row.id + ".wav" })),
  ...spoken.map(row => ({ id: row.id, variant: "ruido", file: row.id + "-ruido.wav" })),
  ...paused.map(row => ({ id: row.id, variant: "pausa", file: row.id + ".wav" })),
].filter(item => !only || item.variant === only);

const results = [];

// ---------- Vosk: un navegador, el modelo se carga una vez ----------
{
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.goto(origin + "/");
    await page.addScriptTag({ url: "/vosk.js" });
    const loadMs = await page.evaluate(async () => {
      const started = performance.now();
      window.voskModel = await window.Vosk.createModel("/model.tar.gz");
      return Math.round(performance.now() - started);
    });
    for (const item of items) {
      const outcome = await page.evaluate(async file => {
        const bytes = new DataView(await (await fetch("/audio/" + file)).arrayBuffer());
        const samples = new Float32Array((bytes.byteLength - 44) / 2);
        for (let i = 0; i < samples.length; i++) samples[i] = bytes.getInt16(44 + i * 2, true) / 32768;
        const recognizer = new window.voskModel.KaldiRecognizer(16000);
        const parts = [];
        const started = performance.now();
        return new Promise(done => {
          recognizer.on("result", event => { if (event.result.text) parts.push(event.result.text); });
          for (let at = 0; at < samples.length; at += 4000) recognizer.acceptWaveformFloat(samples.subarray(at, at + 4000), 16000);
          // Igual que en producción: el turno se consolida al detener la captura.
          setTimeout(() => {
            recognizer.retrieveFinalResult();
            setTimeout(() => { recognizer.remove(); done({ text: parts.join(" "), latencyMs: Math.round(performance.now() - started) }); }, 1500);
          }, 200);
        });
      }, item.file);
      results.push({ provider: "vosk (local)", id: item.id, variant: item.variant, ...outcome });
    }
    results.push({ provider: "vosk (local)", id: "_carga", variant: "modelo", text: "", modelLoadMs: loadMs });
  } finally {
    await browser.close();
  }
}

server.close();
const out = resolve(root, "browser-stt.json");
writeFileSync(out, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ out, runs: results.length, errors: results.filter(row => row.error).length }));
