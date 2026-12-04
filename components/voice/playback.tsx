"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Spoken } from "@/lib/voice/server";

export function useVoicePlayback() {
  const context = useRef<AudioContext>(null);
  const source = useRef<AudioBufferSourceNode>(null);
  const version = useRef(0);
  const [playing, setPlaying] = useState<string>();
  const [failure, setFailure] = useState<{ id: string; message: string }>();

  const interrupt = useCallback(() => {
    version.current++;
    const node = source.current;
    source.current = null;
    if (node) { node.onended = null; node.stop(); node.disconnect(); }
  }, []);

  const stop = useCallback(() => { interrupt(); setPlaying(undefined); setFailure(undefined); }, [interrupt]);
  const arm = useCallback(() => {
    try {
      context.current ??= new AudioContext();
      if (context.current.state !== "running") void context.current.resume().catch(() => undefined);
    } catch { /* Surface the error when playback is requested. */ }
  }, []);

  useEffect(() => () => {
    interrupt();
    if (context.current) void context.current.close().catch(() => undefined);
    context.current = null;
  }, [interrupt]);

  const play = useCallback(async (id: string, spoken: Spoken) => {
    stop();
    const ticket = version.current;
    const ctx = context.current;
    try {
      if (!ctx) throw new Error("blocked");
      const bytes = Uint8Array.from(atob(spoken.audio), char => char.charCodeAt(0));
      const buffer = await ctx.decodeAudioData(bytes.buffer);
      if (version.current !== ticket) return;
      if (ctx.state !== "running") throw new Error("blocked");
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.start();
      source.current = node;
      setPlaying(id);
      node.onended = () => {
        node.disconnect();
        if (source.current === node) { source.current = null; setPlaying(undefined); }
      };
    } catch (error) {
      if (version.current !== ticket) return;
      setFailure({ id, message: error instanceof Error && error.message === "blocked"
        ? "El navegador bloqueó el audio automático. Pulsa Escuchar respuesta."
        : "No se pudo reproducir el audio de esta respuesta. Puedes leerla en pantalla." });
    }
  }, [stop]);
  return { arm, play, stop, playing, failure };
}

const synthesisErrors: Record<string, string> = {
  disabled: "La síntesis de voz está desactivada.", no_voice: "No hay una voz de Cartesia configurada.",
  budget: "Se agotó el presupuesto mensual de voz.", rate: "Espera un momento antes de usar la voz.",
  credits: "Cartesia rechazó la síntesis por créditos insuficientes.", rate_limit: "Cartesia limitó temporalmente la síntesis.",
  unauthorized: "Cartesia rechazó las credenciales o los permisos de síntesis.",
  invalid_request: "Cartesia rechazó la voz, el idioma o el formato de síntesis.",
  invalid_response: "Cartesia devolvió audio vacío o incompatible.", timeout: "Cartesia tardó demasiado en devolver el audio.",
  unavailable: "No se pudo reservar el consumo de voz en el servidor.",
};

export function ResponseAudio({ id, spoken, error, playback, onPlay }: {
  id: string; spoken?: Spoken; error?: string; playback: ReturnType<typeof useVoicePlayback>; onPlay: () => void;
}) {
  const failure = playback.failure?.id === id ? playback.failure.message : undefined;
  const detail = error && (synthesisErrors[error] ?? "No se pudo sintetizar esta respuesta con Cartesia.");
  if (!spoken && !detail) return null;
  return (
    <div className="space-y-2">
      {spoken && <button type="button" className="ui-button ui-button-ghost" onClick={() => {
        if (playback.playing === id) playback.stop();
        else {
          onPlay();
          playback.arm();
          void playback.play(id, spoken);
        }
      }}>{playback.playing === id ? "Detener respuesta" : "Escuchar respuesta"}</button>}
      {(failure || detail) && <p role="alert" className="ui-alert ui-alert-error">{failure || detail}</p>}
    </div>
  );
}
