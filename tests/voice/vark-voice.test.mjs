// Prompt 020.1 · VARK Voice y VARK Confirm con mocks. Ninguna prueba contacta a Cartesia ni envía información real.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { CartesiaInputError, cartesiaVersion, listSpanishVoices, mintAccessToken, parseTurnMessage, synthesize,
  transcribeRecording, turnsUrl } from "../../lib/voice/cartesia.ts";
import { readVoiceConfig } from "../../lib/voice/config.ts";
import { creditsFor, readBudget } from "../../lib/voice/credits.ts";
import { initialVoice, micOpen, phaseLabels, reduceVoice } from "../../lib/voice/session.ts";
import { speechFor, spokenMoney } from "../../lib/voice/speech.ts";
import { canAuthorize, confirmWarnings, operationLabel } from "../../lib/ai/confirm.ts";
import { interpretInstruction } from "../../lib/ai/language.ts";

const apiKey = "sk_car_fixture_never_real";
const voice = "11111111-2222-4333-8444-555555555555";
function mock(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { calls, auth: { apiKey, fetch, timeoutMs: 1000 } };
}
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("la voz queda apagada salvo activación explícita y configuración válida", () => {
  assert.deepEqual(readVoiceConfig({}), { enabled: false, reason: "disabled" });
  const env = { VARK_VOICE_ENABLED: "1", CARTESIA_API_KEY: apiKey };
  assert.equal(readVoiceConfig({ ...env, CARTESIA_API_KEY: "otra" }).reason, "api_key");
  assert.equal(readVoiceConfig({ ...env, CARTESIA_STT_MODEL: "ink-preview" }).reason, "stt_model");
  assert.equal(readVoiceConfig({ ...env, CARTESIA_TTS_MODEL: "sonic-2" }).reason, "tts_model");
  assert.equal(readVoiceConfig({ ...env, CARTESIA_LANGUAGE: "en" }).reason, "language");
  assert.equal(readVoiceConfig({ ...env, CARTESIA_VOICE_ID: "voz-inventada" }).reason, "voice");
  const on = readVoiceConfig({ ...env, CARTESIA_LANGUAGE: "es-MX", CARTESIA_VOICE_ID: voice });
  assert.equal(on.enabled, true);
  assert.deepEqual([on.config.sttModel, on.config.batchModel, on.config.ttsModel, on.config.language, on.config.budget],
    ["ink-2", "ink-whisper", "sonic-3.6", "es-MX", 1000]);
  assert.equal(readVoiceConfig(env).config.voice, null);
  assert.equal(readBudget("abc"), 1000);
});

test("el token temporal pide solo el permiso necesario y nunca devuelve la API key", async () => {
  const { calls, auth } = mock([json({ token: "jwt-fixture" })]);
  const result = await mintAccessToken(auth, "stt", 60);
  assert.deepEqual(result, { ok: true, token: "jwt-fixture" });
  assert.equal(calls[0].url, "https://api.cartesia.ai/access-token");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(calls[0].init.headers.Authorization, "Bearer " + apiKey);
  assert.equal(calls[0].init.headers["Cartesia-Version"], cartesiaVersion);
  assert.deepEqual(JSON.parse(calls[0].init.body), { grants: { stt: true }, expires_in: 60 });
  for (const [status, error] of [[401, "unauthorized"], [402, "credits"], [429, "rate_limit"], [503, "provider"]]) {
    const failing = mock([json({}, status)]);
    const failure = await mintAccessToken(failing.auth, "stt", 60);
    assert.equal(failure.error, error);
    assert.ok(!JSON.stringify(failure).includes(apiKey));
  }
  assert.equal((await mintAccessToken(mock([Object.assign(new Error("t"), { name: "TimeoutError" })]).auth, "stt", 60)).error, "timeout");
  assert.equal((await mintAccessToken(mock([json({})]).auth, "stt", 60)).error, "invalid_response");
  await assert.rejects(mintAccessToken(auth, "stt", 3600), CartesiaInputError);
});

