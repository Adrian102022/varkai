// VARK Voice 2.0 · conversación continua, envío automático y duplicados. Sin red ni micrófono reales.
import assert from "node:assert/strict";
import test from "node:test";
import {
  duplicateWindowMs,
  initialConversation,
  maxEmptyTurns,
  rearmAfterSpeechMs,
  reduceConversation,
  retryDelayMs,
  transcriptKey,
} from "../../lib/voice/conversation.ts";

function machine(start = initialConversation) {
  let state = start;
  const effects = [];
  const step = event => {
    const result = reduceConversation(state, event);
    state = result.state;
    if (result.effect) effects.push(result.effect);
    return result;
  };
  return { step, effects, get state() { return state; } };
}

test("una transcripción final se envía sola, una sola vez, y nunca autoriza", () => {
  const m = machine();
  m.step({ type: "listen" });
  assert.equal(m.state.phase, "listening");
  const sent = m.step({ type: "transcript", turn: 1, text: "  Cobra trescientos veinte pesos a María con CoDi ", at: 1_000 });
  assert.deepEqual(sent.effect, { type: "submit", text: "Cobra trescientos veinte pesos a María con CoDi" });
  assert.equal(m.state.phase, "processing");
  // El mismo turno entregado otra vez (onend + onerror, final duplicado del proveedor) se ignora.
  assert.equal(m.step({ type: "transcript", turn: 1, text: "Cobra trescientos veinte pesos a María con CoDi", at: 1_050 }).ignored, "duplicate");
  // Una propuesta deja la conversación esperando a VARK Confirm. Nada se ejecuta desde la voz.
  m.step({ type: "reply", offer: true, audio: true });
  assert.equal(m.state.phase, "awaiting_confirmation");
  assert.equal(m.step({ type: "listen" }).state.phase, "awaiting_confirmation");
  assert.equal(m.effects.filter(effect => effect.type === "submit").length, 1);
});

test("la misma frase repetida por el proveedor en otro turno dentro de la ventana no crea otra instrucción", () => {
  const m = machine();
  m.step({ type: "listen" });
  m.step({ type: "transcript", turn: 1, text: "¿Cuánto me deben todos mis clientes?", at: 10_000 });
  m.step({ type: "reply", offer: false, audio: false });
  m.step({ type: "listen" });
  const again = m.step({ type: "transcript", turn: 2, text: "cuanto me deben todos mis clientes", at: 10_000 + duplicateWindowMs - 1 });
  assert.equal(again.ignored, "duplicate");
  assert.equal(again.effect, undefined);
  m.step({ type: "listen" });
  const later = m.step({ type: "transcript", turn: 3, text: "¿Cuánto me deben todos mis clientes?", at: 10_000 + duplicateWindowMs + 1 });
  assert.equal(later.effect.type, "submit");
  assert.equal(transcriptKey("¡Cóbrale 350, a MARÍA!"), "cobrale 350 a maria");
});

test("un turno viejo o cancelado no entrega nada aunque llegue tarde", () => {
  const m = machine();
  m.step({ type: "listen" });
  m.step({ type: "cancel" });
  assert.equal(m.step({ type: "transcript", turn: 1, text: "tarde", at: 1 }).ignored, "stale");
  m.step({ type: "listen" });
  assert.equal(m.step({ type: "transcript", turn: 1, text: "del turno anterior", at: 2 }).ignored, "stale");
  assert.equal(m.effects.some(effect => effect.type === "submit"), false);
});

test("modo continuo: escucha, procesa, habla, espera el final real del audio y vuelve a escuchar", () => {
  const m = machine();
  assert.deepEqual(m.step({ type: "set-continuous", on: true }).effect, { type: "listen", delayMs: 0 });
  m.step({ type: "listen" });
  m.step({ type: "transcript", turn: 1, text: "Hazme el resumen de los cobros de hoy", at: 1 });
  assert.equal(m.state.phase, "processing");
  assert.equal(m.step({ type: "reply", offer: false, audio: true }).state.phase, "speaking");
  // Mientras VARK habla no se abre el micrófono: no hay efecto de escucha hasta que el audio termina.
  assert.equal(m.effects.filter(effect => effect.type === "listen").length, 1);
  assert.deepEqual(m.step({ type: "playback-end" }).effect, { type: "listen", delayMs: rearmAfterSpeechMs });
  m.step({ type: "listen" });
  assert.equal(m.state.turn, 2);
  // Una propuesta apaga el modo continuo (regla de producción): VARK Confirm se revisa sin micrófono
  // y cerrarlo no reabre la escucha. El comerciante reactiva la conversación cuando quiera.
  m.step({ type: "transcript", turn: 2, text: "Registra un abono de cien pesos de Carlos", at: 9_000 });
  m.step({ type: "reply", offer: true, audio: true });
  assert.equal(m.state.phase, "awaiting_confirmation");
  assert.equal(m.state.continuous, false);
  assert.match(m.state.notice, /VARK Confirm/);
  assert.equal(m.step({ type: "playback-end" }).effect, undefined);
  assert.equal(m.step({ type: "review-closed" }).effect, undefined);
  assert.equal(m.state.phase, "idle");
});

test("los turnos vacíos no producen ciclos: al segundo silencio sale del modo continuo", () => {
  const m = machine();
  m.step({ type: "set-continuous", on: true });
  for (let turn = 1; turn <= maxEmptyTurns; turn++) {
    m.step({ type: "listen" });
    m.step({ type: "transcript", turn, text: "  ", at: turn });
  }
  assert.equal(m.state.continuous, false);
  assert.equal(m.state.phase, "idle");
  assert.match(m.state.notice, /no escuché nada/i);
  assert.equal(m.effects.filter(effect => effect.type === "listen").length, maxEmptyTurns);
});

