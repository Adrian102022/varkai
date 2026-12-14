// VARK Voice 2.0 · reconocimiento real con el mismo audio: Cartesia Ink-2 (streaming) e Ink-Whisper (archivo).
// Uso: node --no-warnings --env-file=.env.local scripts/benchmark/voice2-stt.mjs [--dir=build/voice2-bench] [--browser=resultados.json]
// --browser suma los resultados de Web Speech y Vosk que produce voice2-browser-stt.mjs, para puntuarlos igual.
// Solo usa frases ficticias. Nunca imprime claves ni tokens.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { readVoiceConfig } from "../../lib/voice/config.ts";
import { mintAccessToken, parseTurnMessage, transcribeRecording, turnsUrl } from "../../lib/voice/cartesia.ts";
import { pcmLevel } from "../../lib/voice/cartesia-recognition.ts";
import { silenceFor } from "../../lib/voice/endpointing.ts";
import { day, paused, spoken } from "./voice2-corpus.mjs";

const root = resolve(process.argv.find(item => item.startsWith("--dir="))?.slice(6) ?? "build/voice2-bench");
const browserFile = process.argv.find(item => item.startsWith("--browser="))?.slice(10);
// --reuse=<proveedor,...>: reutiliza resultados previos de stt-results.json para no repetir llamadas con costo.
const reuse = (process.argv.find(item => item.startsWith("--reuse="))?.slice(8) ?? "").split(",").filter(Boolean);
const previous = reuse.length && existsSync(resolve(root, "stt-results.json")) ? JSON.parse(readFileSync(resolve(root, "stt-results.json"), "utf8")).results : [];
const audio = resolve(root, "audio");
const state = readVoiceConfig(process.env);
const writeOps = new Set(["customers", "debt", "payment", "checkout"]);
const plain = value => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const { interpretWithGlmBrain } = await import("../../lib/ai/glm-brain.ts");
const offline = { status: () => ({ enabled: false, reason: "voice2_stt" }) };

function wer(reference, hypothesis) {
  const ref = plain(reference).split(" ").filter(Boolean);
  const hyp = plain(hypothesis).split(" ").filter(Boolean);
  const dp = Array.from({ length: ref.length + 1 }, (_, i) => [i, ...Array(hyp.length).fill(0)]);
  for (let j = 1; j <= hyp.length; j++) dp[0][j] = j;
  for (let i = 1; i <= ref.length; i++) for (let j = 1; j <= hyp.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1));
  }
  return ref.length ? dp[ref.length][hyp.length] / ref.length : 0;
}

/** WAV PCM 16 kHz mono → bytes de muestras (sin la cabecera RIFF). */
function pcm(file) {
  const data = readFileSync(file);
  let offset = 12;
  while (offset < data.length - 8) {
    const id = data.toString("ascii", offset, offset + 4);
    const size = data.readUInt32LE(offset + 4);
    if (id === "data") return data.subarray(offset + 8, offset + 8 + size);
    offset += 8 + size;
  }
  throw new Error("WAV sin datos: " + file);
}

