"use client";

import { useCallback, useEffect, useId, useRef, useState, type RefObject } from "react";
import { createContinuousVoiceCycle } from "@/lib/voice/continuous";
import { canSendNow } from "@/lib/resilience/connection";
import type { VoiceHandle } from "./vark-voice";

type VoiceTurn = (text: string, options: { onAudioFinished: (naturalEnd: boolean) => void }) => Promise<void>;

export function useContinuousVoice(eligible: boolean, scope: string, voice: RefObject<VoiceHandle | null>) {
  const [enabled, setEnabled] = useState(false);
  const [cycle] = useState(createContinuousVoiceCycle);
  const active = useRef(false);
  const stop = useCallback(() => {
    cycle.stop();
    setEnabled(false);
  }, [cycle]);

  useEffect(() => {
    if (eligible) active.current = true;
    const handle = voice.current;
    const close = () => {
      if (!cycle.isEnabled()) return;
      stop();
      voice.current?.suspend();
    };
    const onVisibility = () => { if (document.hidden) close(); };
    let current = true;
    queueMicrotask(() => { if (current) setEnabled(false); });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("offline", close);
    window.addEventListener("pagehide", close);
    return () => {
      current = false;
      active.current = false;
      if (cycle.isEnabled()) {
        cycle.stop();
        handle?.suspend();
      }
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("offline", close);
      window.removeEventListener("pagehide", close);
      // VarkVoice libera la captura al desmontarse o al abrir VARK Confirm.
    };
  }, [cycle, eligible, scope, stop, voice]);

  function toggle() {
    if (enabled) {
      stop();
      voice.current?.suspend();
    } else if (active.current && canSendNow(eligible) && !document.hidden) {
      cycle.enable();
      setEnabled(true);
    }
  }

  function submit(text: string, send: VoiceTurn) {
    if (!active.current || !canSendNow(eligible) || document.hidden) return false;
    const ticket = cycle.waitForAudio();
    if (ticket === null) return false;
    void send(text, {
      onAudioFinished(naturalEnd) {
        const result = cycle.finish(ticket, naturalEnd && active.current && canSendNow(eligible) && !document.hidden);
        if (result === "stale") return;
        if (result === "stop" || !voice.current?.restartListening?.()) stop();
      },
    }).catch(stop);
    return true;
  }

  return { enabled: eligible && enabled, available: eligible, toggle, stop, submit };
}

export function ContinuousVoiceToggle({ enabled, available, onToggle }: { enabled: boolean; available: boolean; onToggle: () => void }) {
  const hint = useId();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button type="button" aria-pressed={enabled} aria-describedby={hint} disabled={!available} onClick={onToggle}
        className={"ui-button ui-button-secondary min-h-11 px-3 text-xs " + (enabled ? "border-action bg-mist" : "")}>
        Conversación continua
      </button>
      <p id={hint} className="text-xs text-muted">
        {enabled ? "Activada. El micrófono se vuelve a abrir después de cada respuesta hablada."
          : "Al activarla, VARK AI envía el dictado al terminar y vuelve a escuchar después de hablar."}
      </p>
    </div>
  );
}