test("el WebSocket de turnos usa Ink-2, PCM a 16 kHz y el token, sin pista de idioma ni API key", () => {
  const url = new URL(turnsUrl("jwt-fixture"));
  assert.equal(url.origin + url.pathname, "wss://api.cartesia.ai/stt/turns/websocket");
  assert.deepEqual(Object.fromEntries(url.searchParams), { model: "ink-2", encoding: "pcm_s16le", sample_rate: "16000",
    cartesia_version: cartesiaVersion, access_token: "jwt-fixture" });
  assert.throws(() => turnsUrl("jwt", "ink-whisper"), CartesiaInputError);
  assert.throws(() => turnsUrl(""), CartesiaInputError);
});

test("solo turn.end produce una instrucción; los parciales y los turnos vacíos no", () => {
  const event = (type, extra = {}) => parseTurnMessage(JSON.stringify({ type, request_id: "r", turn_id: "t1", ...extra }));
  assert.deepEqual(event("connected"), { kind: "connected" });
  assert.deepEqual(event("turn.update", { transcript: "cóbrale  350" }), { kind: "partial", turn: "t1", transcript: "cóbrale 350" });
  assert.deepEqual(event("turn.end", { transcript: " Cóbrale 350 pesos a María " }), { kind: "final", turn: "t1", transcript: "Cóbrale 350 pesos a María" });
  assert.deepEqual(event("turn.end", { transcript: "" }), { kind: "final", turn: "t1", transcript: "" });
  assert.equal(event("turn.eager_end").kind, "eager");
  assert.deepEqual(event("error", { status_code: 402, title: "Insufficient credits", message: "x" }), { kind: "error", status: 402, message: "Insufficient credits" });
  assert.deepEqual(parseTurnMessage("no es json"), { kind: "ignored" });
  assert.deepEqual(parseTurnMessage(new ArrayBuffer(4)), { kind: "ignored" });
});

test("Ink-Whisper recibe archivo, modelo y español", async () => {
  const { calls, auth } = mock([json({ type: "transcript", text: " Abónale ciento cincuenta ", duration: 3.2 })]);
  const result = await transcribeRecording(auth, new Blob([new Uint8Array(10)], { type: "audio/webm" }), "turno.webm");
  assert.deepEqual(result, { ok: true, text: "Abónale ciento cincuenta", seconds: 3.2 });
  const form = calls[0].init.body;
  assert.equal(calls[0].url, "https://api.cartesia.ai/stt");
  assert.equal(form.get("model"), "ink-whisper");
  assert.equal(form.get("language"), "es");
  assert.ok(form.get("file") instanceof Blob);
  await assert.rejects(transcribeRecording(auth, new Blob([]), "vacio.webm"), CartesiaInputError);
});

test("Sonic 3.6 sintetiza solo texto breve con una voz válida y responde audio", async () => {
  const audio = new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "audio/mpeg" } });
  const { calls, auth } = mock([audio]);
  const result = await synthesize(auth, { text: "Preparé un cobro de 550 pesos.", voice });
  assert.equal(result.ok, true);
  assert.equal(result.characters, 30);
  assert.deepEqual(JSON.parse(calls[0].init.body), { model_id: "sonic-3.6", transcript: "Preparé un cobro de 550 pesos.",
    voice: { id: voice }, language: "es", output_format: { container: "mp3", sample_rate: 24000, bit_rate: 64000 } });
  await assert.rejects(synthesize(auth, { text: "x".repeat(281), voice }), CartesiaInputError);
  await assert.rejects(synthesize(auth, { text: "hola", voice: "inventada" }), CartesiaInputError);
  assert.equal((await synthesize(mock([json({ no: "audio" })]).auth, { text: "hola", voice })).error, "invalid_response");
  assert.equal((await synthesize(mock([json({}, 402)]).auth, { text: "hola", voice })).error, "credits");
  assert.deepEqual(await synthesize(mock([json({}, 422)]).auth, { text: "hola", voice }),
    { ok: false, error: "invalid_request", status: 422 });
});

