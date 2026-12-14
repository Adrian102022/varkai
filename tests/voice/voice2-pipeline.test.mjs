// VARK Voice 2.0 · de la captura a GLM. Navegador, micrófono y GLM simulados; ninguna llamada de red.
import assert from "node:assert/strict";
import test from "node:test";
import { createMicrophone } from "../../lib/voice/audio-engine.ts";
import { createSubmissionGate, initialConversation, reduceConversation } from "../../lib/voice/conversation.ts";
import { createRecognitionTurn } from "../../lib/voice/recognition.ts";
import { initialVoice, reduceVoice } from "../../lib/voice/session.ts";
import { createWebSpeech, readResults } from "../../lib/voice/web-speech.ts";

function clock() {
  let now = 0;
  let id = 0;
  const timers = new Map();
  return {
    setTimer: (callback, ms) => { timers.set(++id, { at: now + ms, callback }); return id; },
    clearTimer: handle => timers.delete(handle),
    now: () => now,
    advance(ms) {
      now += ms;
      for (const [key, timer] of [...timers].sort((a, b) => a[1].at - b[1].at)) {
        if (timer.at <= now && timers.has(key)) { timers.delete(key); timer.callback(); }
      }
    },
  };
}

class ContinuousSpeech {
  static current;
  constructor() { ContinuousSpeech.current = this; this.results = []; this.stops = 0; }
  start() { this.onaudiostart(); }
  stop() { this.stops++; queueMicrotask(() => this.onend?.()); }
  abort() { this.aborted = true; }
  /** El navegador reenvía la lista completa en cada evento: finales consolidados más el parcial vigente. */
  say(text, { final = false, confidence = 0.92 } = {}) {
    const last = this.results.at(-1);
    if (last && !last.isFinal) this.results.pop();
    this.results.push(Object.assign([{ transcript: text, confidence }], { isFinal: final }));
    this.onresult({ results: this.results });
  }
}

const tick = () => new Promise(resolve => setImmediate(resolve));

test("una pausa breve a mitad de una instrucción larga no corta la frase; el turno cierra tras el silencio", async () => {
  const time = clock();
  const events = [];
  const engine = createWebSpeech(event => events.push(event), false, ContinuousSpeech,
    { endpointMs: 1_100, interimEndpointMs: 1_900, setTimer: time.setTimer, clearTimer: time.clearTimer });
  engine.start();
  const browser = ContinuousSpeech.current;
  assert.equal(browser.continuous, true);
  browser.say("Cobra trescientos");
  time.advance(900);
  browser.say("Cobra trescientos", { final: true });
  time.advance(800); // pausa para pensar: todavía no hay fin de turno
  browser.say("cincuenta pesos a María");
  time.advance(1_500);
  browser.say("cincuenta pesos a María con CoDi", { final: true });
  assert.equal(events.filter(event => event.type === "final").length, 0);
  time.advance(1_100);
  assert.equal(browser.stops, 1);
  await tick();
  const finals = events.filter(event => event.type === "final");
  assert.deepEqual(finals, [{ type: "final", text: "Cobra trescientos cincuenta pesos a María con CoDi", confidence: 0.92 }]);
  // Un onend o un error tardío no entregan la misma instrucción otra vez.
  browser.onend();
  browser.onerror({ error: "no-speech" });
  assert.equal(events.filter(event => event.type === "final").length, 1);
  assert.equal(events.filter(event => event.type === "partial").length > 0, true);
});

test("terminar a mano entrega lo dicho; sin voz se entrega un final vacío y la confianza se informa", async () => {
  const time = clock();
  const events = [];
  const engine = createWebSpeech(event => events.push(event), false, ContinuousSpeech, { endpointMs: 1_000, setTimer: time.setTimer, clearTimer: time.clearTimer });
  engine.start();
  ContinuousSpeech.current.say("Registra un abono de cien pesos de Carlos");
  engine.stop();
  await tick();
  assert.deepEqual(events.at(-1), { type: "final", text: "Registra un abono de cien pesos de Carlos" });

  const silent = [];
  createWebSpeech(event => silent.push(event), false, ContinuousSpeech, { endpointMs: 1_000, setTimer: time.setTimer, clearTimer: time.clearTimer }).start();
  ContinuousSpeech.current.onerror({ error: "no-speech" });
  ContinuousSpeech.current.onend();
  assert.deepEqual(silent.filter(event => event.type === "final"), [{ type: "final", text: "" }]);
  assert.deepEqual(readResults([Object.assign([{ transcript: "hola", confidence: 0.4 }], { isFinal: true }),
    Object.assign([{ transcript: "qué tal" }], { isFinal: false })]), { finalText: "hola", visible: "hola qué tal", pending: true, confidence: 0.4 });
});

