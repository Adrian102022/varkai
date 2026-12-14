import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createCartesiaRecognition } from "../../lib/voice/cartesia-recognition.ts";
import { createRecognitionTurn } from "../../lib/voice/recognition.ts";
import { appendDictation } from "../../lib/voice/session.ts";
import { loadVoskArchive } from "../../lib/voice/vosk-model.ts";
import { createVoskRecognition } from "../../lib/voice/vosk-recognition.ts";
import { createWebSpeech, hasLocalSpeech, speechRecognitionConstructor } from "../../lib/voice/web-speech.ts";

const tick = () => new Promise(resolve => setImmediate(resolve));

class BrowserSpeech {
  static current;
  processLocally = false;
  constructor() { BrowserSpeech.current = this; }
  start() { this.onaudiostart(); }
  stop() { this.stopped = true; }
  abort() { this.aborted = true; }
  result(transcript, final = false) { this.onresult({ results: [Object.assign([{ transcript }], { isFinal: final })] }); }
}

function fixtureMic() {
  let stops = 0;
  const track = { stop: () => { stops++; } };
  const stream = { getTracks: () => [track] };
  const port = {};
  const pool = {
    prepare: async () => ({ context: {} }),
    attach: () => ({ analyser: {}, node: { port } }),
    releaseTurn: () => track.stop(),
  };
  return { pool, port, acquire: async () => stream, stopped: () => stops };
}

test("Web Speech detecta constructores, solo usa paquetes locales disponibles y entrega parciales separados", async () => {
  assert.equal(speechRecognitionConstructor({}), undefined);
  assert.equal(speechRecognitionConstructor({ webkitSpeechRecognition: BrowserSpeech }), BrowserSpeech);
  assert.equal(speechRecognitionConstructor({ SpeechRecognition: BrowserSpeech }), BrowserSpeech);
  assert.equal(await hasLocalSpeech({}), false);
  assert.equal(await hasLocalSpeech({ available: async () => "downloadable" }), false);
  assert.equal(await hasLocalSpeech({ available: async opts => {
    assert.deepEqual(opts, { langs: ["es-MX"], processLocally: true });
    return "available";
  } }), true);

  const events = [];
  const engine = createWebSpeech(event => events.push(event), true, BrowserSpeech);
  engine.start();
  const browser = BrowserSpeech.current;
  assert.equal(browser.lang, "es-MX");
  assert.equal(browser.interimResults, true);
  assert.equal(browser.processLocally, true);
  browser.result("¿Cuánto?");
  browser.result("¿Cuánto me debe Ana?", true);
  assert.deepEqual(events, [{ type: "mode", local: true }, { type: "ready" },
    { type: "partial", text: "¿Cuánto?" }, { type: "final", text: "¿Cuánto me debe Ana?" }]);
  engine.stop();
  assert.equal(browser.stopped, true);
  const released = engine.abort();
  assert.equal(browser.aborted, true);
  browser.result("Tarde", true);
  browser.onend();
  await released;
  assert.equal(events.length, 4);
});

test("Web Speech reporta incompatibilidad y permiso denegado de forma distinta", () => {
  const events = [];
  createWebSpeech(event => events.push(event), false, null).start();
  const adapter = createWebSpeech(event => events.push(event), false, BrowserSpeech);
  adapter.start();
  assert.equal(BrowserSpeech.current.processLocally, false);
  BrowserSpeech.current.onerror({ error: "not-allowed" });
  assert.deepEqual(events.map(event => event.code).filter(Boolean), ["unsupported", "permission"]);
  BrowserSpeech.current.onend();
  adapter.abort();
});

test("automático libera Web Speech antes de usar Vosk y descarta finales duplicados y tardíos", async () => {
  const events = [];
  const order = [];
  let voskEvents;
  const turn = createRecognitionTurn("auto", (engine, emit) => {
    order.push(engine);
    if (engine === "web-speech") return createWebSpeech(emit, false, BrowserSpeech);
    voskEvents = emit;
    return { start() { order.push("vosk iniciando"); }, stop() {}, abort() {} };
  }, (_, event) => events.push(event), () => {});
  turn.start();
  const browser = BrowserSpeech.current;
  browser.result("Vista previa");
  browser.onerror({ error: "network" });
  assert.deepEqual(order, ["web-speech"]);
  browser.result("Final perdido", true);
  browser.onend();
  await tick();
  assert.deepEqual(order, ["web-speech", "vosk", "vosk iniciando"]);
  voskEvents({ type: "partial", text: "Consulta" });
  voskEvents({ type: "final", text: "Consulta mis adeudos pendientes" });
  voskEvents({ type: "final", text: "duplicada" });
  assert.deepEqual(events.filter(event => event.type === "final"), [{ type: "final", text: "Consulta mis adeudos pendientes" }]);
});

