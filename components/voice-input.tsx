"use client";

import { useEffect, useRef, useState } from "react";
import { MotionSpinner, VoiceMotionIndicator } from "@/components/motion/feedback";

type VoiceState =
  | { phase: "idle" | "starting" | "listening" | "stopping" | "done" }
  | { phase: "error"; message: string };

const voiceMessages = {
  idle: "Micrófono apagado.",
  starting: "Abriendo el micrófono…",
  listening: "Escuchando…",
  stopping: "Terminando el dictado…",
  done: "Dictado listo. Puedes editar el texto.",
};

const buttonLabels = {
  idle: "Activar micrófono",
  starting: "Cancelar dictado",
  listening: "Detener dictado",
  stopping: "Deteniendo dictado…",
  done: "Activar micrófono",
  error: "Activar micrófono",
};

function recognitionError(code: string): string {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "El navegador bloqueó el micrófono o el dictado. Revisa los permisos o usa el campo de texto.";
    case "audio-capture":
      return "No se encontró un micrófono disponible. Revisa que esté conectado o escribe tu instrucción.";
    case "no-speech":
      return "No se detectó voz. Intenta de nuevo o escribe tu instrucción.";
    case "network":
      return "No se pudo conectar con el servicio de voz. Revisa tu conexión o escribe tu instrucción.";
    case "language-not-supported":
      return "El dictado en español de México no está disponible en este navegador. Puedes escribir tu instrucción.";
    default:
      return "Se interrumpió el dictado. Intenta de nuevo o escribe tu instrucción.";
  }
}

export function VoiceInput() {
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<VoiceState>({ phase: "idle" });
  const activeRecognition = useRef<SpeechRecognition | null>(null);

  useEffect(() => {
    return () => {
      const recognition = activeRecognition.current;
      activeRecognition.current = null;
      recognition?.abort();
    };
  }, []);

  function toggleDictation() {
    if (voice.phase === "stopping") return;

    const active = activeRecognition.current;
    if (active) {
      if (voice.phase === "starting") {
        activeRecognition.current = null;
        active.abort();
        setVoice({ phase: "idle" });
      } else {
        setVoice({ phase: "stopping" });
        active.stop();
      }
      return;
    }

    if (!window.isSecureContext) {
      setVoice({ phase: "error", message: "Abre la app con HTTPS o en localhost para usar el micrófono. También puedes escribir tu instrucción." });
      return;
    }

    const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      setVoice({ phase: "error", message: "Este navegador no admite el dictado. Puedes escribir tu instrucción." });
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "es-MX";
    recognition.continuous = false;
    recognition.interimResults = false;
    let hasTranscript = false;

    recognition.onstart = () => {
      if (activeRecognition.current === recognition) setVoice({ phase: "listening" });
    };

    recognition.onresult = (event) => {
      if (activeRecognition.current !== recognition) return;

      const transcript = Array.from(event.results)
        .slice(event.resultIndex)
        .filter((result) => result.isFinal)
        .map((result) => result[0].transcript.trim())
        .filter(Boolean)
        .join(" ");

      if (transcript) {
        hasTranscript = true;
        setText((current) => {
          const separator = current && !/\s$/u.test(current) ? " " : "";
          return current + separator + transcript;
        });
      }
    };

    recognition.onerror = (event) => {
      if (activeRecognition.current !== recognition) return;

      activeRecognition.current = null;
      setVoice({ phase: "error", message: recognitionError(event.error) });
    };

    recognition.onend = () => {
      if (activeRecognition.current !== recognition) return;

      activeRecognition.current = null;
      setVoice(hasTranscript ? { phase: "done" } : { phase: "error", message: recognitionError("no-speech") });
    };

    activeRecognition.current = recognition;
    setVoice({ phase: "starting" });
    try {
      recognition.start();
    } catch {
      activeRecognition.current = null;
      setVoice({ phase: "error", message: "No se pudo iniciar el dictado. Intenta de nuevo o escribe tu instrucción." });
    }
  }

  const dictating = voice.phase === "starting" || voice.phase === "listening" || voice.phase === "stopping";

  return (
    <section id="dictado" tabIndex={-1} aria-labelledby="dictado-titulo" className="min-w-0 scroll-mt-4 rounded-panel">
      <div className="flex items-start gap-3 px-1 pt-1 pb-4 sm:px-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-control bg-mint text-ink"><VoiceMotionIndicator decorative state={dictating ? "listening" : "idle"} /></span>
        <div>
          <h2 id="dictado-titulo" className="text-lg font-semibold tracking-tight">Prueba el dictado</h2>
          <p className="mt-0.5 text-sm leading-relaxed text-on-dark">Habla en español de México o escribe.</p>
        </div>
      </div>

      <div className="ui-surface space-y-3.5 p-4 text-ink sm:p-5">
        <div>
          <label htmlFor="instruccion" className="block text-sm font-semibold">Tu instrucción</label>
          <textarea
            id="instruccion"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={3}
            placeholder="Escribe aquí o usa el micrófono…"
            aria-describedby="nota-dictado"
            className="ui-input mt-1.5 min-h-28 w-full resize-y leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <button
            type="button"
            onClick={toggleDictation}
            aria-disabled={voice.phase === "stopping"}
            className="ui-button ui-button-primary w-full aria-disabled:cursor-wait aria-disabled:opacity-65 sm:w-auto"
          >
            <svg aria-hidden="true" className="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {dictating ? (
                <rect x="6" y="6" width="12" height="12" rx="2" />
              ) : (
                <>
                  <rect x="9" y="3" width="6" height="12" rx="3" />
                  <path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6" />
                </>
              )}
            </svg>
            {buttonLabels[voice.phase]}
          </button>
          <p role="status" aria-atomic="true" className={"flex items-center gap-2 " + (voice.phase === "error" ? "ui-alert ui-alert-error w-full" : "text-sm text-muted")}>
            {voice.phase === "starting" || voice.phase === "stopping" ? <MotionSpinner /> : (
              null
            )}
            {voice.phase === "error" ? voice.message : voiceMessages[voice.phase]}
          </p>
        </div>

        <p className="rounded-control bg-receipt px-3 py-2.5 text-sm leading-relaxed"><strong>Ejemplo</strong> «Registra un adeudo de 200 pesos para Carlos».</p>

        <p id="nota-dictado" className="text-xs leading-relaxed text-muted">
          El texto queda en esta pantalla. Tu navegador puede enviar el audio a su servicio de voz.
        </p>
      </div>
    </section>
  );
}