test("errores de conexión se recuperan con espera creciente y el permiso denegado apaga el modo continuo", () => {
  const m = machine();
  m.step({ type: "set-continuous", on: true });
  m.step({ type: "listen" });
  assert.deepEqual(m.step({ type: "recoverable-error", message: "red" }).effect, { type: "listen", delayMs: retryDelayMs(1) });
  assert.equal(m.state.phase, "recovering");
  m.step({ type: "listen" });
  assert.equal(m.step({ type: "recoverable-error", message: "red" }).effect.delayMs, retryDelayMs(2));
  m.step({ type: "listen" });
  const gaveUp = m.step({ type: "recoverable-error", message: "Se interrumpió el servicio de voz." });
  assert.equal(gaveUp.state.phase, "error");
  assert.equal(gaveUp.state.continuous, false);
  assert.deepEqual(gaveUp.effect, { type: "close-mic" });

  const p = machine();
  p.step({ type: "set-continuous", on: true });
  p.step({ type: "listen" });
  const denied = p.step({ type: "fatal-error", message: "Habilita el micrófono" });
  assert.equal(denied.state.continuous, false);
  assert.equal(denied.state.phase, "error");
  // Volver a hablar sigue siendo un gesto explícito del usuario.
  assert.equal(p.step({ type: "listen" }).state.phase, "listening");
});

test("se puede salir en cualquier momento, interrumpir a VARK y continuar con texto escrito", () => {
  const m = machine();
  m.step({ type: "set-continuous", on: true });
  m.step({ type: "listen" });
  m.step({ type: "transcript", turn: 1, text: "¿Cuánto me debe Carlos?", at: 1 });
  m.step({ type: "reply", offer: false, audio: true });
  assert.equal(m.step({ type: "interrupt" }).state.phase, "listening");
  assert.equal(m.state.turn, 2);
  const exit = m.step({ type: "set-continuous", on: false });
  assert.deepEqual(exit.effect, { type: "close-mic" });
  assert.equal(exit.state.continuous, false);
  assert.equal(m.step({ type: "playback-end" }).effect, undefined);

  const typed = machine();
  typed.step({ type: "set-continuous", on: true });
  typed.step({ type: "external-turn" });
  assert.equal(typed.state.phase, "processing");
  assert.equal(typed.step({ type: "reply", offer: false, audio: false }).effect.type, "listen");

  const hidden = machine();
  hidden.step({ type: "set-continuous", on: true });
  hidden.step({ type: "listen" });
  assert.equal(hidden.step({ type: "hidden" }).state.continuous, false);
});

test("revisar antes de enviar y la confianza baja mandan el texto al compositor, no a Intelligence", () => {
  const m = machine();
  m.step({ type: "set-continuous", on: true });
  m.step({ type: "listen" });
  const requested = m.step({ type: "transcript", turn: 1, text: "Cobra 320 a María", at: 1, review: true });
  assert.deepEqual(requested.effect, { type: "review", text: "Cobra 320 a María", reason: "requested" });
  assert.equal(m.state.continuous, false);

  const doubtful = machine();
  doubtful.step({ type: "listen" });
  const low = doubtful.step({ type: "transcript", turn: 1, text: "cobra tres cientos a marina", at: 1, confidence: 0.31 });
  assert.equal(low.effect.type, "review");
  assert.equal(low.effect.reason, "low_confidence");
  assert.match(low.state.notice, /Revisa el texto/);
  // Confianza 0 significa «el navegador no la informó»: no bloquea el envío.
  const unknown = machine();
  unknown.step({ type: "listen" });
  assert.equal(unknown.step({ type: "transcript", turn: 1, text: "Cobra 320 a María", at: 1, confidence: 0 }).effect.type, "submit");
});

// Garantías de la conversación continua de producción (Prompt 047, antes en lib/voice/continuous.ts),
// ahora cubiertas por la máquina única de VARK Voice 2.0.
test("el modo continuo requiere activación y reabre una sola vez por cada audio terminado", () => {
  const m = machine();
  m.step({ type: "listen" });
  m.step({ type: "transcript", turn: 1, text: "¿Cuánto me deben?", at: 1 });
  m.step({ type: "reply", offer: false, audio: true });
  assert.equal(m.step({ type: "playback-end" }).effect, undefined, "sin activarlo no hay reapertura");
  m.step({ type: "set-continuous", on: true });
  for (let turn = 2; turn < 5; turn++) {
    m.step({ type: "listen" });
    m.step({ type: "transcript", turn, text: "Consulta número " + turn, at: turn * 10_000 });
    m.step({ type: "reply", offer: false, audio: true });
    assert.equal(m.step({ type: "playback-end" }).effect.type, "listen");
    assert.equal(m.step({ type: "playback-end" }).effect, undefined, "un segundo fin de audio no reabre otra vez");
  }
});

test("una salida invalida la reapertura pendiente y un turno viejo no se entrega", () => {
  const m = machine();
  m.step({ type: "set-continuous", on: true });
  m.step({ type: "listen" });
  const old = m.state.turn;
  m.step({ type: "hidden" });
  assert.equal(m.state.continuous, false);
  m.step({ type: "set-continuous", on: true });
  m.step({ type: "listen" });
  assert.equal(m.step({ type: "transcript", turn: old, text: "texto tardío", at: 1 }).ignored, "stale");
  assert.equal(m.step({ type: "transcript", turn: m.state.turn, text: "texto vigente", at: 2 }).effect.type, "submit");
});