test("el permiso denegado nunca inicia el siguiente motor y cancelar invalida eventos", () => {
  const started = [];
  const events = [];
  let send;
  const create = (id, emit) => {
    send = emit;
    return { start() { started.push(id); }, stop() {}, abort() {} };
  };
  const first = createRecognitionTurn("auto", create, (_, event) => events.push(event), () => {});
  first.start();
  send({ type: "error", code: "permission" });
  const second = createRecognitionTurn("vosk", create, (_, event) => events.push(event), () => {});
  second.start();
  second.abort();
  send({ type: "final", text: "tardía" });
  assert.deepEqual(started, ["web-speech", "vosk"]);
  assert.deepEqual(events, [{ type: "error", code: "permission" }]);
});

test("detener el micrófono desde el navegador termina el turno sin reabrirlo con Vosk", () => {
  const events = [];
  const turn = createRecognitionTurn("auto", (engine, emit) => {
    assert.equal(engine, "web-speech");
    return createWebSpeech(emit, false, BrowserSpeech);
  }, (_, event) => events.push(event), () => {});
  turn.start();
  BrowserSpeech.current.onerror({ error: "aborted" });
  assert.deepEqual(events.at(-1), { type: "final", text: "" });
  assert.equal(BrowserSpeech.current.aborted, undefined);
});

test("el modelo muestra progreso, valida integridad y reutiliza el archivo en caché", async () => {
  const file = new Uint8Array([1, 2, 3, 4]);
  let cached;
  let requests = 0;
  const options = {
    url: "https://fixture.invalid/voice.tar.gz", bytes: file.length,
    sha256: createHash("sha256").update(file).digest("hex"),
    fetcher: async (_url, init) => {
      assert.equal(init.credentials, "omit");
      requests++;
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(file.subarray(0, 2));
        controller.enqueue(file.subarray(2));
        controller.close();
      } }));
    },
    storage: { open: async () => ({
      match: async () => cached?.clone(),
      put: async (_url, response) => { cached = response; },
    }) },
  };
  const signal = new AbortController().signal;
  const progress = [];
  const first = await loadVoskArchive(signal, percent => progress.push(percent), options);
  const second = await loadVoskArchive(signal, () => assert.fail("reutiliza la caché"), options);
  assert.deepEqual(new Uint8Array(await first.arrayBuffer()), file);
  assert.deepEqual(new Uint8Array(await second.arrayBuffer()), file);
  assert.equal(requests, 1);
  assert.deepEqual(progress, [0, 50, 100]);
  await assert.rejects(loadVoskArchive(signal, () => {}, { ...options, storage: null, sha256: "incorrecto" }), /integrity/);
  await assert.rejects(loadVoskArchive(signal, () => {}, { ...options, storage: null, fetcher: async () => new Response(null, { status: 503 }) }), /response/);
});

class FakeModel {
  static current;
  events = new Map();
  worker = new EventTarget();
  ready = false;
  constructor() {
    FakeModel.current = this;
    this.worker.terminate = () => { this.terminated = true; };
  }
  on(event, callback) { this.events.set(event, callback); }
  load() {
    this.ready = true;
    this.events.get("load")({ event: "load", result: true });
  }
  get KaldiRecognizer() {
    const register = recognizer => { this.recognizer = recognizer; };
    return class {
      constructor() { register(this); }
      events = new Map();
      on(event, callback) { this.events.set(event, callback); }
      acceptWaveformFloat(samples, rate) { this.samples = samples; this.rate = rate; }
      retrieveFinalResult() { this.flushed = true; }
      result(event, result) { this.events.get(event)({ event, result }); }
    };
  }
}

test("Vosk espera al modelo, emite desde PCM, cierra las pistas al finalizar y termina el worker", async () => {
  const { pool, acquire, stopped, port } = fixtureMic();
  const events = [];
  const turn = createRecognitionTurn("vosk", (_, emit) => createVoskRecognition(
    emit, pool, acquire, async () => new Blob(), async () => ({ Model: FakeModel }),
  ), (_, event) => events.push(event), () => {});
  turn.start();
  await tick();
  const model = FakeModel.current;
  model.load();
  await tick();
  port.onmessage({ data: new Int16Array([-32768, 16384]).buffer });
  assert.equal(model.recognizer.rate, 16_000);
  assert.deepEqual(model.recognizer.samples, new Float32Array([-1, 0.5]));
  model.recognizer.result("partialresult", { partial: "cobra por" });
  turn.stop();
  assert.equal(stopped(), 1);
  assert.equal(model.recognizer.flushed, true);
  model.recognizer.result("result", { text: "cobra por CoDi" });
  model.recognizer.result("result", { text: "duplicada" });
  assert.equal(model.terminated, true);
  assert.deepEqual(events.filter(event => ["partial", "final"].includes(event.type)), [
    { type: "partial", text: "cobra por" }, { type: "final", text: "cobra por CoDi" },
  ]);
});

