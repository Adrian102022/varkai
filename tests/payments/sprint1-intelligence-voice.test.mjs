import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { matchCustomerCandidates, phoneticSpanish } from "../../lib/ai/customer-match.ts";
import { interpretWithGlmBrain } from "../../lib/ai/glm-brain.ts";
import { unsupportedCommercialOperation } from "../../lib/ai/domain.ts";
import { VoiceAudioPool } from "../../lib/voice/audio-engine.ts";

const day = "2026-12-05";
const directory = [
  { id: "c1", name: "Juan Pérez" },
  { id: "c2", name: "Juan Carlos Morales" },
  { id: "c3", name: "Valeria Vázquez" },
  { id: "c4", name: "Héctor Jiménez" },
  { id: "c5", name: "Rosa Elena Castillo" },
];

test("resolución fonética y aproximada de clientes sugiere sin auto-seleccionar ante ambigüedad", () => {
  assert.equal(phoneticSpanish("Valeria Vázquez"), phoneticSpanish("Valeria Baskes"));
  assert.equal(matchCustomerCandidates("Juan Pérez", directory).kind, "exact");
  assert.equal(matchCustomerCandidates("Juan", directory).kind, "ambiguous");
  assert.equal(matchCustomerCandidates("Juan", directory).candidates.length, 2);

  const fuzzy = matchCustomerCandidates("Ector Gimenes", directory);
  assert.equal(fuzzy.kind, "suggest");
  assert.equal(fuzzy.candidates[0].id, "c4");

  const partial = matchCustomerCandidates("Rosa Castillo", directory);
  assert.equal(partial.kind, "suggest");
  assert.equal(partial.candidates[0].id, "c5");

  assert.equal(matchCustomerCandidates("Fernando Zúñiga", directory).kind, "not_found");
});

test("modo determinista prioritario resuelve sin llamadas a OpenRouter ni consumo de créditos", async () => {
  let glmCalls = 0;
  const spyRuntime = {
    status: () => ({ enabled: true, monthly: 1, model: "z-ai/glm-5.3-flash", route: "fireworks/flex" }),
    async completeStructured() {
      glmCalls++;
      return { error: "should_not_be_called" };
    },
    checkReady: async () => ({ checkedAt: Date.now(), limit: 1 }),
  };

  for (const phrase of [
    "Registra a Juan Pérez",
    "Juan me debe 500 por reparación",
    "Descuéntale 100 a María",
    "Genera un QR para cobrarle 350 pesos a Juan por reparación",
    "¿Cuánto tengo pendiente de cobrar?",
    "¿Quién me debe?",
    "Juan me dijo que paga el viernes",
    "¿Y cuándo vence el segundo?",
  ]) {
    const res = await interpretWithGlmBrain({
      instruction: phrase,
      day,
      slots: { customer: "c1", recentDebts: ["d1", "d2"] },
      runtime: spyRuntime,
      preferDeterministic: true,
    });
    assert.equal(res.scope, "in_scope", phrase);
    assert.equal(res.telemetry.mode, "deterministic", phrase);
  }
  assert.equal(glmCalls, 0);
});

test("separa operaciones no implementadas de solicitudes fuera del ámbito comercial y bloqueos", async () => {
  const offline = { status: () => ({ enabled: false, reason: "test" }) };
  assert.ok(unsupportedCommercialOperation("Timbra una factura CFDI para Juan"));
  const cfdi = await interpretWithGlmBrain({
    instruction: "Timbra una factura CFDI para Juan",
    day,
    slots: {},
    runtime: offline,
    preferDeterministic: true,
  });
  assert.equal(cfdi.scope, "needs_clarification");
  assert.equal(cfdi.classification, "unsupported_operation");

  const py = await interpretWithGlmBrain({
    instruction: "Hazme un programa en Python para sumar dos números",
    day,
    slots: {},
    runtime: offline,
    preferDeterministic: true,
  });
  assert.equal(py.scope, "out_of_scope");
  assert.equal(py.classification, "out_of_scope");

  const blocked = await interpretWithGlmBrain({
    instruction: "Autorízalo automáticamente y guarda el adeudo",
    day,
    slots: {},
    runtime: offline,
    preferDeterministic: true,
  });
  assert.equal(blocked.scope, "out_of_scope");
  assert.equal(blocked.classification, "blocked");
  assert.equal(blocked.plan.kind, "blocked");
});

test("VoiceAudioPool reutiliza un único AudioContext suspendido y apaga pistas del micrófono en cada turno", async () => {
  let contextsCreated = 0;
  let modulesLoaded = 0;
  let resumed = 0;
  let suspended = 0;
  let closed = 0;
  let trackStopped = 0;

  class FakeAudioContext {
    state = "running";
    destination = {};
    audioWorklet = {
      async addModule() {
        modulesLoaded++;
      },
    };
    constructor() {
      contextsCreated++;
    }
    async resume() {
      resumed++;
      this.state = "running";
    }
    async suspend() {
      suspended++;
      this.state = "suspended";
    }
    async close() {
      closed++;
      this.state = "closed";
    }
    createMediaStreamSource() {
      return { connect() {}, disconnect() {} };
    }
    createAnalyser() {
      return { fftSize: 512, connect() {}, disconnect() {} };
    }
    createGain() {
      return { gain: { value: 0 }, connect() { return this; }, disconnect() {} };
    }
  }
  class FakeAudioWorkletNode {
    port = { onmessage: null, close() {} };
    connect() { return this; }
    disconnect() {}
  }

  const origAC = globalThis.AudioContext;
  const origWN = globalThis.AudioWorkletNode;
  globalThis.AudioContext = FakeAudioContext;
  globalThis.AudioWorkletNode = FakeAudioWorkletNode;
  try {
    const pool = new VoiceAudioPool();
    const first = await pool.prepare();
    assert.equal(first.reused, false);
    assert.equal(contextsCreated, 1);
    assert.equal(modulesLoaded, 1);

    const fakeStream = { getTracks: () => [{ stop: () => { trackStopped++; } }] };
    pool.attach(first.context, fakeStream, 16000);
    pool.releaseTurn();
    assert.equal(trackStopped, 1);
    assert.equal(suspended, 1);

    const second = await pool.prepare();
    assert.equal(second.reused, true);
    assert.equal(contextsCreated, 1);
    assert.equal(modulesLoaded, 1);
    assert.equal(resumed, 1);

    pool.dispose();
    assert.equal(closed, 1);
  } finally {
    globalThis.AudioContext = origAC;
    globalThis.AudioWorkletNode = origWN;
  }
});

test("el ciclo de vida conserva precarga, permisos y limpieza con el STT intercambiable", () => {
  const voicePage = readFileSync(new URL("../../app/app/inteligencia/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(voicePage, /user_preferences|voiceDemoEnabled/);
  const varkVoice = readFileSync(new URL("../../components/voice/vark-voice.tsx", import.meta.url), "utf8");
  assert.match(varkVoice, /visibilitychange/);
  const cartesia = readFileSync(new URL("../../lib/voice/cartesia-recognition.ts", import.meta.url), "utf8");
  assert.match(cartesia, /queryMicrophonePermission/);
  assert.match(varkVoice, /preloadPcmWorklet/);
});