test("si el micrófono se desconecta o se revoca el permiso a mitad del turno, la captura lo informa", async () => {
  const listeners = {};
  const track = { stop() {}, addEventListener: (name, callback) => { listeners[name] = callback; } };
  let lost = 0;
  const mic = createMicrophone({ attach() {}, releaseTurn() {} }, 16_000, async () => ({ getTracks: () => [track] }), () => lost++);
  await mic.open();
  listeners.ended();
  assert.equal(lost, 1);
  mic.close();
  listeners.ended();
  assert.equal(lost, 1);
});

/** Misma composición que `useVarkVoice`: captura → máquina de captura → conversación → envío con barrera de duplicados. */
function voicePipeline(submit) {
  let capture = initialVoice;
  let conversation = initialConversation;
  const gate = createSubmissionGate();
  const converse = event => {
    const result = reduceConversation(conversation, event);
    conversation = result.state;
    if (result.effect?.type === "submit" && gate(result.effect.text, Date.now())) submit(result.effect.text);
    return result;
  };
  const listen = () => {
    converse({ type: "listen" });
    const id = conversation.turn;
    capture = reduceVoice(capture, { type: "start" }).state;
    let confidence;
    const turn = createRecognitionTurn("web-speech", (_engine, emit) => createWebSpeech(emit, false, ContinuousSpeech, { endpointMs: 5 }),
      (_engine, event) => {
        if (event.type === "final") confidence = event.confidence;
        const mapped = { ready: { type: "connected" }, flushing: { type: "eager" }, activity: { type: "speech-started" }, resumed: { type: "resume" },
          partial: event, final: event, error: { type: "failure", message: "error" } }[event.type];
        if (!mapped) return;
        const step = reduceVoice(capture, mapped);
        capture = step.state;
        if (step.submit !== undefined || (step.closeMic && event.type === "final")) {
          converse({ type: "transcript", turn: id, text: step.submit ?? "", at: Date.now(), confidence });
          capture = reduceVoice(capture, { type: "reply", offer: false, audio: false }).state;
        }
      }, () => {});
    turn.start();
    return { turn, browser: ContinuousSpeech.current };
  };
  return { listen, converse, get conversation() { return conversation; } };
}

test("una instrucción dictada llega a GLM una sola vez y sin intervención manual", async () => {
  const previousMode = process.env.VARK_AI_MODE;
  process.env.VARK_AI_MODE = "glm";
  try {
    const { interpretWithGlmBrain } = await import("../../lib/ai/glm-brain.ts");
    const calls = [];
    const runtime = {
      status: () => ({ enabled: true }),
      async completeStructured({ messages }) {
        calls.push(messages.at(-1).content);
        return { data: { action: "tool", operation: "receivables", help: null, choiceIndex: null, customer: null, amount: null, allocation: null,
          concept: null, debtConcept: null, due: null, method: null, reference: null, period: null, lastWeek: null, composed: null, debtOnly: null,
          agreementCount: null, frequency: null }, telemetry: { ms: 12 } };
      },
    };
    const sent = [];
    const plans = [];
    const pipeline = voicePipeline(text => {
      sent.push(text);
      plans.push(interpretWithGlmBrain({ instruction: text, day: "2026-12-14", slots: {}, runtime, preferDeterministic: true }));
    });
    const { browser } = pipeline.listen();
    await tick();
    const spoken = "Oye, ¿me haces favor de ver cuánta lana me deben entre todos?";
    browser.say("Oye, ¿me haces favor");
    browser.say(spoken, { final: true });
    browser.onresult({ results: browser.results }); // el navegador reenvía el mismo resultado final
    await new Promise(resolve => setTimeout(resolve, 20));
    browser.onend();
    browser.onerror({ error: "aborted" });
    // Una segunda captura que entrega la misma frase dentro de la ventana tampoco crea otro turno.
    pipeline.converse({ type: "reply", offer: false, audio: false });
    const second = pipeline.listen();
    await tick();
    second.browser.say(spoken, { final: true });
    await new Promise(resolve => setTimeout(resolve, 20));
    const decided = await Promise.all(plans);

    assert.deepEqual(sent, [spoken]);
    assert.equal(calls.length, 1, "GLM recibió el dictado una sola vez");
    assert.ok(calls[0].includes("cuánta lana me deben entre todos"), "GLM recibe la transcripción final, no un parcial");
    assert.equal(decided[0].telemetry.mode, "glm");
    assert.equal(decided[0].plan.kind, "intent");
    assert.equal(decided[0].plan.intent.operation, "receivables");
  } finally {
    if (previousMode === undefined) delete process.env.VARK_AI_MODE;
    else process.env.VARK_AI_MODE = previousMode;
  }
});

