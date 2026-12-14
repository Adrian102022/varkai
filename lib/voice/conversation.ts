// VARK Voice 2.0 · máquina de estados de la conversación (nivel de turno). Pura y sin acceso al navegador.
//
// La captura de audio conserva su propia máquina (`session.ts`: connecting/listening/transcribing).
// Esta capa decide qué hacer con cada transcripción final y cuándo vuelve a abrirse el micrófono:
//   idle → listening → processing → speaking | awaiting_confirmation → (modo continuo) listening …
//
// Garantías:
// - Una transcripción final se entrega como máximo una vez por turno (`turn`) y nunca un parcial.
// - Enviar significa pasar el texto a VARK Intelligence. Nunca autoriza: una propuesta deja la
//   conversación en `awaiting_confirmation` hasta que VARK Confirm se cierre; si estaba en modo continuo, el modo se apaga.
// - El micrófono no se reabre mientras VARK habla ni mientras hay una propuesta abierta.
// - Los ciclos se cortan: dos turnos vacíos seguidos o un error repetido salen del modo continuo.

export type ConversationPhase =
  | "idle"
  | "listening"
  | "processing"
  | "speaking"
  | "awaiting_confirmation"
  | "recovering"
  | "error";

export type ConversationState = {
  phase: ConversationPhase;
  continuous: boolean;
  /** Turno de captura vigente. Cada `listen` lo incrementa; los eventos de turnos anteriores se ignoran. */
  turn: number;
  /** Último turno cuya transcripción ya se entregó (enviada o puesta a revisión). */
  delivered: number;
  emptyTurns: number;
  retries: number;
  last?: { key: string; at: number };
  notice?: string;
  error?: string;
};

export type ConversationEvent =
  | { type: "set-continuous"; on: boolean }
  | { type: "listen" }
  | { type: "transcript"; turn: number; text: string; at: number; confidence?: number; review?: boolean }
  | { type: "reply"; offer: boolean; audio: boolean }
  | { type: "playback-end" }
  | { type: "review-closed" }
  | { type: "interrupt" }
  /** Un turno que no viene del micrófono (texto escrito o sugerencia) entra a la conversación continua. */
  | { type: "external-turn" }
  | { type: "recoverable-error"; message: string }
  | { type: "fatal-error"; message: string }
  | { type: "cancel" }
  | { type: "hidden" };

export type ConversationEffect =
  | { type: "submit"; text: string }
  | { type: "review"; text: string; reason: "requested" | "low_confidence" }
  | { type: "listen"; delayMs: number }
  | { type: "close-mic" };

export const initialConversation: ConversationState = { phase: "idle", continuous: false, turn: 0, delivered: 0, emptyTurns: 0, retries: 0 };

/** Pausa tras el final real del audio antes de reabrir el micrófono: evita captar la cola de la voz de VARK. */
export const rearmAfterSpeechMs = 450;
/** Sin audio de respuesta, deja tiempo para leer el inicio de la respuesta. */
export const rearmAfterTextMs = 900;
/** Ventana en la que el mismo texto se considera la misma instrucción repetida por el proveedor. */
export const duplicateWindowMs = 6_000;
/** Por debajo de esta confianza (0–1, cuando el proveedor la informa) el texto se revisa antes de enviarse. */
export const lowConfidence = 0.5;
export const maxEmptyTurns = 2;
export const maxRetries = 2;
export const retryDelayMs = (attempt: number) => 800 * 2 ** Math.max(0, attempt - 1);

export const conversationLabels: Record<ConversationPhase, string> = {
  idle: "Disponible",
  listening: "Escuchando",
  processing: "Procesando",
  speaking: "Respondiendo",
  awaiting_confirmation: "Esperando confirmación",
  recovering: "Reconectando",
  error: "Error",
};

/**
 * Limpieza de formato de la transcripción, sin interpretar: espacios y separador de miles con punto
 * («1.200» de algunos motores con formato de España). Tres cifras tras el punto nunca son centavos,
 * así que «1.200» solo puede ser mil doscientos. Lo demás (importes, nombres, intención) lo decide Intelligence.
 */
export function normalizeTranscript(text: string) {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?<![\d.,])(\d{1,3}(?:\.\d{3})+)(?![\d.,]*\d)/g, match => match.replace(/\./g, ""))
    .slice(0, 500);
}

