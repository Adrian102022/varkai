"use client";

import type { ReactNode } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import type { VoicePresentation } from "@/components/voice/vark-voice";

const voiceActions = {
  idle: "Activar micrófono de VARK AI",
  connecting: "Cancelar preparación del micrófono",
  listening: "Terminar dictado",
  transcribing: "Cancelar dictado",
  interpreting: "Procesando instrucción",
  awaiting: "Operación pendiente de autorización",
  speaking: "Interrumpir la respuesta y hablar",
  recovering: "Cancelar la reconexión del micrófono",
  error: "Reintentar micrófono de VARK AI",
} as const;

export function AssistantLauncher({ voice, pendingOffer, bindChat, bindMic, onChat, onVoice, panel }: {
  voice?: VoicePresentation;
  pendingOffer: boolean;
  bindChat: (element: HTMLButtonElement | null) => void;
  bindMic: (element: HTMLButtonElement | null) => void;
  onChat: () => void;
  onVoice: () => void;
  panel?: ReactNode;
}) {
  const phase = voice?.phase ?? "idle";
  const acquiring = phase === "connecting";
  const listening = phase === "listening";
  const pending = phase === "transcribing" || phase === "interpreting" || phase === "recovering";
  const error = phase === "error";
  const showStatus = Boolean(voice && phase !== "idle" && !panel);
  const privacyVisible = acquiring || listening || phase === "transcribing";
  const status = phase === "interpreting" ? "Procesando instrucción"
    : phase === "speaking" ? "Reproduciendo respuesta" : voice?.label;

  return (
    <div className="vark-assistant-dock print:hidden">
      {panel}
      {showStatus && (
        <div className="vark-assistant-float-panel space-y-1 rounded-panel border border-line bg-paper px-3.5 py-2.5 text-sm text-ink shadow-float">
          <p role={error ? "alert" : "status"} className={error ? "font-semibold text-error-text" : "font-semibold"}>
            {voice?.error ?? status}
          </p>
          {voice?.downloadPercent !== undefined && (
            <progress aria-label="Descarga del modelo de voz" className="w-full accent-action" max={100} value={voice.downloadPercent} />
          )}
          {voice?.partial && <p className="line-clamp-2 wrap-anywhere text-muted">{voice.partial}</p>}
          {voice?.notice && !voice.error && <p className="text-xs text-muted">{voice.notice}</p>}
          {privacyVisible && <p className="text-xs leading-snug text-muted">{voice?.privacy}</p>}
        </div>
      )}
      <div className="vark-assistant-actions">
        <button
          ref={bindChat}
          type="button"
          onClick={onChat}
          aria-expanded={false}
          aria-label={pendingOffer ? "Abrir asistente VARK AI. Hay una operación por revisar" : "Abrir asistente VARK AI"}
          className="vark-fab vark-launcher-chat"
        >
          <span className="vark-launcher-mark">
            <WorkspaceGlyph name="inteligencia" />
            {pendingOffer && <span className="vark-launcher-badge" aria-hidden="true" />}
          </span>
          <span className="flex min-w-0 flex-col items-start gap-1 leading-none">
            <span className="text-base font-semibold tracking-tight sm:text-lg">VARK AI</span>
            <span className="text-xs font-medium text-on-dark">Asistente</span>
          </span>
        </button>
        {voice && (
          <button
            ref={bindMic}
            type="button"
            onClick={onVoice}
            data-voice-phase={phase}
            aria-label={voiceActions[phase]}
            aria-describedby="vark-direct-voice-privacy"
            aria-disabled={phase === "interpreting" || phase === "awaiting" ? true : undefined}
            title={voiceActions[phase]}
            className="vark-fab vark-launcher-mic"
          >
            {acquiring || pending ? <MotionSpinner /> : listening || phase === "speaking" ? (
              <span className="vark-launcher-wave" aria-hidden="true"><span /><span /><span /></span>
            ) : <WorkspaceGlyph name="voz" />}
            {error && <span className="vark-launcher-error" aria-hidden="true">!</span>}
          </button>
        )}
      </div>
      {voice && <p id="vark-direct-voice-privacy" className="sr-only">{voice.privacy}</p>}
    </div>
  );
}