test("las autocorrecciones habladas actualizan el importe de la misma propuesta y las dudosas preguntan", async () => {
  const { interpretWithGlmBrain } = await import("../../lib/ai/glm-brain.ts");
  const offline = { status: () => ({ enabled: false, reason: "test" }) };
  const review = { review: { operation: "checkout", customer: "Carlos", amount: "320.00" } };
  const plan = async text => (await interpretWithGlmBrain({ instruction: text, day: "2026-12-14", slots: review, runtime: offline, preferDeterministic: true })).plan;
  for (const text of ["Mejor 350", "Cancela, me equivoqué, eran trescientos cincuenta", "no, perdón, que sean 350", "eran 350, no 320"]) {
    assert.deepEqual(await plan(text), { kind: "clarify", fields: { amount: "350.00" } }, text);
  }
  for (const text of ["no, eran 350 para María", "perdón, eran 350 pesos de mantenimiento"]) {
    const result = await plan(text);
    assert.equal(result.kind, "reply", text);
    assert.match(result.message, /Qué dato cambio/);
  }
  assert.deepEqual(await plan("cancela"), { kind: "cancel" });
  // Sin importe previo no es una corrección: completa los campos del borrador.
  const pending = { pending: { operation: "checkout", customer: "Juan" } };
  const filled = (await interpretWithGlmBrain({ instruction: "Son 350 pesos por reparación", day: "2026-12-14", slots: pending, runtime: offline, preferDeterministic: true })).plan;
  assert.equal(filled.kind, "clarify");
  assert.equal(filled.fields.amount, "350.00");
});

