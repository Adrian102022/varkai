"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Spoken } from "@/lib/voice/server";

export function useVoicePlayback() {
  const context = useRef<AudioContext>(null);
  const source = useRef<AudioBufferSourceNode>(null);
  const decodedCache = useRef(new Map<string, AudioBuffer>());
  const activeId = useRef<string | undefined>(undefined);
  const version = useRef(0);
  const completion = useRef<((naturalEnd: boolean) => void) | undefined>(undefined);
  const isActive = useCallback(() => activeId.current !== undefined, []);
  const [playing, setPlaying] = useState<string>();
  const [paused, setPaused] = useState<string>();
  const [loading, setLoading] = useState<string>();
  const [failure, setFailure] = useState<{ id: string; message: string }>();

  const interrupt = useCallback(() => {
    version.current++;
    activeId.current = undefined;
    const node = source.current;
    source.current = null;
    if (node) { node.onended = null; node.stop(); node.disconnect(); }
    const callback = completion.current;
    completion.current = undefined;
    callback?.(false);
  }, []);

  const stop = useCallback(() => {
    interrupt();
    setPlaying(undefined);
    setPaused(undefined);
    setLoading(undefined);
    setFailure(undefined);
    if (context.current?.state === "suspended") {
      void context.current.resume().catch(() => undefined);
    }
  }, [interrupt]);

  const arm = useCallback(() => {
    try {
      context.current ??= new AudioContext();
      if (context.current.state !== "running") void context.current.resume().catch(() => undefined);
    } catch { /* Surface the error when playback is requested. */ }
  }, []);

  const pause = useCallback(async () => {
    const ctx = context.current;
    const current = activeId.current;
    if (!ctx || !source.current || !current || ctx.state !== "running") return;
    try {
      await ctx.suspend();
      setPlaying(undefined);
      setPaused(current);
    } catch {
      /* Keep current state if browser declines suspend. */
    }
  }, []);

  const resume = useCallback(async () => {
    const ctx = context.current;
    const current = activeId.current;
    if (!ctx || !source.current || !current) return;
    try {
      await ctx.resume();
      setPaused(undefined);
      setPlaying(current);
    } catch {
      setFailure({ id: current, message: "No se pudo reanudar el audio. Pulsa Escuchar respuesta." });
    }
  }, []);

  useEffect(() => () => {
    interrupt();
    decodedCache.current.clear();
    if (context.current) void context.current.close().catch(() => undefined);
    context.current = null;
  }, [interrupt]);

  const play = useCallback(async (id: string, spoken: Spoken, onFinished?: (naturalEnd: boolean) => void) => {
    stop();
    const ticket = version.current;
    const ctx = context.current;
    activeId.current = id;
    completion.current = onFinished;
    setLoading(id);
    try {
      if (!ctx) throw new Error("blocked");
      const cacheKey = spoken.audioUrl ?? spoken.audio ?? "";
      if (!cacheKey) throw new Error("missing_audio");
      let buffer = decodedCache.current.get(cacheKey);
      if (!buffer) {
        let rawBuffer: ArrayBuffer;
        if (spoken.audioUrl) {
          const response = await fetch(spoken.audioUrl, { cache: "force-cache" });
          if (!response.ok) throw new Error("audio_unavailable");
          rawBuffer = await response.arrayBuffer();
        } else if (spoken.audio) {
          rawBuffer = Uint8Array.from(atob(spoken.audio), char => char.charCodeAt(0)).buffer;
        } else {
          throw new Error("missing_audio");
        }
        buffer = await ctx.decodeAudioData(rawBuffer);
        if (decodedCache.current.size >= 24) {
          const oldest = decodedCache.current.keys().next().value;
          if (oldest !== undefined) decodedCache.current.delete(oldest);
        }
        decodedCache.current.set(cacheKey, buffer);
      }
      if (version.current !== ticket) return;
      if (ctx.state === "suspended") await ctx.resume();
      if (version.current !== ticket) return;
      if (ctx.state !== "running") throw new Error("blocked");
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      source.current = node;
      setLoading(undefined);
      setPaused(undefined);
      setPlaying(id);
      node.onended = () => {
        node.disconnect();
        if (source.current === node) {
          source.current = null;
          activeId.current = undefined;
          setPlaying(undefined);
          setPaused(undefined);
          const callback = completion.current;
          completion.current = undefined;
          // Deja que el navegador termine de despachar el evento de reproducción antes de abrir el micrófono.
          window.setTimeout(() => callback?.(version.current === ticket), 0);
        }
      };
      node.start();
    } catch (error) {
      if (version.current !== ticket) return;
      if (source.current) {
        source.current.onended = null;
        source.current.disconnect();
        source.current = null;
      }
      activeId.current = undefined;
      const callback = completion.current;
      completion.current = undefined;
      callback?.(false);
      setLoading(undefined);
      setPlaying(undefined);
      setFailure({ id, message: error instanceof Error && error.message === "blocked"
        ? "El navegador bloqueó el audio automático. Pulsa Escuchar respuesta."
        : "No se pudo reproducir el audio de esta respuesta. Puedes leerla en pantalla." });
    }
  }, [stop]);

  return { arm, play, pause, resume, stop, playing, paused, loading, failure, isActive };
}