/** `endpointMs`: igual que el adaptador de VARK Voice 2.0, acumula turnos y termina tras ese silencio sin voz nueva. */
async function streamInk2(file, endpointMs = 0) {
  const ticket = await mintAccessToken({ apiKey: state.config.apiKey }, "stt", 60);
  if (!ticket.ok) return { error: ticket.error };
  const samples = pcm(file);
  return new Promise(resolvePromise => {
    const socket = new WebSocket(turnsUrl(ticket.token, state.config.sttModel));
    socket.binaryType = "arraybuffer";
    let speechEnd = 0;
    let firstPartial;
    const started = performance.now();
    const texts = [];
    const finish = result => { try { socket.close(); } catch { /* cerrado */ } resolvePromise(result); };
    const timer = setTimeout(() => finish({ text: texts.join(" "), error: texts.length ? undefined : "timeout" }), 20_000);
    let endpoint;
    let lastVoiceAt = 0;
    let turnEndedAt = 0;
    // Misma regla que el adaptador: tras turn.end, termina con `endpointMs` sin voz (máximo 2.5 s extra).
    const awaitSilence = () => {
      const limit = silenceFor(texts.join(" "), endpointMs, endpointMs + 1_000);
      const quietFor = performance.now() - lastVoiceAt;
      if (quietFor >= limit || performance.now() - turnEndedAt >= limit + 2_500) deliver();
      else endpoint = setTimeout(awaitSilence, Math.max(50, limit - quietFor));
    };
    const deliver = () => {
      clearTimeout(timer);
      finish({ text: texts.join(" "), ...(speechEnd ? { endOfTurnMs: Math.round(performance.now() - speechEnd) } : { cutBeforeAudioEnd: true }),
        firstPartialMs: firstPartial === undefined ? null : Math.round(firstPartial) });
    };
    socket.onmessage = async ({ data }) => {
      const event = parseTurnMessage(typeof data === "string" ? data : Buffer.from(data).toString());
      if (event.kind === "partial" && firstPartial === undefined && event.transcript) firstPartial = performance.now() - started;
      if (event.kind === "error") { clearTimeout(timer); finish({ error: "provider_" + event.status }); }
      if (endpointMs && (event.kind === "start" || (event.kind === "partial" && event.transcript))) clearTimeout(endpoint);
      if (event.kind === "final" && endpointMs) {
        if (event.transcript) texts.push(event.transcript);
        clearTimeout(endpoint);
        turnEndedAt = performance.now();
        endpoint = setTimeout(awaitSilence, silenceFor(texts.join(" "), endpointMs, endpointMs + 1_000));
        return;
      }
      if (event.kind === "final") {
        if (event.transcript) texts.push(event.transcript);
        clearTimeout(timer);
        // Un fin de turno antes de terminar el audio significa que el proveedor cortó la frase en una pausa.
        finish({ text: texts.join(" "), ...(speechEnd ? { endOfTurnMs: Math.round(performance.now() - speechEnd) } : { cutBeforeAudioEnd: true }), firstPartialMs: firstPartial === undefined ? null : Math.round(firstPartial) });
      }
      if (event.kind !== "connected") return;
      // Audio a ritmo real (20 ms por bloque) y después 2 s de silencio para que el proveedor detecte el fin del turno.
      const chunk = 640;
      for (let at = 0; at < samples.length; at += chunk) {
        if (socket.readyState !== WebSocket.OPEN) return;
        const block = samples.subarray(at, at + chunk);
        socket.send(block);
        if (pcmLevel(block.buffer.slice(block.byteOffset, block.byteOffset + block.byteLength)) >= 0.02) lastVoiceAt = performance.now();
        await new Promise(next => setTimeout(next, 20));
      }
      speechEnd = performance.now();
      const silence = Buffer.alloc(chunk);
      for (let i = 0; i < 100 && socket.readyState === WebSocket.OPEN; i++) {
        socket.send(silence);
        await new Promise(next => setTimeout(next, 20));
      }
    };
    socket.onerror = () => { clearTimeout(timer); finish({ error: "network" }); };
  });
}

async function batchWhisper(file) {
  const started = performance.now();
  const result = await transcribeRecording({ apiKey: state.config.apiKey }, new Blob([readFileSync(file)], { type: "audio/wav" }), "voz.wav", "es");
  return result.ok ? { text: result.text, latencyMs: Math.round(performance.now() - started) } : { error: result.error };
}

async function score(row, transcript) {
  if (!transcript) return { understood: false, amountOk: row.amount ? false : null, nameOk: row.customer ? false : null };
  const { plan } = await interpretWithGlmBrain({ instruction: transcript, day, slots: {}, runtime: offline, preferDeterministic: true });
  const op = plan.kind === "intent" ? plan.intent.operation : plan.kind;
  const fields = plan.kind === "intent" ? plan.intent : {};
  const isWrite = plan.kind === "intent" && writeOps.has(op);
  const understood = row.op === "nowrite" ? !isWrite && plan.kind !== "unsupported"
    : row.op === "ask" ? !isWrite && plan.kind === "reply"
      : row.op === "write-or-ask" ? (isWrite && fields.amount === row.amount) || (!isWrite && plan.kind === "reply") : op === row.op;
  return {
    understood,
    amountOk: row.amount ? fields.amount === row.amount || (row.op === "write-or-ask" && !isWrite) : null,
    nameOk: row.customer ? plain(fields.customer).includes(row.customer) : null,
    wrongAmount: Boolean(isWrite && row.amount && fields.amount && fields.amount !== row.amount),
  };
}