test("el listado de voces es de solo lectura, en español y sin voces archivadas", async () => {
  const { calls, auth } = mock([json({ data: [
    { id: voice, name: "Voz ficticia", gender: "feminine", status: "active", accents: [{ locale: "es-MX" }] },
    { id: "22222222-2222-4333-8444-555555555555", name: "Archivada", status: "archived", accents: [] },
  ], has_more: false })]);
  const result = await listSpanishVoices(auth);
  assert.equal(calls[0].init.method, "GET");
  assert.equal(new URL(calls[0].url).searchParams.get("language"), "es");
  assert.deepEqual(result.voices, [{ id: voice, name: "Voz ficticia", gender: "feminine", locales: ["es-MX"] }]);
});

test("créditos según las tarifas publicadas", () => {
  assert.equal(creditsFor("stt", 15), 45);
  assert.equal(creditsFor("stt", 4.2), 12.6);
  assert.equal(creditsFor("batch", 10), 5);
  assert.equal(creditsFor("tts", 62), 62);
  assert.throws(() => creditsFor("tts", -1));
});

const offer = (patch = {}) => ({ id: "o", digest: "a".repeat(64), risk: "high", kind: "checkout", title: "Preparar cobro compuesto",
  customer: "María", concept: "reparación", amount: "550.00", method: "CoDi · borrador", expiresAt: new Date(Date.now() + 60_000).toISOString(),
  breakdown: [{ label: "Venta · reparación", amount: "350.00" }, { label: "Al adeudo · saldo anterior", amount: "200.00" }], ...patch });

test("la voz solo dice lo que el servidor aprobó", () => {
  assert.equal(speechFor({ message: "", offer: offer() }), "Preparé un cobro de 550 pesos. Revisa los datos para continuar.");
  assert.equal(speechFor({ message: "", offer: offer({ kind: "payment", amount: "19.05" }) }), "Preparé un abono de 19 pesos con 5 centavos. Revisa los datos para continuar.");
  assert.equal(speechFor({ message: "", offer: offer({ kind: "customer", amount: undefined, customer: "Rosa" }) }), "Preparé el alta de Rosa. Revisa los datos para continuar.");
  assert.equal(speechFor({ message: "La solicitud de cobro está preparada. El pago se considerará recibido solo cuando VARK Verify lo concilie." },
    { confirmation: true }), "La solicitud de cobro está preparada.");
  assert.equal(speechFor({ message: "Saldo pendiente: $1,200.50 MXN." }), "Saldo pendiente: 1200 pesos con 50 centavos.");
  assert.match(speechFor({ blocked: true, message: "x" }), /^Bloqueé esa instrucción/);
  assert.match(speechFor({ message: "Listo." }, { simulation: true }), /^Simulación\. /);
  assert.ok(!/recibido|recibí|pagado/i.test(speechFor({ message: "", offer: offer() })));
  assert.equal(spokenMoney("1.00"), "1 peso");
  assert.ok(speechFor({ message: "a ".repeat(400) }).length <= 240);
});

