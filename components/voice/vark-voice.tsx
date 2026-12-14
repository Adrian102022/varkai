"use client";

import { type Ref, useCallback, useEffect, useId, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { finishListening, startListening } from "@/lib/voice/actions";
import { preloadPcmWorklet, VoiceAudioPool } from "@/lib/voice/audio-engine";
import { createCartesiaRecognition } from "@/lib/voice/cartesia-recognition";
import {
  conversationLabels,
  initialConversation,
  reduceConversation,
  type ConversationEvent,
  type ConversationState,
} from "@/lib/voice/conversation";
import { maxListenSeconds } from "@/lib/voice/credits";
import { createRecognitionTurn, recognitionErrorText, type RecognitionError, type RecognitionEvent, type SpeechEngine, type SpeechPreference } from "@/lib/voice/recognition";
import { initialVoice, micOpen, phaseLabels, reduceVoice, type VoiceEvent, type VoicePhase } from "@/lib/voice/session";
import { createVoskRecognition } from "@/lib/voice/vosk-recognition";
import { endpointMs, openEndpointMs } from "@/lib/voice/endpointing";
import { createWebSpeech, hasLocalSpeech } from "@/lib/voice/web-speech";

const bars = 24;
const silenceMs = 6_000;
const startupTimeout: Record<SpeechEngine, number> = { "web-speech": 16_000, vosk: 120_000, cartesia: 16_000 };
/** Fin de turno de Web Speech: silencio tras un resultado final y tras un parcial (el proveedor aún no cierra). */
const webSpeechEndpoint = { endpointMs: 1_100, interimEndpointMs: 1_900, openEndpointMs: openEndpointMs };
/** Ink-2 cierra turnos en pausas cortas; la instrucción termina tras este silencio sin un turno nuevo. */
const cartesiaEndpointMs = endpointMs;
/** Sin permiso, sin micrófono o sin soporte no hay nada que reintentar. */
const fatalErrors = new Set<RecognitionError>(["permission", "microphone", "unsupported"]);
const reviewPreferenceKey = "vark-voice-review";

type Live = {
  turn: ReturnType<typeof createRecognitionTurn>;
  /** Turno de la conversación al que pertenece esta captura. */
  id: number;
  engine?: SpeechEngine;
  clickedAt: number;
  heardSpeech: boolean;
  confidence?: number;
  frame?: number;
  timers: number[];
};

type Metrics = { readyMs?: number; partialMs?: number; finalMs?: number; submitMs?: number };
type Progress = Extract<RecognitionEvent, { type: "progress" }>;

export type VoiceHandle = {
  /** `keepConversation`: otro turno (por ejemplo, escrito) entra a la conversación continua sin apagarla. */
  suspend: (options?: { keepConversation?: boolean }) => void;
  isListening?: () => boolean;
  restartListening?: () => boolean;
  /** Fin de la respuesta hablada de un turno dictado. Un corte (no natural) apaga la conversación continua. */
  audioFinished?: (naturalEnd: boolean) => void;
};

export type VoicePresentation = {
  phase: VoicePhase;
  label: string;
  privacy: string;
  partial: string;
  error?: string;
  notice?: string;
  continuous: boolean;
  downloadPercent?: number;
  toggle: () => void;
  setContinuous: (on: boolean) => void;
};

type VoiceProps = {
  business: string;
  speaks: boolean;
  cartesia?: boolean;
  enabled?: boolean;
  reviewOpen: boolean;
  busy: boolean;
  playing: boolean;
  /** Audio de la respuesta en preparación (descarga o decodificación). Cuenta como turno de VARK. */
  audioPending?: boolean;
  playbackError: boolean;
  /** Reproducción en curso (también en pausa o cargando), consultada en el momento de reabrir el micrófono. */
  isPlaybackActive?: () => boolean;
  compact?: boolean;
  onInterrupt: () => void;
  onStop: () => void;
  /** Envío automático: la transcripción final validada va directo a VARK Intelligence. Nunca autoriza. */
  onSubmit?: (transcript: string) => void;
  /** Revisión: el texto va al compositor editable (preferencia del usuario o transcripción dudosa). */
  onFinal: (transcript: string) => void;
  ref?: Ref<VoiceHandle>;
};

function readReviewPreference() {
  try { return localStorage.getItem(reviewPreferenceKey) === "1"; } catch { return false; }
}

const reviewListeners = new Set<() => void>();
function subscribeReview(notify: () => void) {
  reviewListeners.add(notify);
  window.addEventListener("storage", notify);
  return () => {
    reviewListeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

function writeReviewPreference(on: boolean) {
  try { localStorage.setItem(reviewPreferenceKey, on ? "1" : "0"); } catch { /* La preferencia dura esta visita. */ }
  reviewListeners.forEach(notify => notify());
}

export function useVarkVoice({ business, speaks, cartesia = false, enabled = true, reviewOpen, busy, playing, audioPending = false, playbackError, isPlaybackActive,
  compact = false, onInterrupt, onStop, onSubmit, onFinal, ref }: VoiceProps) {
  const title = useId();
  const hint = useId();
  const [session, setSession] = useState(initialVoice);
  const sessionRef = useRef(initialVoice);
  const [conversation, setConversation] = useState<ConversationState>(initialConversation);
  const conversationRef = useRef<ConversationState>(initialConversation);
  const live = useRef<Live | null>(null);
  const voiceNoticeAccepted = useRef(false);
  const localSpeech = useRef(false);
  const pool = useRef<VoiceAudioPool | null>(null);
  const levels = useRef<(HTMLSpanElement | null)[]>([]);
  const rearm = useRef<number | undefined>(undefined);
  const [selection, setSelection] = useState<SpeechPreference>("auto");
  const [engine, setEngine] = useState<SpeechEngine>();
  const [local, setLocal] = useState(false);
  const [progress, setProgress] = useState<Progress>();
  const [hasSamples, setHasSamples] = useState(false);
  const [metrics, setMetrics] = useState<Metrics>({});
  const review = useSyncExternalStore(subscribeReview, readReviewPreference, () => false);
  const [submitted, setSubmitted] = useState(0);
  const deliver = useRef(onFinal);
  const send = useRef(onSubmit);
  const beginRef = useRef<(auto?: boolean, gesture?: boolean) => boolean>(() => false);
  /** «Interrumpir y hablar» detiene el audio a propósito: ese corte no apaga la conversación continua. */
  const interrupting = useRef(false);
  const blocked = useRef({ busy, reviewOpen, audio: playing || audioPending });

  useEffect(() => { deliver.current = onFinal; send.current = onSubmit; }, [onFinal, onSubmit]);
  useEffect(() => { blocked.current = { busy, reviewOpen, audio: playing || audioPending }; }, [audioPending, busy, playing, reviewOpen]);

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

  const cancelRearm = useCallback(() => {
    if (rearm.current !== undefined) window.clearTimeout(rearm.current);
    rearm.current = undefined;
  }, []);

  const closeCapture = useCallback(() => {
    if (!micOpen(sessionRef.current.phase)) return;
    const next = reduceVoice(sessionRef.current, { type: "cancel" }).state;
    sessionRef.current = next;
    setSession(next);
    teardown();
    setProgress(undefined);
    setHasSamples(false);
  }, [teardown]);

  /** Aplica un evento de conversación y ejecuta su efecto una sola vez, fuera de cualquier actualizador de estado. */
  const converse = useCallback((event: ConversationEvent) => {
    const { state, effect } = reduceConversation(conversationRef.current, event);
    conversationRef.current = state;
    setConversation(state);
    if (!effect) return;
    switch (effect.type) {
      case "submit": {
        const submitter = send.current;
        setSubmitted(count => count + 1);
        const startedAt = live.current?.clickedAt;
        if (startedAt !== undefined) setMetrics(previous => ({ ...previous, submitMs: Math.round(performance.now() - startedAt) }));
        if (submitter) submitter(effect.text);
        else deliver.current(effect.text);
        break;
      }
      case "review":
        deliver.current(effect.text);
        break;
      case "listen":
        cancelRearm();
        rearm.current = window.setTimeout(() => {
          rearm.current = undefined;
          beginRef.current(true);
        }, effect.delayMs);
        break;
      case "close-mic":
        cancelRearm();
        closeCapture();
        break;
    }
  }, [cancelRearm, closeCapture]);

  const dispatch = useCallback((event: VoiceEvent) => {
    const { state, closeMic, submit } = reduceVoice(sessionRef.current, event);
    const owner = live.current;
    sessionRef.current = state;
    setSession(state);
    if (closeMic) {
      teardown();
      setProgress(undefined);
      setHasSamples(false);
    }
    // La captura terminó: la conversación decide (enviar, revisar, ignorar duplicado o volver a escuchar).
    const ended = submit !== undefined || (closeMic && (event.type === "final" || event.type === "silence"));
    if (ended && owner) {
      converse({ type: "transcript", turn: owner.id, text: submit ?? "", at: Date.now(), confidence: owner.confidence, review: readReviewPreference() });
      // La fase visible de la captura vuelve a reposo; la conversación lleva el resto del turno.
      const next = reduceVoice(sessionRef.current, { type: "reply", offer: false, audio: false }).state;
      sessionRef.current = next;
      setSession(next);
    }
  }, [converse, teardown]);

  const suspend = useCallback((options?: { keepConversation?: boolean }) => {
    cancelRearm();
    const open = micOpen(sessionRef.current.phase);
    if (options?.keepConversation && conversationRef.current.continuous) {
      if (open) dispatch({ type: "cancel" });
      converse({ type: "external-turn" });
      return;
    }
    if (open) dispatch({ type: "cancel" });
    if (open || conversationRef.current.continuous) converse({ type: "cancel" });
  }, [cancelRearm, converse, dispatch]);

  const audioFinished = useCallback((naturalEnd: boolean) => {
    // El fin natural lo detecta el cambio de `playing`; aquí solo importa el corte (Detener respuesta, audio bloqueado).
    if (naturalEnd || interrupting.current) return;
    if (conversationRef.current.phase === "speaking" && conversationRef.current.continuous) converse({ type: "cancel" });
  }, [converse]);

  useImperativeHandle(ref, () => ({
    suspend,
    isListening: () => micOpen(sessionRef.current.phase),
    restartListening: () => begin(true),
    audioFinished,
  }));

  useEffect(() => () => {
    cancelRearm();
    teardown();
    pool.current?.dispose();
    pool.current = null;
  }, [business, cancelRearm, teardown]);

  const listening = micOpen(session.phase);
  useEffect(() => {
    if (!listening && !conversation.continuous) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") suspend(); };
    const onVisibility = () => {
      if (!document.hidden) return;
      cancelRearm();
      if (micOpen(sessionRef.current.phase)) dispatch({ type: "cancel" });
      converse({ type: "hidden" });
    };
    const onOffline = () => {
      if (live.current?.engine !== "cartesia") return;
      dispatch({ type: "failure", message: recognitionErrorText.network });
      converse({ type: "recoverable-error", message: recognitionErrorText.network });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cancelRearm, conversation.continuous, converse, dispatch, listening, suspend]);

  // VARK nunca escucha mientras procesa, habla o espera VARK Confirm: así no capta su propia voz.
  useEffect(() => {
    if ((reviewOpen || busy || playing) && micOpen(sessionRef.current.phase)) {
      dispatch({ type: "cancel" });
      if (conversationRef.current.phase === "listening") converse({ type: "cancel" });
    }
  }, [busy, converse, dispatch, playing, reviewOpen]);

  // El turno de VARK termina cuando termina de verdad: respuesta recibida, audio reproducido hasta el final
  // o VARK Confirm cerrado. Solo entonces el modo continuo vuelve a abrir el micrófono.
  const audioActive = playing || audioPending;
  useEffect(() => {
    const phase = conversationRef.current.phase;
    if (phase === "processing" && !busy) converse({ type: "reply", offer: reviewOpen, audio: audioActive });
    else if (phase === "speaking" && !audioActive) converse(reviewOpen ? { type: "reply", offer: true, audio: false } : { type: "playback-end" });
    else if (phase === "speaking" && reviewOpen) converse({ type: "reply", offer: true, audio: false });
    else if (phase === "awaiting_confirmation" && !reviewOpen && !busy) converse({ type: "review-closed" });
  }, [audioActive, busy, converse, reviewOpen]);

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

  /**
   * `auto`: reapertura de la conversación continua. `gesture`: el usuario acaba de pulsar un control,
   * así que el aviso de privacidad puede mostrarse. Una reapertura automática nunca lo salta.
   */
  function begin(auto = false, gesture = !auto) {
    if (!enabled || live.current) return false;
    const state = blocked.current;
    if (auto) {
      if (!conversationRef.current.continuous) return false;
      // El turno automático espera a que VARK quede libre; nunca abre el micrófono durante su respuesta.
      if (state.busy || state.reviewOpen || state.audio || isPlaybackActive?.()) {
        cancelRearm();
        rearm.current = window.setTimeout(() => { rearm.current = undefined; beginRef.current(true); }, 600);
        return false;
      }
    } else if (state.busy || state.reviewOpen) return false;
    if (!voiceNoticeAccepted.current) {
      const accepted = gesture && window.confirm(
        "Para reconocer el dictado, tu navegador o Cartesia pueden recibir audio según el motor. Vosk procesa en tu dispositivo. Puedes escribir sin activar el micrófono. ¿Quieres continuar con la voz?",
      );
      if (!accepted) {
        if (conversationRef.current.continuous) converse({ type: "cancel" });
        return false;
      }
      voiceNoticeAccepted.current = true;
    }
    cancelRearm();
    const clickedAt = performance.now();
    const preference = selection === "cartesia" && !cartesia ? "auto" : selection;
    if (!auto) {
      interrupting.current = true;
      onInterrupt();
      interrupting.current = false;
    }
    if (isPlaybackActive?.()) return false;
    setMetrics({});
    converse(conversationRef.current.phase === "speaking" ? { type: "interrupt" } : { type: "listen" });
    dispatch({ type: "start" });
    const turn = createRecognitionTurn(preference, (provider, emit) => {
      if (provider === "web-speech") return createWebSpeech(emit, localSpeech.current, undefined, webSpeechEndpoint);
      pool.current ??= new VoiceAudioPool();
      if (provider === "vosk") return createVoskRecognition(emit, pool.current);
      return createCartesiaRecognition(emit, pool.current, {
        authorize: () => startListening(business),
        settle: (reservation, seconds, latency) => finishListening(business, reservation, seconds, latency),
        endpointMs: cartesiaEndpointMs,
        openEndpointMs,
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
          current.confidence = event.confidence;
          dispatch({ type: "final", text: event.text.slice(0, 500) });
          break;
        case "error": {
          const message = event.message ?? recognitionErrorText[event.code];
          const continuing = conversationRef.current.continuous && !fatalErrors.has(event.code);
          // En modo continuo un error de red o de proveedor intenta recuperarse; la captura se cierra en silencio.
          if (continuing) dispatch({ type: "cancel" });
          else dispatch({ type: "failure", message });
          converse(fatalErrors.has(event.code) ? { type: "fatal-error", message } : { type: "recoverable-error", message });
          break;
        }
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
    const current: Live = { turn, id: conversationRef.current.turn, clickedAt, heardSpeech: false, timers: [] };
    live.current = current;
    void turn.start();
    return true;
  }
  useEffect(() => { beginRef.current = begin; });

  const setContinuous = useCallback((on: boolean) => {
    if (!on) cancelRearm();
    converse({ type: "set-continuous", on });
    // Activarlo es un gesto del usuario: el micrófono se abre dentro del mismo evento, no en un temporizador.
    if (on && rearm.current !== undefined) {
      cancelRearm();
      beginRef.current(true, true);
    }
  }, [cancelRearm, converse]);


  const conversational: Partial<Record<ConversationState["phase"], VoicePhase>> = {
    processing: "interpreting", speaking: "speaking", awaiting_confirmation: "awaiting", recovering: "recovering", error: "error",
  };
  const phase: VoicePhase = listening ? session.phase
    : playing ? "speaking" : reviewOpen ? "awaiting" : busy ? "interpreting"
      : conversational[conversation.phase] ?? (playbackError || session.error ? "error" : session.phase);
  const label = progress?.stage === "download" ? "Descargando modelo de voz"
    : progress?.stage === "load" ? "Preparando reconocimiento local"
      : phase === "connecting" ? "Preparando micrófono"
        : phase === "speaking" && audioPending && !playing ? "Preparando respuesta hablada"
          : phase === "recovering" ? conversationLabels.recovering : phaseLabels[phase];
  const tone = phase === "error" ? "bg-error-bg text-error-text" : listening ? "bg-success-bg text-success-text"
    : phase === "awaiting" || phase === "recovering" ? "bg-warning-bg text-warning-ink" : phase === "idle" ? "bg-subtle text-muted" : "bg-info-bg text-info-text";
  const selected = selection === "cartesia" && !cartesia ? "auto" : selection;
  const privacy = listening && engine === "web-speech" && local ? "Tu navegador reconoce la voz en este dispositivo."
    : (listening ? engine : selected) === "vosk" ? "Vosk reconoce la voz en este dispositivo."
      : (listening ? engine : selected) === "cartesia" ? "Cartesia recibe el audio para transcribirlo."
        : "Para transcribir, tu navegador puede enviar el audio a su servicio de voz.";
  const flow = review ? "Podrás revisar el texto antes de enviarlo." : "Al terminar de hablar, la instrucción se envía sola.";
  const error = session.error ?? conversation.error;
  const small = compact ? "min-h-11 px-3 py-2 text-xs" : "";

  const composer = (
    <section aria-labelledby={title}
      data-stt-engine={engine} data-stt-ready-ms={metrics.readyMs} data-stt-partial-ms={metrics.partialMs} data-stt-final-ms={metrics.finalMs}
      data-stt-submit-ms={metrics.submitMs} data-voice-phase={phase} data-conversation-phase={conversation.phase}
      data-continuous={conversation.continuous ? "on" : "off"} data-voice-submitted={submitted}
      className={compact ? "vark-voice-composer space-y-2" : "vark-voice-composer space-y-2 p-3"}>
      <p id={title} className={compact ? "sr-only" : "text-sm font-semibold text-action"}>VARK Voice</p>
      <div className="flex flex-wrap items-center gap-2">
        {listening ? (
          <button type="button" onClick={() => suspend()} className={"ui-button ui-button-secondary " + small}>
            {phase === "connecting" ? "Cancelar" : "Cancelar dictado"} <kbd className="ml-1 hidden text-xs text-muted sm:inline">Esc</kbd>
          </button>
        ) : (
          <button type="button" onClick={() => begin()} onPointerEnter={() => { if (selected !== "web-speech") void preloadPcmWorklet(); }}
            disabled={busy || reviewOpen} aria-describedby={hint}
            className={"ui-button ui-button-secondary " + small}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0V5Zm-3 6a6 6 0 0 0 12 0m-6 6v4m-3 0h6" />
            </svg>
            {playing ? "Interrumpir y hablar" : "Hablar"}
          </button>
        )}
        {phase === "listening" && (
          <button type="button" onClick={finishCapture}
            className={"ui-button ui-button-ghost " + (compact ? "min-h-11 px-2.5 py-2 text-xs" : "")}>Ya terminé</button>
        )}
        <button type="button" aria-pressed={conversation.continuous} onClick={() => setContinuous(!conversation.continuous)}
          disabled={!conversation.continuous && (busy || reviewOpen)}
          className={"ui-button " + (conversation.continuous ? "ui-button-primary " : "ui-button-ghost ") + (compact ? "min-h-11 px-2.5 py-2 text-xs" : "")}>
          {conversation.continuous ? "Salir de conversación continua" : "Conversación continua"}
        </button>
        {playing && <button type="button" onClick={onStop}
          className={"ui-button ui-button-ghost " + (compact ? "min-h-11 px-2.5 py-2 text-xs" : "")}>Detener respuesta</button>}
        <span role="status" className={"inline-flex min-h-8 items-center gap-2 rounded-full px-3 font-semibold " + (compact ? "text-xs " : "text-sm ") + tone}>
          {(phase === "interpreting" || phase === "connecting" || phase === "recovering") && <MotionSpinner />}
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
      {conversation.notice && !error && <p role="status" className="text-xs text-muted">{conversation.notice}</p>}
      {error && <p role="alert" className="ui-alert ui-alert-error">{error}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="inline-flex min-h-11 items-center gap-2 text-xs text-muted">
          <input type="checkbox" className="size-4 accent-action" checked={review} onChange={event => writeReviewPreference(event.target.checked)} />
          Revisar antes de enviar
        </label>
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
      </div>
      <p id={hint} className="text-xs text-muted">{flow} {privacy} Las operaciones se autorizan solo en VARK Confirm.</p>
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
    phase, label, privacy, partial: session.partial, error, notice: conversation.notice, continuous: conversation.continuous,
    downloadPercent: progress?.stage === "download" ? progress.percent : undefined,
    setContinuous,
    toggle() {
      const current = sessionRef.current.phase;
      if (current === "listening") finishCapture();
      else if (micOpen(current)) suspend();
      else begin();
    },
  };
  return { capture, composer };
}

export function VarkVoice(props: VoiceProps) {
  return useVarkVoice(props).composer;
}