const synthesisErrors: Record<string, string> = {
  disabled: "La síntesis de voz está desactivada.",
  no_voice: "Falta configurar la voz o la clave de ElevenLabs en el servidor.",
  rate: "Espera un momento antes de solicitar otro audio.",
  credits: "Se agotó la cuota disponible en ElevenLabs. La respuesta sigue disponible en texto.",
  rate_limit: "ElevenLabs limitó temporalmente las solicitudes. Espera unos segundos e inténtalo de nuevo.",
  unauthorized: "ElevenLabs rechazó la clave de API configurada en el servidor.",
  invalid_request: "ElevenLabs rechazó la voz, el modelo o el texto de síntesis.",
  invalid_response: "ElevenLabs devolvió audio vacío o incompatible.",
  provider: "Error al conectar con ElevenLabs. La respuesta sigue disponible en texto.",
  timeout: "No se recibió respuesta a tiempo de ElevenLabs. Revisa la conexión e inténtalo de nuevo.",
  aborted: "Se canceló la generación de audio.",
  unavailable: "El servicio de síntesis de voz no está disponible temporalmente. Puedes continuar por escrito.",
};

export function ResponseAudio({ id, spoken, error, playback, onPlay }: {
  id: string; spoken?: Spoken; error?: string; playback: ReturnType<typeof useVoicePlayback>; onPlay: () => void;
}) {
  const failure = playback.failure?.id === id ? playback.failure.message : undefined;
  const detail = error && (synthesisErrors[error] ?? "No se pudo sintetizar esta respuesta con ElevenLabs.");
  const isPlaying = playback.playing === id;
  const isPaused = playback.paused === id;
  const isLoading = playback.loading === id;

  if (!spoken && !detail) return null;
  return (
    <div className="space-y-2">
      {spoken && (
        <div className="flex flex-wrap items-center gap-2">
          {isPlaying ? (
            <>
              <button type="button" className="ui-button ui-button-secondary" onClick={() => void playback.pause()}>
                Pausar audio
              </button>
              <button type="button" className="ui-button ui-button-ghost" onClick={() => playback.stop()}>
                Detener respuesta
              </button>
            </>
          ) : isPaused ? (
            <>
              <button type="button" className="ui-button ui-button-secondary" onClick={() => void playback.resume()}>
                Reanudar audio
              </button>
              <button type="button" className="ui-button ui-button-ghost" onClick={() => playback.stop()}>
                Detener respuesta
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isLoading}
              className="ui-button ui-button-ghost"
              onClick={() => {
                onPlay();
                playback.arm();
                void playback.play(id, spoken);
              }}
            >
              {isLoading ? "Preparando audio…" : "Escuchar respuesta"}
            </button>
          )}
          <span role="status" className="text-xs text-muted">
            {isPlaying ? "Reproduciendo audio" : isPaused ? "Audio en pausa" : ""}
          </span>
        </div>
      )}
      {(failure || detail) && <p role="alert" className="ui-alert ui-alert-error">{failure || detail}</p>}
    </div>
  );
}