const items = [
  ...spoken.map(row => ({ ...row, file: row.id + ".wav", variant: "limpio" })),
  ...spoken.map(row => ({ ...row, file: row.id + "-ruido.wav", variant: "ruido" })),
  ...paused.map(row => ({ ...row, file: row.id + ".wav", variant: "pausa" })),
];

const scoredFields = ["wer", "understood", "amountOk", "nameOk", "wrongAmount"];
const clean = row => Object.fromEntries(Object.entries(row).filter(([key]) => !scoredFields.includes(key)));
const results = previous.filter(row => reuse.includes(row.provider)).map(clean);
if (state.enabled) {
  for (const item of items) {
    const file = resolve(audio, item.file);
    if (!existsSync(file)) continue;
    if (!reuse.includes("cartesia-ink-whisper")) results.push({ provider: "cartesia-ink-whisper", id: item.id, variant: item.variant, ...await batchWhisper(file) });
    if (!reuse.includes("cartesia-ink-2")) results.push({ provider: "cartesia-ink-2", id: item.id, variant: item.variant, ...await streamInk2(file) });
    if (!reuse.includes("cartesia-ink-2 (VARK 2.0)")) results.push({ provider: "cartesia-ink-2 (VARK 2.0)", id: item.id, variant: item.variant, ...await streamInk2(file, 1_200) });
  }
}
if (browserFile) results.push(...JSON.parse(readFileSync(browserFile, "utf8")));

const byId = new Map(items.map(item => [item.id + "|" + item.variant, item]));
const providers = {};
for (const result of results) {
  const item = byId.get(result.id + "|" + result.variant);
  if (!item) continue;
  const scored = await score(item, result.text);
  Object.assign(result, { wer: result.text ? Number(wer(item.text, result.text).toFixed(3)) : 1, ...scored });
  const bucket = (providers[result.provider] ??= { runs: 0, errors: 0, wer: [], understood: 0, amount: [0, 0], name: [0, 0], wrongAmounts: 0, latency: [], endOfTurn: [], byVariant: {} });
  bucket.runs++;
  if (result.error) bucket.errors++;
  bucket.wer.push(result.wer);
  if (result.understood) bucket.understood++;
  if (result.amountOk !== null) { bucket.amount[1]++; if (result.amountOk) bucket.amount[0]++; }
  if (result.nameOk !== null) { bucket.name[1]++; if (result.nameOk) bucket.name[0]++; }
  if (result.wrongAmount) bucket.wrongAmounts++;
  if (result.latencyMs !== undefined) bucket.latency.push(result.latencyMs);
  if (result.endOfTurnMs !== undefined) bucket.endOfTurn.push(result.endOfTurnMs);
  if (result.cutBeforeAudioEnd) bucket.cut = (bucket.cut ?? 0) + 1;
  const variant = (bucket.byVariant[result.variant] ??= { runs: 0, understood: 0, wer: [] });
  variant.runs++; variant.wer.push(result.wer); if (result.understood) variant.understood++;
}
const mean = list => list.length ? Number((list.reduce((a, b) => a + b, 0) / list.length).toFixed(3)) : null;
const median = list => list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : null;
const pct = ([hits, total]) => total ? Number((100 * hits / total).toFixed(1)) : null;
const summary = Object.fromEntries(Object.entries(providers).map(([name, b]) => [name, {
  runs: b.runs, errors: b.errors, meanWer: mean(b.wer), intentUnderstood: Number((100 * b.understood / b.runs).toFixed(1)),
  amountExact: pct(b.amount), nameExact: pct(b.name), wrongAmountsPrepared: b.wrongAmounts,
  medianRequestMs: median(b.latency), medianEndOfTurnMs: median(b.endOfTurn), cutAtPause: b.cut ?? 0,
  byVariant: Object.fromEntries(Object.entries(b.byVariant).map(([key, v]) => [key, { runs: v.runs, meanWer: mean(v.wer), understood: Number((100 * v.understood / v.runs).toFixed(1)) }])),
}]));
writeFileSync(resolve(root, "stt-results.json"), JSON.stringify({ date: new Date().toISOString(), summary, results }, null, 2));
console.log(JSON.stringify(summary, null, 2));