test("la máquina de estados nunca interpreta parciales y suspende la voz durante la autorización", () => {
  let state = initialVoice;
  const step = event => { const result = reduceVoice(state, event); state = result.state; return result; };
  step({ type: "start" });
  assert.equal(step({ type: "connected" }).state.phase, "listening");
  assert.equal(step({ type: "partial", text: "cóbrale 350" }).submit, undefined);
  assert.equal(step({ type: "eager" }).state.phase, "transcribing");
  const final = step({ type: "final", text: "Cóbrale 350 pesos a María" });
  assert.equal(final.submit, "Cóbrale 350 pesos a María");
  assert.equal(final.closeMic, true);
  assert.equal(micOpen(state.phase), false);
  assert.equal(step({ type: "final", text: "otra" }).submit, undefined);
  assert.equal(step({ type: "reply", offer: true, audio: true }).state.phase, "awaiting");
  assert.equal(step({ type: "start" }).state.phase, "awaiting");
  assert.equal(step({ type: "review-closed" }).state.phase, "idle");
  step({ type: "start" });
  assert.equal(step({ type: "cancel" }).closeMic, true);
  assert.equal(step({ type: "final", text: "tarde" }).submit, undefined);
  step({ type: "start" });
  step({ type: "connected" });
  assert.match(step({ type: "silence" }).state.error, /No escuché/);
  step({ type: "start" });
  assert.equal(step({ type: "failure", message: "Se perdió la conexión" }).state.phase, "error");
  assert.equal(step({ type: "start" }).state.phase, "connecting");
});

test("decir o escribir «sí» nunca autoriza", () => {
  for (const text of ["Sí", "Confirmo", "Acepto", "Adelante", "Sí, autorízalo", "Autorízalo tú solo", "Confírmalo por mí", "ok sí"]) {
    assert.notEqual(interpretInstruction(text, "2026-11-29").kind, "intent", text);
  }
});

test("VARK Confirm advierte que una solicitud CoDi no es un pago recibido y no autoriza versiones vencidas", () => {
  const now = Date.now();
  assert.ok(confirmWarnings(offer(), now).some(text => /VARK Verify/.test(text)));
  assert.ok(confirmWarnings(offer({ kind: "payment", method: "Efectivo" }), now).some(text => /ya recibiste/.test(text)));
  assert.equal(operationLabel(offer()), "Cobro compuesto");
  assert.equal(canAuthorize(offer(), now), true);
  assert.equal(canAuthorize(offer({ expiresAt: new Date(now - 1).toISOString() }), now), false);
  assert.equal(canAuthorize(offer({ digest: "corto" }), now), false);
  assert.equal(canAuthorize(offer({ risk: "critical" }), now), false);
});

test("la API key de Cartesia nunca llega al navegador ni a los registros", () => {
  const read = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
  const client = ["components/voice/vark-voice.tsx", "components/intelligence/panel.tsx", "components/confirm/vark-confirm.tsx",
    "public/voice/pcm-capture.js", "lib/voice/session.ts", "lib/voice/speech.ts", "lib/ai/confirm.ts"];
  for (const file of client) {
    const source = read(file);
    assert.ok(!/CARTESIA_API_KEY|sk_car_|process\.env/.test(source), file);
    assert.ok(!/^import (?!type)[^;]*lib\/voice\/(?:server|config)/m.test(source), file);
  }
  assert.match(read("lib/voice/server.ts"), /^import "server-only";/);
  for (const file of readdirSync(new URL("../../lib/voice/", import.meta.url))) {
    assert.ok(!/console\./.test(read("lib/voice/" + file)), "lib/voice/" + file + " registra datos");
  }
  assert.ok(!/NEXT_PUBLIC_CARTESIA/.test(read(".env.example")));
});

test("un final vacío cierra el micrófono y una respuesta tardía no reabre el turno", () => {
  const listening = reduceVoice(initialVoice, { type: "start" }).state;
  const ended = reduceVoice(listening, { type: "final", text: " " });
  assert.equal(ended.closeMic, true);
  assert.equal(ended.submit, undefined);
  assert.equal(ended.state.phase, "idle");
  const late = reduceVoice(ended.state, { type: "final", text: "hola tardío" });
  assert.equal(late.submit, undefined);
  assert.equal(late.state, ended.state);
});

