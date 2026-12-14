export type SpeechEngine = "web-speech" | "vosk" | "cartesia";
export type SpeechPreference = "auto" | SpeechEngine;

export type RecognitionError = "unsupported" | "permission" | "microphone" | "network" | "timeout" | "model" | "provider";
export type RecognitionEvent =
  | { type: "ready"; analyser?: AnalyserNode }
  | { type: "mode"; local: boolean }
  | { type: "activity" | "flushing" | "resumed" }
  | { type: "progress"; stage: "download" | "load"; percent?: number }
  | { type: "partial"; text: string }
  /** `confidence` (0–1) solo cuando el proveedor la informa. Una confianza baja manda el texto a revisión. */
  | { type: "final"; text: string; confidence?: number }
  | { type: "error"; code: RecognitionError; message?: string };

export type EmitRecognition = (event: RecognitionEvent) => void;
export type Recognizer = {
  start(): void | Promise<void>;
  stop(): void;
  abort(): void | Promise<void>;
};

const recoverableOnWeb = new Set<RecognitionError>(["unsupported", "network", "timeout", "provider"]);
export const recognitionErrorText: Record<RecognitionError, string> = {
  unsupported: "Este navegador no admite el reconocimiento de voz seleccionado. Puedes escribir tu instrucción.",
  permission: "Habilita el micrófono en el navegador o escribe tu instrucción.",
  microphone: "No se pudo abrir el micrófono. Revisa que esté conectado o escribe tu instrucción.",
  network: "Se interrumpió el servicio de voz. Puedes escribir tu instrucción.",
  timeout: "La voz tardó demasiado en estar lista. Intenta de nuevo o escribe tu instrucción.",
  model: "No se pudo preparar el modelo de voz en este dispositivo. Intenta de nuevo o escribe tu instrucción.",
  provider: "No se pudo reconocer la voz. Intenta de nuevo o escribe tu instrucción.",
};

// La captura se comparte entre el panel y el mini chat. Una concesión tardía
// de getUserMedia se libera antes de iniciar el siguiente adaptador.
let active: Recognizer | undefined;
let releasing: Promise<void> | undefined;

export function createRecognitionTurn(
  preference: SpeechPreference,
  create: (engine: SpeechEngine, emit: EmitRecognition) => Recognizer,
  emit: (engine: SpeechEngine, event: RecognitionEvent) => void,
  select: (engine: SpeechEngine) => void,
): Recognizer & { timeout(): void } {
  let current: Recognizer | undefined;
  let engine: SpeechEngine = preference === "auto" ? "web-speech" : preference;
  let sequence = 0;
  let closed = false;
  let started = false;
  let stopping = false;
  let receiveCurrent: EmitRecognition | undefined;

  function release() {
    sequence++;
    receiveCurrent = undefined;
    const adapter = current;
    current = undefined;
    if (!adapter) return releasing;
    const result = adapter.abort();
    if (result) {
      const cleanup = result.catch(() => undefined).finally(() => {
        if (releasing === cleanup) releasing = undefined;
      });
      releasing = cleanup;
    }
    return releasing;
  }

  function abort() {
    closed = true;
    if (active === turn) active = undefined;
    return release();
  }

  function launch() {
    if (closed) return;
    const token = ++sequence;
    const receive: EmitRecognition = event => {
      if (closed || token !== sequence) return;
      if (event.type === "error" && preference === "auto" && engine === "web-speech" && !stopping && recoverableOnWeb.has(event.code)) {
        const cleanup = release();
        engine = "vosk";
        select(engine);
        if (cleanup) void cleanup.then(launch);
        else launch();
        return;
      }
      if (event.type === "final" || event.type === "error") abort();
      emit(engine, event);
    };
    receiveCurrent = receive;
    try {
      current = create(engine, receive);
      const result = current.start();
      if (result) void result.catch(() => receive({ type: "error", code: "provider" }));
    } catch {
      receive({ type: "error", code: "provider" });
    }
  }

  const turn = {
    start() {
      if (closed || started) return;
      started = true;
      active?.abort();
      active = turn;
      select(engine);
      if (releasing) void releasing.then(launch);
      else launch();
    },
    stop() {
      if (closed || stopping) return;
      stopping = true;
      try { current?.stop(); }
      catch { receiveCurrent?.({ type: "error", code: "provider" }); }
    },
    timeout() {
      if (closed) return;
      if (receiveCurrent) receiveCurrent({ type: "error", code: "timeout" });
      else {
        abort();
        emit(engine, { type: "error", code: "timeout" });
      }
    },
    abort,
  };
  return turn;
}
