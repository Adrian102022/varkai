"use client";

import { type Ref, useCallback, useEffect, useId, useImperativeHandle, useRef, useState } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { finishListening, startListening } from "@/lib/voice/actions";
import { preloadPcmWorklet, VoiceAudioPool } from "@/lib/voice/audio-engine";
import { createCartesiaRecognition } from "@/lib/voice/cartesia-recognition";
import { maxListenSeconds } from "@/lib/voice/credits";
import { createRecognitionTurn, recognitionErrorText, type RecognitionEvent, type SpeechEngine, type SpeechPreference } from "@/lib/voice/recognition";
import { initialVoice, micOpen, phaseLabels, reduceVoice, type VoiceEvent, type VoicePhase } from "@/lib/voice/session";
import { createVoskRecognition } from "@/lib/voice/vosk-recognition";
import { createWebSpeech, hasLocalSpeech } from "@/lib/voice/web-speech";

const bars = 24;
const silenceMs = 6_000;
const startupTimeout: Record<SpeechEngine, number> = { "web-speech": 16_000, vosk: 120_000, cartesia: 16_000 };

type Live = {
  turn: ReturnType<typeof createRecognitionTurn>;
  engine?: SpeechEngine;
  clickedAt: number;
  heardSpeech: boolean;
  frame?: number;
  timers: number[];
};

type Metrics = { readyMs?: number; partialMs?: number; finalMs?: number };
type Progress = Extract<RecognitionEvent, { type: "progress" }>;

export type VoiceHandle = {
  suspend: () => void;
  isListening?: () => boolean;
  restartListening?: () => boolean;
};

export type VoicePresentation = {
  phase: VoicePhase;
  label: string;
  privacy: string;
  partial: string;
  error?: string;
  downloadPercent?: number;
  toggle: () => void;
};

type VoiceProps = {
  business: string;
  speaks: boolean;
  cartesia?: boolean;
  enabled?: boolean;
  reviewOpen: boolean;
  busy: boolean;
  playing: boolean;
  playbackError: boolean;
  isPlaybackActive?: () => boolean;
  continuous?: boolean;
  onCaptureStopped?: () => void;
  compact?: boolean;
  onInterrupt: () => void;
  onStop: () => void;
  onFinal: (transcript: string) => void;
  ref?: Ref<VoiceHandle>;
};

