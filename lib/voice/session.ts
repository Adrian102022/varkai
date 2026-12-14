// Máquina de estados pura de VARK Voice. Conversación por turnos con activación explícita del micrófono.
export type VoicePhase = "idle" | "connecting" | "listening" | "transcribing" | "interpreting" | "awaiting" | "speaking" | "recovering" | "error";
export type VoiceSession = { phase: VoicePhase; partial: string; final: string; error?: string };
export type VoiceEvent =
  | { type: "start" } | { type: "retrying" } | { type: "connected" } | { type: "speech-started" } | { type: "partial"; text: string }
  | { type: "eager" } | { type: "resume" } | { type: "final"; text: string } | { type: "cancel" } | { type: "silence" }
  | { type: "reply"; offer: boolean; audio: boolean } | { type: "playback-end" } | { type: "stop-playback" }
  | { type: "review-closed" } | { type: "failure"; message: string };

export const phaseLabels: Record<VoicePhase, string> = {
  idle: "Disponible", connecting: "Conectando", listening: "Escuchando", transcribing: "Transcribiendo",
  interpreting: "Procesando", awaiting: "Esperando confirmación", speaking: "Respondiendo", recovering: "Reconectando", error: "Error",
};

export const initialVoice: VoiceSession = { phase: "idle", partial: "", final: "" };
const capturing = new Set<VoicePhase>(["connecting", "listening", "transcribing"]);

export function micOpen(phase: VoicePhase) {
  return capturing.has(phase);
}

export function appendDictation(draft: string, transcript: string) {
  const separator = draft && !/\s$/.test(draft) ? " " : "";
  const remaining = 500 - draft.length - separator.length;
  const addition = transcript.trim().slice(0, Math.max(0, remaining)).trimEnd();
  return addition ? draft + separator + addition : draft;
}

/** `submit` solo aparece con una transcripción final: los parciales nunca se interpretan. */
export function reduceVoice(state: VoiceSession, event: VoiceEvent): { state: VoiceSession; submit?: string; closeMic?: boolean } {
  switch (event.type) {
    case "start":
      return ["idle", "error"].includes(state.phase) ? { state: { phase: "connecting", partial: "", final: "" } } : { state };
    case "retrying":
      return capturing.has(state.phase) ? { state: { phase: "connecting", partial: "", final: "" } } : { state };
    case "connected":
      return state.phase === "connecting" ? { state: { ...state, phase: "listening" } } : { state };
    case "speech-started": case "resume":
      return capturing.has(state.phase) ? { state: { ...state, phase: "listening" } } : { state };
    case "partial":
      return capturing.has(state.phase) ? { state: { ...state, phase: "listening", partial: event.text } } : { state };
    case "eager":
      return capturing.has(state.phase) ? { state: { ...state, phase: "transcribing" } } : { state };
    case "final":
      if (!capturing.has(state.phase)) return { state };
      if (!event.text.trim()) return reduceVoice(state, { type: "silence" });
      return { state: { phase: "interpreting", partial: "", final: event.text.trim() }, submit: event.text.trim(), closeMic: true };
    case "cancel":
      return { state: initialVoice, closeMic: capturing.has(state.phase) };
    case "silence":
      return capturing.has(state.phase) ? { state: { ...initialVoice, error: "No escuché nada. Vuelve a intentarlo o escribe tu instrucción." }, closeMic: true } : { state };
    case "reply":
      if (state.phase !== "interpreting" && state.phase !== "awaiting") return { state };
      // Una operación importante suspende la voz hasta que VARK Confirm se cierre.
      if (event.offer) return { state: { ...state, phase: "awaiting" } };
      return { state: { ...state, phase: event.audio ? "speaking" : "idle" } };
    case "playback-end": case "stop-playback":
      return state.phase === "speaking" ? { state: { ...state, phase: "idle" } } : { state };
    case "review-closed":
      return state.phase === "awaiting" ? { state: { ...state, phase: "idle" } } : { state };
    case "failure":
      return { state: { phase: "error", partial: "", final: state.final, error: event.message }, closeMic: true };
  }
}