/** Clave de comparación: sin mayúsculas, acentos, signos ni espacios repetidos. */
export function transcriptKey(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Segunda barrera, en el punto de envío: devuelve `false` si el mismo dictado llega otra vez dentro de la ventana.
 * La usa VARK Intelligence antes de crear un turno, por si dos capturas entregan la misma frase.
 */
export function createSubmissionGate(windowMs = duplicateWindowMs) {
  let last: { key: string; at: number } | undefined;
  return (text: string, now: number) => {
    const key = transcriptKey(text);
    if (!key) return false;
    if (last && last.key === key && now - last.at < windowMs) return false;
    last = { key, at: now };
    return true;
  };
}

function quiet(state: ConversationState, extra: Partial<ConversationState> = {}): ConversationState {
  return { ...state, phase: "idle", notice: undefined, error: undefined, ...extra };
}

/** Siguiente turno automático, solo en modo continuo. */
function next(state: ConversationState, delayMs: number) {
  return state.continuous
    ? { state: quiet(state), effect: { type: "listen", delayMs } as ConversationEffect }
    : { state: quiet(state) };
}

export function reduceConversation(
  state: ConversationState,
  event: ConversationEvent,
): { state: ConversationState; effect?: ConversationEffect; ignored?: "stale" | "duplicate" | "partial" } {
  switch (event.type) {
    case "set-continuous": {
      if (!event.on) {
        const closing = state.phase === "listening" || state.phase === "recovering";
        return { state: quiet({ ...state, continuous: false, emptyTurns: 0, retries: 0 },
          state.phase === "processing" || state.phase === "speaking" || state.phase === "awaiting_confirmation" ? { phase: state.phase } : {}),
        effect: closing ? { type: "close-mic" } : undefined };
      }
      const on = { ...state, continuous: true, emptyTurns: 0, retries: 0, error: undefined, notice: undefined };
      // Activarlo con todo en reposo abre el micrófono de inmediato (el usuario acaba de pulsar).
      return state.phase === "idle" || state.phase === "error"
        ? { state: { ...on, phase: "idle" }, effect: { type: "listen", delayMs: 0 } }
        : { state: on };
    }
    case "listen":
      if (state.phase === "processing" || state.phase === "awaiting_confirmation") return { state };
      return { state: { ...state, phase: "listening", turn: state.turn + 1, notice: undefined, error: undefined } };
    case "interrupt":
      // Interrumpir a VARK mientras habla: el audio se detiene y se escucha al usuario.
      return state.phase === "speaking" ? { state: { ...state, phase: "listening", turn: state.turn + 1 } } : { state };
    case "external-turn":
      return state.continuous && (state.phase === "idle" || state.phase === "listening" || state.phase === "recovering")
        ? { state: { ...state, phase: "processing", notice: undefined, error: undefined } } : { state };
    case "transcript": {
      if (event.turn !== state.turn || event.turn <= state.delivered || state.phase !== "listening") {
        return { state, ignored: event.turn <= state.delivered ? "duplicate" : "stale" };
      }
      const text = normalizeTranscript(event.text);
      if (!text) {
        const emptyTurns = state.emptyTurns + 1;
        if (state.continuous && emptyTurns < maxEmptyTurns) {
          return { state: { ...quiet(state), emptyTurns, delivered: event.turn }, effect: { type: "listen", delayMs: 250 } };
        }
        return { state: quiet(state, { delivered: event.turn, emptyTurns: 0, continuous: false,
          notice: state.continuous ? "Salí de la conversación continua porque no escuché nada." : "No escuché nada. Vuelve a intentarlo o escribe tu instrucción." }) };
      }
      const key = transcriptKey(text);
      if (state.last && state.last.key === key && event.at - state.last.at < duplicateWindowMs) {
        return { state: quiet(state, { delivered: event.turn }), ignored: "duplicate",
          ...(state.continuous ? { effect: { type: "listen", delayMs: 250 } as ConversationEffect } : {}) };
      }
      const delivered = { ...state, delivered: event.turn, emptyTurns: 0, retries: 0, last: { key, at: event.at } };
      const doubtful = event.confidence !== undefined && event.confidence > 0 && event.confidence < lowConfidence;
      if (event.review || doubtful) {
        // Revisar detiene el modo continuo: el siguiente paso es del usuario.
        return { state: quiet({ ...delivered, continuous: false }, doubtful ? { notice: "No estoy seguro de lo que escuché. Revisa el texto antes de enviarlo." } : {}),
          effect: { type: "review", text, reason: doubtful ? "low_confidence" : "requested" } };
      }
      return { state: { ...delivered, phase: "processing", notice: undefined, error: undefined }, effect: { type: "submit", text } };
    }
    case "reply":
      if (state.phase !== "processing") return { state };
      // Una propuesta financiera apaga la conversación continua (regla de producción, Prompt 047): el comerciante
      // revisa VARK Confirm sin micrófono abierto y la reactiva cuando quiera.
      if (event.offer) return { state: { ...state, phase: "awaiting_confirmation", continuous: false,
        notice: state.continuous ? "Conversación continua en pausa: revisa la propuesta en VARK Confirm." : state.notice } };
      if (event.audio) return { state: { ...state, phase: "speaking" } };
      return next(state, rearmAfterTextMs);
    case "playback-end":
      return state.phase === "speaking" ? next(state, rearmAfterSpeechMs) : { state };
    case "review-closed":
      return state.phase === "awaiting_confirmation" ? next(state, rearmAfterTextMs) : { state };
    case "recoverable-error":
      if (state.continuous && state.retries < maxRetries) {
        const retries = state.retries + 1;
        return { state: { ...state, phase: "recovering", retries, notice: "Reconectando el reconocimiento de voz…" },
          effect: { type: "listen", delayMs: retryDelayMs(retries) } };
      }
      return { state: { ...state, phase: "error", continuous: false, retries: 0, error: event.message, notice: undefined }, effect: { type: "close-mic" } };
    case "fatal-error":
      // Permiso revocado o micrófono ausente: reintentar no sirve y el modo continuo se apaga.
      return { state: { ...state, phase: "error", continuous: false, retries: 0, emptyTurns: 0, error: event.message, notice: undefined }, effect: { type: "close-mic" } };
    case "cancel":
    case "hidden":
      return {
        state: quiet({ ...state, continuous: false, emptyTurns: 0, retries: 0 },
          state.phase === "processing" || state.phase === "awaiting_confirmation" || state.phase === "speaking" ? { phase: state.phase } : {}),
        effect: { type: "close-mic" },
      };
  }
}
