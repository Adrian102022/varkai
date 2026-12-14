import { silenceFor } from "./endpointing.ts";
import type { EmitRecognition, RecognitionError, Recognizer } from "./recognition.ts";

type BrowserRecognition = SpeechRecognition & { processLocally?: boolean };
type RecognitionConstructor = {
  new(): BrowserRecognition;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
};
type RecognitionWindow = { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
const language = "es-MX";

export function speechRecognitionConstructor(scope = globalThis as RecognitionWindow) {
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export async function hasLocalSpeech(Constructor = speechRecognitionConstructor()) {
  if (!Constructor?.available) return false;
  try {
    return await Constructor.available({ langs: [language], processLocally: true }) === "available";
  } catch {
    return false;
  }
}

function browserError(error: string): RecognitionError {
  switch (error) {
    case "not-allowed": return "permission";
    case "audio-capture": return "microphone";
    case "network": return "network";
    case "bad-grammar":
    case "language-not-supported":
    case "service-not-allowed": return "unsupported";
    default: return "provider";
  }
}

export type WebSpeechOptions = {
  /**
   * Fin de turno propio. Con un valor, el reconocimiento queda en modo continuo y el turno termina
   * tras `endpointMs` sin resultados nuevos. Así una pausa breve a mitad de una instrucción larga
   * («cobra trescientos… cincuenta a María») no corta la frase, como ocurre con `continuous = false`.
   */
  endpointMs?: number;
  /** Pausa más larga cuando lo último recibido es un parcial: el proveedor todavía no cierra la frase. */
  interimEndpointMs?: number;
  /** Pausa cuando la frase final quedó abierta («cobra trescientos…»). Por defecto, `endpointMs`. */
  openEndpointMs?: number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
};

type ResultList = ArrayLike<ArrayLike<{ transcript: string; confidence?: number }> & { isFinal: boolean }>;

/** Texto final acumulado, texto visible y la menor confianza informada (0 cuando el navegador no la da). */
export function readResults(list: ResultList) {
  const results = Array.from(list);
  const finals = results.filter(result => result.isFinal);
  const finalText = finals.map(result => result[0].transcript.trim()).filter(Boolean).join(" ");
  const visible = results.map(result => result[0].transcript.trim()).filter(Boolean).join(" ");
  const scores = finals.map(result => result[0].confidence ?? 0).filter(score => score > 0);
  return { finalText, visible, pending: finals.length < results.length, confidence: scores.length ? Math.min(...scores) : undefined };
}

export function createWebSpeech(
  emit: EmitRecognition,
  localAvailable: boolean,
  Constructor = speechRecognitionConstructor(),
  options: WebSpeechOptions = {},
): Recognizer {
  let recognition: BrowserRecognition | undefined;
  let live = false;
  let audioEnded = false;
  let closed = false;
  let ended: Promise<void> | undefined;
  let finish = () => {};
  const endpointing = options.endpointMs !== undefined && options.endpointMs > 0;
  const setTimer = options.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms));
  const clearTimer = options.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let endpoint: unknown;
  let heard = { finalText: "", visible: "", confidence: undefined as number | undefined };
  let delivered = false;

  const deliver = () => {
    if (closed || delivered) return;
    delivered = true;
    // Si el navegador cerró sin consolidar el último parcial, se usa lo que mostró: el usuario lo vio en pantalla.
    const text = heard.finalText || heard.visible;
    emit(heard.confidence === undefined || !text ? { type: "final", text } : { type: "final", text, confidence: heard.confidence });
  };
  const closeTurn = () => {
    if (endpoint !== undefined) clearTimer(endpoint);
    endpoint = undefined;
    if (!live || closed) return;
    emit({ type: "flushing" });
    try { recognition?.stop(); } catch { /* onend entrega lo acumulado */ }
  };

  const endSession = () => {
    audioEnded = true;
    live = false;
    if (endpoint !== undefined) clearTimer(endpoint);
    endpoint = undefined;
    finish();
  };

  return {
    start() {
      if (closed || live) return;
      if (!Constructor) {
        emit({ type: "error", code: "unsupported" });
        return;
      }
      const api = new Constructor();
      recognition = api;
      const local = localAvailable && "processLocally" in api;
      api.lang = language;
      api.continuous = endpointing;
      api.interimResults = true;
      if (local) api.processLocally = true;
      ended = new Promise(resolve => { finish = resolve; });
      api.onaudiostart = () => {
        if (!closed) emit({ type: "ready" });
      };
      api.onaudioend = () => {
        audioEnded = true;
        if (closed) endSession();
      };
      api.onspeechstart = () => { if (!closed) emit({ type: "activity" }); };
      api.onresult = event => {
        if (closed) return;
        if (endpointing) {
          const read = readResults(event.results as unknown as ResultList);
          heard = read;
          emit({ type: "partial", text: read.visible });
          if (endpoint !== undefined) clearTimer(endpoint);
          const wait = read.pending ? options.interimEndpointMs ?? options.endpointMs! * 2
            : silenceFor(read.finalText, options.endpointMs!, options.openEndpointMs ?? options.endpointMs!);
          endpoint = setTimer(closeTurn, wait);
          return;
        }
        const results = Array.from(event.results);
        const final = results.filter(result => result.isFinal).map(result => result[0].transcript).join(" ");
        if (final.trim()) emit({ type: "final", text: final });
        else emit({ type: "partial", text: results.map(result => result[0].transcript).join(" ") });
      };
      api.onend = () => {
        endSession();
        if (endpointing) deliver();
        else if (!closed) emit({ type: "final", text: "" });
      };
      api.onerror = event => {
        if (event.error === "aborted") {
          endSession();
          if (endpointing) deliver();
          else if (!closed) emit({ type: "final", text: "" });
          return;
        }
        if (closed) return;
        if (event.error === "no-speech") {
          if (endpointing) deliver();
          else emit({ type: "final", text: "" });
        }
        else emit({ type: "error", code: browserError(event.error) });
      };
      emit({ type: "mode", local });
      live = true;
      try {
        api.start();
      } catch (error) {
        endSession();
        emit({ type: "error", code: error instanceof DOMException && error.name === "NotAllowedError" ? "permission" : "provider" });
      }
    },
    stop() {
      if (!live || closed) return;
      if (endpointing) closeTurn();
      else recognition?.stop();
    },
    abort() {
      if (closed) return;
      closed = true;
      if (!live) return;
      try {
        recognition?.abort();
        // Si el navegador ya cerró la fuente, puede quedar pendiente el evento end del servicio.
        if (audioEnded) return;
        return ended;
      } catch {
        endSession();
      }
    },
  };
}