export function useVarkVoice({ business, speaks, cartesia = false, enabled = true, reviewOpen, busy, playing, playbackError, isPlaybackActive, continuous = false, onCaptureStopped, compact = false, onInterrupt, onStop, onFinal, ref }: VoiceProps) {
  const title = useId();
  const hint = useId();
  const [session, setSession] = useState(initialVoice);
  const sessionRef = useRef(initialVoice);
  const live = useRef<Live | null>(null);
  const voiceNoticeAccepted = useRef(false);
  const localSpeech = useRef(false);
  const pool = useRef<VoiceAudioPool | null>(null);
  const levels = useRef<(HTMLSpanElement | null)[]>([]);
  const [selection, setSelection] = useState<SpeechPreference>("auto");
  const [engine, setEngine] = useState<SpeechEngine>();
  const [local, setLocal] = useState(false);
  const [progress, setProgress] = useState<Progress>();
  const [hasSamples, setHasSamples] = useState(false);
  const [metrics, setMetrics] = useState<Metrics>({});
  const deliver = useRef(onFinal);
  const captureStopped = useRef(onCaptureStopped);

  useEffect(() => { deliver.current = onFinal; captureStopped.current = onCaptureStopped; }, [onCaptureStopped, onFinal]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void hasLocalSpeech().then(available => { if (active) localSpeech.current = available; });
    return () => { active = false; };
  }, [enabled]);

  const clearTimers = useCallback((current: Live) => {
    current.timers.forEach(timer => window.clearTimeout(timer));
    current.timers = [];
  }, []);

  const teardown = useCallback(() => {
    const current = live.current;
    live.current = null;
    if (!current) return;
    clearTimers(current);
    if (current.frame !== undefined) cancelAnimationFrame(current.frame);
    void current.turn.abort();
  }, [clearTimers]);

  const dispatch = useCallback((event: VoiceEvent) => {
    const { state, closeMic, submit } = reduceVoice(sessionRef.current, event);
    sessionRef.current = state;
    setSession(state);
    if (closeMic) {
      teardown();
      setProgress(undefined);
      setHasSamples(false);
    }
    if (closeMic && !submit) captureStopped.current?.();
    if (submit) {
      deliver.current(submit);
      const next = reduceVoice(sessionRef.current, { type: "reply", offer: false, audio: false }).state;
      sessionRef.current = next;
      setSession(next);
    }
  }, [teardown]);

  const suspend = useCallback(() => {
    if (micOpen(sessionRef.current.phase)) dispatch({ type: "cancel" });
  }, [dispatch]);

  useImperativeHandle(ref, () => ({
    suspend,
    isListening: () => micOpen(sessionRef.current.phase),
    restartListening: () => begin(true),
  }));

  useEffect(() => () => {
    teardown();
    pool.current?.dispose();
    pool.current = null;
  }, [business, teardown]);

  const listening = micOpen(session.phase);
  useEffect(() => {
    if (!listening) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") suspend(); };
    const onVisibility = () => { if (document.hidden) suspend(); };
    const onOffline = () => {
      if (live.current?.engine === "cartesia") dispatch({ type: "failure", message: recognitionErrorText.network });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [dispatch, listening, suspend]);

  useEffect(() => {
    if (reviewOpen || busy || playing) suspend();
  }, [busy, playing, reviewOpen, suspend]);

  function meter(current: Live, analyser: AnalyserNode) {
    const samples = new Uint8Array(analyser.fftSize);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let last = 0;
    const draw = (time: number) => {
      if (live.current !== current) return;
      current.frame = requestAnimationFrame(draw);
      if (motion.matches || time - last < 60) return;
      last = time;
      analyser.getByteTimeDomainData(samples);
      const size = Math.floor(samples.length / bars);
      for (let bar = 0; bar < bars; bar++) {
        let sum = 0;
        for (let i = bar * size; i < (bar + 1) * size; i++) sum += ((samples[i] - 128) / 128) ** 2;
        const level = Math.min(1, Math.sqrt(sum / size) * 4);
        const element = levels.current[bar];
        if (element) element.style.transform = "scaleY(" + Math.max(0.08, level).toFixed(3) + ")";
      }
    };
    if (!motion.matches) current.frame = requestAnimationFrame(draw);
  }

  function finishCapture() {
    const current = live.current;
    if (!current) return;
    dispatch({ type: "eager" });
    clearTimers(current);
    if (current.frame !== undefined) cancelAnimationFrame(current.frame);
    setHasSamples(false);
    current.turn.stop();
    if (live.current === current) current.timers.push(window.setTimeout(() => dispatch({ type: "silence" }), 3000));
  }

  function begin(automatic = false) {
    if (!enabled || busy || reviewOpen || live.current || (automatic && isPlaybackActive?.())) return false;
    if (!voiceNoticeAccepted.current) {
      if (automatic) return false;
      const accepted = window.confirm(
        "Para reconocer el dictado, tu navegador o Cartesia pueden recibir audio según el motor. Vosk procesa en tu dispositivo. Puedes escribir sin activar el micrófono. ¿Quieres continuar con la voz?",
      );
      if (!accepted) return false;
      voiceNoticeAccepted.current = true;
    }
    const clickedAt = performance.now();
    const preference = selection === "cartesia" && !cartesia ? "auto" : selection;
    if (!automatic) onInterrupt();
    if (isPlaybackActive?.()) return false;
    setMetrics({});
    dispatch({ type: "start" });
    const turn = createRecognitionTurn(preference, (provider, emit) => {
      if (provider === "web-speech") return createWebSpeech(emit, localSpeech.current);
      pool.current ??= new VoiceAudioPool();
      if (provider === "vosk") return createVoskRecognition(emit, pool.current);
      return createCartesiaRecognition(emit, pool.current, {
        authorize: () => startListening(business),
        settle: (reservation, seconds, latency) => finishListening(business, reservation, seconds, latency),
      });
    }, (_provider, event) => {
      if (live.current !== current) return;
      const elapsed = Math.round(performance.now() - clickedAt);
      switch (event.type) {
        case "mode":
          setLocal(event.local);
          break;
        case "progress":
          setProgress(event);
          break;
        case "ready":
          if (sessionRef.current.phase !== "connecting") return;
          clearTimers(current);
          setProgress(undefined);
          setMetrics(previous => ({ ...previous, readyMs: elapsed }));
          dispatch({ type: "connected" });
          current.timers.push(window.setTimeout(() => {
            if (!current.heardSpeech && sessionRef.current.phase === "listening") dispatch({ type: "silence" });
          }, silenceMs));
          current.timers.push(window.setTimeout(finishCapture, maxListenSeconds * 1000));
          if (event.analyser) {
            setHasSamples(true);
            meter(current, event.analyser);
          }
          break;
        case "activity":
          current.heardSpeech = true;
          dispatch({ type: "speech-started" });
          break;
        case "partial": {
          const text = event.text.trim().slice(0, 500);
          if (text) {
            current.heardSpeech = true;
            setMetrics(previous => previous.partialMs === undefined ? { ...previous, partialMs: elapsed } : previous);
          }
          dispatch({ type: "partial", text });
          break;
        }
        case "flushing": dispatch({ type: "eager" }); break;
        case "resumed": dispatch({ type: "resume" }); break;
        case "final":
          if (event.text.trim()) setMetrics(previous => ({ ...previous, finalMs: elapsed }));
          dispatch({ type: "final", text: event.text.slice(0, 500) });
          break;
        case "error":
          dispatch({ type: "failure", message: event.message ?? recognitionErrorText[event.code] });
          break;
      }
    }, provider => {
      if (live.current !== current) return;
      clearTimers(current);
      if (current.frame !== undefined) cancelAnimationFrame(current.frame);
      current.heardSpeech = false;
      setHasSamples(false);
      setProgress(undefined);
      setEngine(provider);
      setLocal(provider === "vosk");
      dispatch({ type: "retrying" });
      current.timers.push(window.setTimeout(() => turn.timeout(), startupTimeout[provider]));
    });
    const current: Live = { turn, clickedAt, heardSpeech: false, timers: [] };
    live.current = current;
    void turn.start();
    return true;
  }

  const phase = listening ? session.phase : playing ? "speaking" : reviewOpen ? "awaiting"
    : busy ? "interpreting" : playbackError || session.error ? "error" : session.phase;
  const label = progress?.stage === "download" ? "Descargando modelo de voz"
    : progress?.stage === "load" ? "Preparando reconocimiento local"
      : phase === "connecting" ? "Preparando micrófono" : phaseLabels[phase];
  const tone = phase === "error" ? "bg-error-bg text-error-text" : listening ? "bg-success-bg text-success-text"
    : phase === "awaiting" ? "bg-warning-bg text-warning-ink" : phase === "idle" ? "bg-subtle text-muted" : "bg-info-bg text-info-text";
  const selected = selection === "cartesia" && !cartesia ? "auto" : selection;
  const privacy = listening && engine === "web-speech" && local ? "Tu navegador reconoce la voz en este dispositivo."
    : (listening ? engine : selected) === "vosk" ? "Vosk reconoce la voz en este dispositivo."
      : (listening ? engine : selected) === "cartesia" ? "Cartesia recibe el audio para transcribirlo."
        : "Para transcribir, tu navegador puede enviar el audio a su servicio de voz.";

  const composer = (
    <section aria-labelledby={title}
      data-stt-engine={engine} data-stt-ready-ms={metrics.readyMs} data-stt-partial-ms={metrics.partialMs} data-stt-final-ms={metrics.finalMs}
      className={compact ? "vark-voice-composer space-y-2" : "vark-voice-composer space-y-2 p-3"}>
      <p id={title} className={compact ? "sr-only" : "text-sm font-semibold text-action"}>VARK Voice</p>
      <div className="flex flex-wrap items-center gap-2">
        {listening ? (
          <button type="button" onClick={suspend} className={"ui-button ui-button-secondary " + (compact ? "min-h-11 px-3 py-2 text-xs" : "")}>
            {phase === "connecting" ? "Cancelar" : "Cancelar grabación"} <kbd className="ml-1 hidden text-xs text-muted sm:inline">Esc</kbd>
          </button>
        ) : (
          <button type="button" onClick={() => begin()} onPointerEnter={() => { if (selected !== "web-speech") void preloadPcmWorklet(); }}
            disabled={busy || reviewOpen} aria-describedby={hint}
            className={"ui-button ui-button-secondary " + (compact ? "min-h-11 px-3 py-2 text-xs" : "")}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0V5Zm-3 6a6 6 0 0 0 12 0m-6 6v4m-3 0h6" />
            </svg>
            Hablar
          </button>
        )}
        {phase === "listening" && (
          <button type="button" onClick={finishCapture}
            className={"ui-button ui-button-ghost " + (compact ? "min-h-11 px-2.5 py-2 text-xs" : "")}>Terminar dictado</button>
        )}
        <label className="inline-flex items-center gap-2 text-xs text-muted">
          <span className="sr-only">Motor de reconocimiento</span>
          <select className="ui-input min-h-11 w-auto px-2 text-xs" value={selected} disabled={listening || busy || reviewOpen}
            onChange={event => setSelection(event.target.value as SpeechPreference)}>
            <option value="auto">Automático</option>
            <option value="web-speech">Navegador</option>
            <option value="vosk">Local (Vosk)</option>
            {cartesia && <option value="cartesia">Cartesia</option>}
          </select>
        </label>
        {playing && <button type="button" onClick={onStop}
          className={"ui-button ui-button-ghost " + (compact ? "min-h-11 px-2.5 py-2 text-xs" : "")}>Detener respuesta</button>}
        <span role="status" className={"inline-flex min-h-8 items-center gap-2 rounded-full px-3 font-semibold " + (compact ? "text-xs " : "text-sm ") + tone}>
          {(phase === "interpreting" || phase === "connecting") && <MotionSpinner />}
          {label}
        </span>
        {hasSamples && <div aria-hidden="true" className="vark-voice-meter flex h-8 min-w-20 flex-1 items-center gap-0.5 motion-reduce:hidden">
          {Array.from({ length: bars }, (_, index) => (
            <span key={index} ref={element => { levels.current[index] = element; }}
              className="h-full flex-1 origin-center rounded-full bg-action" style={{ transform: "scaleY(0.08)" }} />
          ))}
        </div>}
      </div>
      {progress?.stage === "download" && (
        <div className="flex items-center gap-2 text-xs text-muted">
          <progress aria-label="Descarga del modelo de voz" className="max-w-full accent-action" max={100} value={progress.percent} />
          <span aria-hidden="true">{progress.percent}%</span>
        </div>
      )}
      {session.partial && <p className="text-sm italic text-muted [overflow-wrap:anywhere]">{session.partial}</p>}
      {session.error && <p role="alert" className="ui-alert ui-alert-error">{session.error}</p>}
      <p id={hint} className="text-xs text-muted">{privacy} {continuous ? "El dictado se envía al terminar." : "Revisa el dictado antes de enviarlo."}</p>
      {!compact && metrics.readyMs !== undefined && (
        <p className="text-xs tabular-nums text-muted">
          Micrófono listo en {metrics.readyMs} ms
          {metrics.partialMs !== undefined && " · primer parcial " + metrics.partialMs + " ms"}
          {metrics.finalMs !== undefined && " · transcripción final " + metrics.finalMs + " ms"}
        </p>
      )}
      {!compact && !speaks && <p className="text-xs text-muted">Las respuestas se muestran por escrito.</p>}
    </section>
  );

  const capture: VoicePresentation = {
    phase, label, privacy, partial: session.partial, error: session.error,
    downloadPercent: progress?.stage === "download" ? progress.percent : undefined,
    toggle() {
      const current = sessionRef.current.phase;
      if (current === "listening") finishCapture();
      else if (micOpen(current)) suspend();
      else if (playing) onStop();
      else begin();
    },
  };
  return { capture, composer };
}

export function VarkVoice(props: VoiceProps) {
  return useVarkVoice(props).composer;
}
