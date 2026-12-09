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

export function createWebSpeech(
  emit: EmitRecognition,
  localAvailable: boolean,
  Constructor = speechRecognitionConstructor(),
): Recognizer {
  let recognition: BrowserRecognition | undefined;
  let live = false;
  let audioEnded = false;
  let closed = false;
  let ended: Promise<void> | undefined;
  let finish = () => {};

  const endSession = () => {
    audioEnded = true;
    live = false;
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
      api.continuous = false;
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
        const results = Array.from(event.results);
        const final = results.filter(result => result.isFinal).map(result => result[0].transcript).join(" ");
        if (final.trim()) emit({ type: "final", text: final });
        else emit({ type: "partial", text: results.map(result => result[0].transcript).join(" ") });
      };
      api.onend = () => {
        endSession();
        if (!closed) emit({ type: "final", text: "" });
      };
      api.onerror = event => {
        if (event.error === "aborted") {
          endSession();
          if (!closed) emit({ type: "final", text: "" });
          return;
        }
        if (closed) return;
        if (event.error === "no-speech") emit({ type: "final", text: "" });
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
      if (live && !closed) recognition?.stop();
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