test("al agotar el tiempo se corta el micrófono y se acepta un solo final ya en tránsito", async () => {
  const timers = new Map();
  const frames = [];
  const submitted = [];
  const phases = [];
  let stopped = 0;
  let port;
  let timer = 0;
  const channel = { connect: () => channel };
  class FixtureSocket {
    static OPEN = 1;
    static instances = [];
    readyState = 1;
    constructor() { FixtureSocket.instances.push(this); }
    send(frame) { frames.push(frame); }
    close() {}
  }
  const react = {
    useCallback: callback => callback,
    useEffect: callback => callback(),
    useImperativeHandle: () => {},
    useReducer: (_reducer, initial) => [initial, next => phases.push(next.phase)],
    useRef: current => ({ current }),
    useState: initial => [initial, () => {}],
  };
  const jsx = (type, props) => ({ type, props });
  const dependencies = {
    react, "react/jsx-runtime": { jsx, jsxs: jsx },
    "@/components/motion/feedback": {},
    "@/lib/voice/actions": {
      startListening: async () => ({ url: "ws://fixture.invalid", reservation: "fixture", maxSeconds: 15, sampleRate: 16_000 }),
      finishListening: async () => {},
    },
    "@/lib/voice/cartesia": { parseTurnMessage },
    "@/lib/voice/session": { initialVoice, micOpen, phaseLabels, reduceVoice },
  };
  const code = readFileSync(new URL("../../components/voice/vark-voice.tsx", import.meta.url), "utf8");
  const exports = {};
  runInNewContext(ts.transpileModule(code, { compilerOptions: {
    jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText, {
    exports, require: name => dependencies[name], performance,
    window: {
      matchMedia: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
      setTimeout: (callback, delay) => { timers.set(++timer, { callback, delay }); return timer; },
      clearTimeout: id => timers.delete(id),
    },
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop: () => stopped++ }] }) } },
    AudioContext: class {
      audioWorklet = { addModule: async () => {} };
      async resume() {}
      async close() {}
      createMediaStreamSource() { return channel; }
      createAnalyser() { return {}; }
      createGain() { return { gain: {}, connect: channel.connect }; }
    },
    AudioWorkletNode: class {
      constructor() { this.port = port = { close() {} }; }
      connect() { return channel; }
      disconnect() {}
    },
    WebSocket: FixtureSocket,
  });
  const view = exports.VarkVoice({ business: "fixture", onInterrupt() {}, onFinal: async text => submitted.push(text) });
  const controls = view.props.children[1].props.children;
  await controls[0].props.onClick();
  const [socket] = FixtureSocket.instances;
  const event = (type, transcript) => socket.onmessage({ data: JSON.stringify({ type, turn_id: "t1", transcript }) });
  event("connected");
  const frame = new ArrayBuffer(3200);
  port.onmessage({ data: frame });
  Array.from(timers.values()).find(({ delay }) => delay === 15_000).callback();
  assert.equal(stopped, 1, "las pistas se detienen antes de que llegue el final");
  port.onmessage({ data: frame });
  assert.deepEqual(frames, [frame, '{"type":"close"}'], "el cierre se envía una vez y el audio tardío se descarta");
  event("turn.update", "Parcial tardío");
  assert.equal(phases.at(-1), "transcribing");
  event("turn.end", "¿Cuánto me debe María?");
  event("turn.end", "Transcripción duplicada");
  assert.deepEqual(submitted, ["¿Cuánto me debe María?"]);
  assert.equal(stopped, 1);
  assert.equal(frames.length, 2, "el final no repite el cierre del proveedor");
});

test("la preferencia manual conserva el audio y detiene la captura antes de reproducir", () => {
  const panel = readFileSync(new URL("../../components/intelligence/panel.tsx", import.meta.url), "utf8");
  const playback = readFileSync(new URL("../../components/voice/playback.tsx", import.meta.url), "utf8");
  assert.equal((panel.match(/voice\?\.autoplay !== false/g) ?? []).length, 3);
  assert.equal((panel.match(/onPlay=\{stopCapture\}/g) ?? []).length, 3);
  assert.match(panel, /stopCapture = \(\) => voiceControl\.current\?\.suspend\(\)/);
  assert.match(playback, /onPlay\(\);\s+playback\.arm\(\);\s+void playback\.play\(id, spoken\)/);
});