test("Cartesia Ink-2 no corta la instrucción en una pausa: acumula turnos hasta el silencio real", async () => {
  const { createCartesiaRecognition } = await import("../../lib/voice/cartesia-recognition.ts");
  const time = clock();
  let onmessage;
  const port = {};
  const pool = { prepare: async () => ({ context: {} }), attach: () => ({ analyser: {}, node: { port } }), releaseTurn() {} };
  const track = { stop() {} };
  class Socket {
    static OPEN = 1;
    static current;
    readyState = 1;
    constructor() { Socket.current = this; }
    send() {}
    close() { this.closed = true; }
    set onmessage(handler) { onmessage = handler; }
    emit(type, transcript) { onmessage({ data: JSON.stringify({ type, turn_id: "t", transcript }) }); }
  }
  const events = [];
  const recognizer = createCartesiaRecognition(event => events.push(event), pool, {
    authorize: async () => ({ url: "ws://fixture.invalid", reservation: "fixture", maxSeconds: 15, sampleRate: 16000 }),
    settle: async () => {},
    endpointMs: 1_200, setTimer: time.setTimer, clearTimer: time.clearTimer, now: time.now,
  }, async () => ({ getTracks: () => [track] }), Socket, async () => "granted");
  await recognizer.start();
  const socket = Socket.current;
  socket.emit("connected");
  socket.emit("turn.start");
  socket.emit("turn.end", "Cobra trescientos");
  time.advance(900); // pausa para pensar
  socket.emit("turn.start");
  socket.emit("turn.update", "cincuenta pesos");
  time.advance(1_500);
  socket.emit("turn.end", "cincuenta pesos a Carlos con CoDi.");
  assert.equal(events.filter(event => event.type === "final").length, 0);
  time.advance(1_200);
  assert.deepEqual(events.filter(event => event.type === "final"), [{ type: "final", text: "Cobra trescientos cincuenta pesos a Carlos con CoDi." }]);
  assert.ok(events.some(event => event.type === "partial" && event.text === "Cobra trescientos cincuenta pesos"));
  recognizer.abort();

  // La voz vuelve antes de que Ink-2 abra el turno siguiente: el nivel del micrófono sostiene la espera.
  const late = [];
  const second = createCartesiaRecognition(event => late.push(event), pool, {
    authorize: async () => ({ url: "ws://fixture.invalid", reservation: "fixture", maxSeconds: 15, sampleRate: 16000 }),
    settle: async () => {}, endpointMs: 1_200, setTimer: time.setTimer, clearTimer: time.clearTimer, now: time.now,
  }, async () => ({ getTracks: () => [track] }), Socket, async () => "granted");
  await second.start();
  Socket.current.emit("connected");
  const voiced = new Int16Array(320).fill(8_000).buffer;
  const quiet = new Int16Array(320).buffer;
  Socket.current.emit("turn.end", "Cobra trescientos");
  time.advance(700);
  port.onmessage({ data: voiced });
  time.advance(600); // 1.3 s después del turn.end, pero solo 0.6 s sin voz
  assert.equal(late.filter(event => event.type === "final").length, 0);
  port.onmessage({ data: quiet });
  time.advance(1_200);
  // «Cobra trescientos» queda abierta: con 1.2 s de silencio todavía espera (hasta 2.2 s).
  assert.equal(late.filter(event => event.type === "final").length, 0);
  time.advance(1_000);
  assert.equal(late.filter(event => event.type === "final").length, 1);
  second.abort();
});

test("una frase que queda abierta espera más silencio antes de cerrar el turno", async () => {
  const { soundsUnfinished, silenceFor, endpointMs, openEndpointMs } = await import("../../lib/voice/endpointing.ts");
  for (const open of ["Cobra trescientos", "Registra un abono de", "cobra 300", "doscientos cincuenta y", "Anótale a"]) {
    assert.equal(soundsUnfinished(open), true, open);
    assert.equal(silenceFor(open), openEndpointMs);
  }
  for (const closed of ["Cobra 320 pesos a María con CoDi.", "¿Cuánto me debe Ana?", "Anótale a Juan Pérez una deuda.", "¿Quién me debe más?"]) {
    assert.equal(soundsUnfinished(closed), false, closed);
    assert.equal(silenceFor(closed), endpointMs);
  }

  const time = clock();
  const events = [];
  createWebSpeech(event => events.push(event), false, ContinuousSpeech, {
    endpointMs: 1_100, interimEndpointMs: 1_900, openEndpointMs: 2_200, setTimer: time.setTimer, clearTimer: time.clearTimer,
  }).start();
  const browser = ContinuousSpeech.current;
  browser.say("Cobra trescientos", { final: true });
  time.advance(1_500); // pausa de 1.5 s: con la frase cerrada ya habría cortado
  assert.equal(browser.stops, 0);
  browser.say("cincuenta pesos a Carlos.", { final: true });
  time.advance(1_100);
  assert.equal(browser.stops, 1);
  await tick();
  assert.deepEqual(events.filter(event => event.type === "final").map(event => event.text), ["Cobra trescientos cincuenta pesos a Carlos."]);
});

test("el formato de miles con punto de algunos motores no cambia el importe dictado", async () => {
  const { normalizeTranscript } = await import("../../lib/voice/conversation.ts");
  assert.equal(normalizeTranscript("Anótale a Juan una deuda de 1.200 por la reparación."), "Anótale a Juan una deuda de 1200 por la reparación.");
  assert.equal(normalizeTranscript("Quiero cobrarle a Ximena 2.500 pesos"), "Quiero cobrarle a Ximena 2500 pesos");
  // Lo que no es inequívoco se deja igual: Intelligence pregunta si hace falta.
  assert.equal(normalizeTranscript("Cobra 1.50 pesos"), "Cobra 1.50 pesos");
  assert.equal(normalizeTranscript("Cobra 1.200,50"), "Cobra 1.200,50");
});