test("Vosk cancela descarga e inicialización antes de abrir el micrófono", async () => {
  const { pool } = fixtureMic();
  let acquired = false;
  const acquire = async () => { acquired = true; };
  const load = () => Promise.resolve({ Model: FakeModel });
  let request;
  const pending = createVoskRecognition(() => {}, pool, acquire, signal => {
    request = signal;
    return new Promise((_, reject) => signal.addEventListener("abort", reject, { once: true }));
  }, load);
  const opening = pending.start();
  await tick();
  pending.abort();
  await opening;
  assert.equal(request.aborted, true);

  const loading = createVoskRecognition(() => {}, pool, acquire, async () => new Blob(), load);
  const initializing = loading.start();
  await tick();
  const model = FakeModel.current;
  loading.abort();
  await initializing;
  assert.equal(model.terminated, true);
  assert.equal(acquired, false);
});

test("Vosk normaliza la falla del modelo y el permiso del micrófono", async () => {
  const { pool } = fixtureMic();
  const events = [];
  const load = () => Promise.resolve({ Model: FakeModel });
  const fail = createVoskRecognition(event => events.push(event), pool, undefined, async () => {
    throw new Error("download");
  }, load);
  await fail.start();
  fail.abort();
  const denied = createVoskRecognition(event => events.push(event), pool, async () => {
    throw new DOMException("mock", "NotAllowedError");
  }, async () => new Blob(), load);
  const opening = denied.start();
  await tick();
  FakeModel.current.load();
  await opening;
  denied.abort();
  assert.deepEqual(events.filter(event => event.type === "error"), [{ type: "error", code: "model" }, { type: "error", code: "permission" }]);
});

test("Cartesia conserva su ticket, corta el micrófono antes del final y liquida una sola vez", async () => {
  const { pool, acquire, stopped, port } = fixtureMic();
  const frames = [];
  const charges = [];
  const events = [];
  class Socket {
    static OPEN = 1;
    static current;
    readyState = 1;
    constructor(url) { Socket.current = this; assert.equal(url, "ws://fixture.invalid"); }
    send(value) { frames.push(value); }
    close() { this.closed = true; }
    emit(type, transcript) { this.onmessage({ data: JSON.stringify({ type, turn_id: "t", transcript }) }); }
  }
  const turn = createRecognitionTurn("cartesia", (_, emit) => createCartesiaRecognition(emit, pool, {
    authorize: async () => ({ url: "ws://fixture.invalid", reservation: "fixture", maxSeconds: 15, sampleRate: 16000 }),
    settle: async (...args) => { charges.push(args); },
  }, acquire, Socket, async () => "granted"), (_, event) => events.push(event), () => {});
  turn.start();
  await tick();
  const socket = Socket.current;
  socket.emit("connected");
  const frame = new ArrayBuffer(3200);
  port.onmessage({ data: frame });
  turn.stop();
  assert.equal(stopped(), 1);
  port.onmessage({ data: frame });
  socket.emit("turn.update", "Parcial tardío");
  socket.emit("turn.end", "¿Cuánto me debe Ana?");
  socket.emit("turn.end", "Duplicado");
  assert.deepEqual(frames, [frame, '{"type":"close"}']);
  assert.deepEqual(charges, [["fixture", 0.1, null]]);
  assert.equal(socket.closed, true);
  assert.deepEqual(events.filter(event => event.type === "final" || event.type === "partial"), [{ type: "final", text: "¿Cuánto me debe Ana?" }]);
});

test("Cancelar durante la adquisición libera la pista tardía antes de otro turno", async () => {
  const { pool } = fixtureMic();
  let grant;
  let stopped = 0;
  let nextStarted = false;
  const access = { authorize: async () => assert.fail("sin permiso no hay token"), settle: async () => {} };
  const first = createRecognitionTurn("cartesia", (_, emit) => createCartesiaRecognition(emit, pool, access,
    () => new Promise(resolve => { grant = resolve; }), class {}, async () => "prompt"), () => {}, () => {});
  first.start();
  await tick();
  first.abort();
  const second = createRecognitionTurn("vosk", () => ({
    start() { assert.equal(stopped, 1); nextStarted = true; }, stop() {}, abort() {},
  }), () => {}, () => {});
  second.start();
  assert.equal(nextStarted, false);
  grant({ getTracks: () => [{ stop: () => stopped++ }] });
  await tick();
  assert.equal(nextStarted, true);
  second.abort();
});

test("el final se agrega al borrador y conserva el límite del compositor", () => {
  assert.equal(appendDictation("Borrador:", " Registra un abono de quinientos pesos. "), "Borrador: Registra un abono de quinientos pesos.");
  assert.equal(appendDictation("¿Cuánto me debe ", "Ana?"), "¿Cuánto me debe Ana?");
  assert.equal(appendDictation("a".repeat(500), "Cobra por CoDi"), "a".repeat(500));
});
