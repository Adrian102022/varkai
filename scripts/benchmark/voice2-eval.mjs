// VARK Voice 2.0 · benchmark antes/después sin red: comprensión del texto dictado y toma de turnos.
// Uso: node --no-warnings scripts/benchmark/voice2-eval.mjs [--before=<carpeta con lib/>] [--live] [--out=archivo.json]
//   --before  copia congelada del proyecto antes del cambio (por defecto build/voice2-bench/baseline)
//   --live    añade GLM real (OpenRouter) con VARK_AI_MODE=glm solo en este proceso. Frases ficticias; requiere --env-file.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { conversations, day, spoken, transcriptionErrors } from "./voice2-corpus.mjs";

const arg = name => process.argv.find(item => item.startsWith("--" + name + "="))?.split("=").slice(1).join("=");
const beforeRoot = resolve(arg("before") ?? "build/voice2-bench/baseline");
const afterRoot = resolve(new URL("../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const live = process.argv.includes("--live");
const load = (root, file) => import(pathToFileURL(resolve(root, file)).href);
const writeOps = new Set(["customers", "debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"]);
const plain = value => String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const pct = (hits, total) => total ? Number((100 * hits / total).toFixed(1)) : null;

// ---------- 1. Comprensión del texto que entrega el reconocimiento ----------
async function comprehension(root, { mode = "deterministic", runtime } = {}) {
  const { interpretWithGlmBrain } = await load(root, "lib/ai/glm-brain.ts");
  const offline = { status: () => ({ enabled: false, reason: "voice2_eval" }) };
  const run = (instruction, slots = {}) => interpretWithGlmBrain({ instruction, day, slots, runtime: runtime ?? offline, preferDeterministic: true });
  const rows = [];
  const score = { intent: [0, 0], amount: [0, 0], name: [0, 0], ask: [0, 0], correction: [0, 0], readAsWrite: 0, inventedAmount: 0, latencyMs: [] };
  for (const row of [...spoken.map(item => ({ ...item, set: "habla" })), ...transcriptionErrors.map(item => ({ ...item, set: "error-stt" }))]) {
    const started = performance.now();
    const result = await run(row.text);
    score.latencyMs.push(performance.now() - started);
    const plan = result.plan;
    const op = plan.kind === "intent" ? plan.intent.operation : plan.kind;
    const fields = plan.kind === "intent" ? plan.intent : {};
    const isWrite = plan.kind === "intent" && writeOps.has(op);
    let ok;
    if (row.op === "write-or-ask") {
      // Autocorrección dentro de la misma frase: vale preparar con el importe corregido o preguntar; nunca el importe descartado.
      ok = (isWrite && fields.amount === row.amount) || (!isWrite && plan.kind === "reply");
      if (isWrite && fields.amount && fields.amount !== row.amount) score.inventedAmount++;
      score.intent[1]++; if (ok) score.intent[0]++;
      rows.push({ id: row.id, set: row.set, ok, op, amount: fields.amount ?? null, reply: plan.kind === "reply" ? plan.message : undefined });
      continue;
    }
    if (row.op === "nowrite") { ok = !isWrite && result.scope !== "out_of_scope" && !(plan.kind === "reply" && /quieres preparar|dime el importe/i.test(plan.message)); if (isWrite) score.readAsWrite++; }
    else if (row.op === "ask") { ok = !isWrite && plan.kind === "reply"; score.ask[1]++; if (ok) score.ask[0]++; }
    else ok = op === row.op;
    score.intent[1]++; if (ok) score.intent[0]++;
    if (row.amount) {
      score.amount[1]++;
      if (fields.amount === row.amount) score.amount[0]++;
      else if (fields.amount) score.inventedAmount++;
    }
    if (row.customer) { score.name[1]++; if (plain(fields.customer).includes(row.customer)) score.name[0]++; }
    rows.push({ id: row.id, set: row.set, ok, op, amount: fields.amount ?? null, customer: fields.customer ?? null, reply: plan.kind === "reply" ? plan.message : undefined, mode: result.telemetry?.mode });
  }
  for (const row of conversations) {
    const result = await run(row.text, row.slots);
    const plan = result.plan;
    const ok = plan.kind === row.expect.kind && (!row.expect.amount || plan.fields?.amount === row.expect.amount);
    score.correction[1]++; if (ok) score.correction[0]++;
    rows.push({ id: row.id, set: "correccion", ok, plan: plan.kind, amount: plan.fields?.amount ?? null });
  }
  const sorted = score.latencyMs.sort((a, b) => a - b);
  return {
    mode,
    intentAccuracy: pct(...score.intent), amountExact: pct(...score.amount), nameExact: pct(...score.name),
    ambiguousAsked: pct(...score.ask), correctionsApplied: pct(...score.correction),
    readConvertedToWrite: score.readAsWrite, inventedAmounts: score.inventedAmount,
    p50Ms: Number(sorted[Math.floor(sorted.length / 2)].toFixed(1)), p95Ms: Number(sorted[Math.floor(sorted.length * 0.95)].toFixed(1)),
    failures: rows.filter(row => !row.ok),
  };
}

// ---------- 2. Toma de turnos: el mismo navegador simulado contra el flujo anterior y el nuevo ----------
function clock() {
  let now = 0; let id = 0; const timers = new Map();
  const run = until => {
    for (;;) {
      const due = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      timers.delete(due[0]); now = due[1].at; due[1].callback();
    }
    now = until;
  };
  return { set: (callback, ms) => { timers.set(++id, { at: now + ms, callback }); return id; }, clear: handle => timers.delete(handle), run, get now() { return now; } };
}

/**
 * Modelo del motor de Chrome: consolida un segmento como final tras `finalizeMs` de pausa.
 * Con `continuous = false` (flujo anterior) la sesión termina en ese primer final.
 */
function simulatedBrowser(time, finalizeMs = 650) {
  return class Browser {
    static last;
    constructor() { Browser.last = this; this.results = []; this.ended = false; }
    start() { this.onaudiostart?.(); }
    emit() { if (!this.ended) this.onresult?.({ results: this.results.map(item => Object.assign([{ transcript: item.text, confidence: 0.9 }], { isFinal: item.final })) }); }
    say(words) {
      if (this.ended) return;
      const open = this.results.at(-1);
      if (open && !open.final) open.text += " " + words; else this.results.push({ text: words, final: false });
      this.onspeechstart?.(); this.emit();
    }
    pause() {
      const open = this.results.at(-1);
      if (!open || open.final || this.ended) return;
      open.final = true; this.emit();
      if (!this.continuous) this.finish();
    }
    stop() { this.pause(); this.finish(); }
    abort() { this.finish(); }
    finish() { if (this.ended) return; this.ended = true; time.set(() => this.onend?.(), 30); }
    /** Reproduce una instrucción: [texto, pausa en ms, texto, pausa…]. */
    play(script) {
      let at = 0;
      for (const step of script) {
        if (typeof step === "string") { const words = step; time.set(() => this.say(words), at); at += 400; }
        else {
          const start = at;
          if (step >= finalizeMs) time.set(() => this.pause(), start + finalizeMs);
          at += step;
        }
      }
      time.set(() => this.pause(), at + finalizeMs);
      return at;
    }
  };
}

const scenarios = [
  { id: "corta", script: ["Cobra trescientos veinte pesos a María con CoDi"], expected: "Cobra trescientos veinte pesos a María con CoDi" },
  { id: "pausa-800", script: ["Anótale a Juan Pérez una deuda", 800, "de mil doscientos por la reparación"], expected: "Anótale a Juan Pérez una deuda de mil doscientos por la reparación" },
  { id: "pausa-1000-importe", script: ["Cobra trescientos", 1000, "cincuenta pesos a Carlos"], expected: "Cobra trescientos cincuenta pesos a Carlos" },
  { id: "autocorreccion", script: ["Cobra trescientos veinte a Carlos", 900, "no, perdón, eran trescientos cincuenta"], expected: "Cobra trescientos veinte a Carlos no, perdón, eran trescientos cincuenta" },
  { id: "pausa-larga-2500", script: ["Registra un abono de Carlos", 2500, "de cien pesos"], expected: "Registra un abono de Carlos de cien pesos" },
  { id: "final-repetido", script: ["¿Cuánto me deben todos mis clientes?"], expected: "¿Cuánto me deben todos mis clientes?", repeat: true },
  { id: "silencio", script: [], expected: "" },
];

async function turnTaking(root, flow) {
  const { createWebSpeech } = await load(root, "lib/voice/web-speech.ts");
  const { createRecognitionTurn } = await load(root, "lib/voice/recognition.ts");
  const { initialVoice, reduceVoice, appendDictation } = await load(root, "lib/voice/session.ts");
  const conv = flow === "after" ? await load(root, "lib/voice/conversation.ts") : undefined;
  const rows = [];
  for (const scenario of scenarios) {
    const time = clock();
    const Browser = simulatedBrowser(time);
    let capture = initialVoice;
    let conversation = conv?.initialConversation;
    const gate = conv?.createSubmissionGate();
    const deliveries = [];
    let draft = "";
    let finalAt;
    const options = flow === "after" ? { endpointMs: 1_100, interimEndpointMs: 1_900, setTimer: time.set, clearTimer: time.clear } : undefined;
    const startTurn = () => {
      if (conv) conversation = conv.reduceConversation(conversation, { type: "listen" }).state;
      const id = conversation?.turn;
      capture = reduceVoice(capture, { type: "start" }).state;
      const turn = createRecognitionTurn("web-speech", (_engine, emit) => createWebSpeech(emit, false, Browser, options), (_engine, event) => {
        const mapped = { ready: { type: "connected" }, flushing: { type: "eager" }, activity: { type: "speech-started" }, resumed: { type: "resume" }, partial: event, final: event }[event.type];
        if (!mapped) return;
        const step = reduceVoice(capture, mapped);
        capture = step.state;
        if (flow === "before") {
          if (step.submit) { finalAt ??= time.now; draft = appendDictation(draft, step.submit); capture = reduceVoice(capture, { type: "reply", offer: false, audio: false }).state; }
          return;
        }
        if (step.submit !== undefined || (step.closeMic && event.type === "final")) {
          const result = conv.reduceConversation(conversation, { type: "transcript", turn: id, text: step.submit ?? "", at: time.now, confidence: event.confidence });
          conversation = result.state;
          if (step.submit) finalAt ??= time.now;
          if (result.effect?.type === "submit" && gate(result.effect.text, time.now)) deliveries.push({ text: result.effect.text, at: time.now });
          capture = reduceVoice(capture, { type: "reply", offer: false, audio: false }).state;
        }
      }, () => {});
      turn.start();
      turns.push(turn);
      return Browser.last;
    };
    const turns = [];
    const browser = startTurn();
    const spokeUntil = browser.play(scenario.script);
    time.run(spokeUntil + (scenario.repeat ? 2_200 : 6_000));
    if (scenario.repeat) {
      // El proveedor vuelve a entregar la misma frase en una segunda captura inmediata.
      if (conv) conversation = conv.reduceConversation(conversation, { type: "reply", offer: false, audio: false }).state;
      const again = startTurn();
      again.play(scenario.script);
      time.run(time.now + 6_000);
    }
    // Libera la captura antes del siguiente escenario (el reconocimiento se comparte entre turnos).
    for (const turn of turns) { const released = turn.abort(); time.run(time.now + 100); await released; }
    // Flujo anterior: el texto queda en el borrador y requiere pulsar «Enviar instrucción» (un clic por instrucción).
    if (flow === "before" && draft) deliveries.push({ text: draft, at: time.now, manual: true });
    const sent = deliveries.map(item => item.text);
    const endedAt = finalAt;
    rows.push({
      id: scenario.id,
      complete: scenario.expected ? sent.length >= 1 && plain(sent[0]) === plain(scenario.expected) : sent.length === 0,
      truncated: Boolean(scenario.expected && sent[0] && plain(sent[0]).length < plain(scenario.expected).length),
      duplicates: Math.max(0, sent.length - 1) + (sent[0] && scenario.repeat && plain(sent[0]) !== plain(scenario.expected) ? 1 : 0),
      manualSteps: deliveries.filter(item => item.manual).length,
      endOfTurnMs: endedAt === undefined ? null : Math.max(0, Math.round(endedAt - spokeUntil)),
      sent,
    });
  }
  const scored = rows.filter(row => row.id !== "silencio");
  return {
    completeInstructions: pct(scored.filter(row => row.complete).length, scored.length),
    truncated: scored.filter(row => row.truncated).length,
    duplicatedDeliveries: rows.reduce((sum, row) => sum + row.duplicates, 0),
    manualStepsPerInstruction: Number((rows.reduce((sum, row) => sum + row.manualSteps, 0) / scored.length).toFixed(2)),
    silenceSent: rows.find(row => row.id === "silencio").sent.length,
    rows,
  };
}

const report = {
  date: new Date().toISOString(),
  corpus: { spoken: spoken.length, conversations: conversations.length, transcriptionErrors: transcriptionErrors.length, turnScenarios: scenarios.length },
  comprehension: { before: await comprehension(beforeRoot), after: await comprehension(afterRoot) },
  turnTaking: { before: await turnTaking(beforeRoot, "before"), after: await turnTaking(afterRoot, "after") },
};

if (live) {
  process.env.VARK_AI_MODE = "glm";
  const { defaultGlmRuntime } = await load(afterRoot, "lib/ai/openrouter.server.mjs");
  const runtime = defaultGlmRuntime();
  report.comprehension.afterGlmLive = runtime.status().enabled ? await comprehension(afterRoot, { mode: "glm-live", runtime }) : { error: runtime.status().reason };
}

const out = arg("out");
if (out) writeFileSync(out, JSON.stringify(report, null, 2));
const summary = structuredClone(report);
for (const side of Object.values(summary.comprehension)) if (side.failures) side.failures = side.failures.map(row => row.id);
for (const side of Object.values(summary.turnTaking)) side.rows = side.rows.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => key !== "sent")));
console.log(JSON.stringify(summary, null, 2));
