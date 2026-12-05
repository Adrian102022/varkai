"use client";

import { type Ref, useCallback, useEffect, useImperativeHandle, useReducer, useRef, useState } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { finishListening, startListening } from "@/lib/voice/actions";
import { parseTurnMessage } from "@/lib/voice/cartesia";
import { initialVoice, micOpen, phaseLabels, reduceVoice, type VoiceEvent, type VoiceSession } from "@/lib/voice/session";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";

const bars = 24;
const silenceMs = 6_000;
type Live = { socket?: WebSocket; context?: AudioContext; stream?: MediaStream; node?: AudioWorkletNode;
  frame?: number; startedAt: number; timers: number[]; bytes: number; reservation?: string; speechEndedAt?: number; finishedAt?: number;
  closeRequested?: boolean };
type Metrics = { seconds?: number; sttMs?: number; connectionMs?: number };

function stopCapture(current: Live) {
  if (current.frame !== undefined) cancelAnimationFrame(current.frame);
  current.node?.port.close();
  current.node?.disconnect();
  current.stream?.getTracks().forEach(track => track.stop());
  void current.context?.close().catch(() => undefined);
  current.frame = current.node = current.stream = current.context = undefined;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/**
 * VARK Voice: conversación por turnos con activación explícita. El micrófono se cierra al terminar cada turno,
 * al abrir VARK Confirm o al cancelar. Solo la transcripción final se envía a Intelligence.
 */
export type VoiceHandle = {
  suspend: () => void;
  isListening?: () => boolean;
};

export function VarkVoice({ business, speaks, reviewOpen, busy, playing, playbackError, compact = false, onInterrupt, onStop, onFinal, onInterrupted, ref }: {
  business: string;
  speaks: boolean;
  reviewOpen: boolean;
  busy: boolean;
  playing: boolean;
  playbackError: boolean;
  compact?: boolean;
  onInterrupt: () => void;
  onStop: () => void;
  onFinal: (transcript: string) => Promise<void>;
  onInterrupted?: (transcript: string) => void;
  ref?: Ref<VoiceHandle>;
}) {
  const { canSend } = useWorkspaceConnection();
  const [session, setSession] = useReducer((state: VoiceSession, next: VoiceSession) => next, initialVoice);
  const state = useRef(session);
  const live = useRef<Live>({ startedAt: 0, timers: [], bytes: 0 });
  const attempt = useRef(0);
  const levels = useRef<(HTMLSpanElement | null)[]>([]);
  const reduced = useReducedMotion();
  const [metrics, setMetrics] = useState<Metrics>({});
  const send = useRef<(event: VoiceEvent) => void>(() => undefined);

  const teardown = useCallback((sendClose: boolean) => {
    const current = live.current;
    attempt.current++;
    live.current = { startedAt: 0, timers: [], bytes: 0 };
    current.timers.forEach(timer => window.clearTimeout(timer));
    stopCapture(current);
    const socket = current.socket;
    if (sendClose && socket?.readyState === WebSocket.OPEN) {
      if (!current.closeRequested) socket.send(JSON.stringify({ type: "close" }));
      window.setTimeout(() => socket.close(), 1500);
    } else socket?.close();
    const seconds = current.bytes / 2 / 16_000;
    const sttMs = current.finishedAt && current.speechEndedAt ? current.finishedAt - current.speechEndedAt : null;
    if (current.reservation) {
      finishListening(business, current.reservation, seconds, sttMs).catch(() => undefined);
      setMetrics(previous => ({ ...previous, seconds: Math.round(seconds * 10) / 10, sttMs: sttMs ?? undefined }));
    }
    levels.current.forEach(bar => { if (bar) bar.style.transform = "scaleY(0.08)"; });
  }, [business]);

  const dispatch = useCallback((event: VoiceEvent) => {
    const { state: next, submit, closeMic } = reduceVoice(state.current, event);
    state.current = next;
    setSession(next);
    if (closeMic) teardown(event.type === "final");
    if (submit) {
      onFinal(submit).then(() => send.current({ type: "reply", offer: false, audio: false }))
        .catch(() => send.current({ type: "failure", message: "No se pudo enviar la instrucción. Vuelve a intentarlo." }));
    }
  }, [onFinal, teardown]);
  useEffect(() => { send.current = dispatch; }, [dispatch]);

  useImperativeHandle(ref, () => ({
    suspend() {
      if (micOpen(state.current.phase)) dispatch({ type: "cancel" });
    },
    isListening() {
      return micOpen(state.current.phase);
    },
  }), [dispatch]);

  useEffect(() => {
    if (!micOpen(session.phase)) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") dispatch({ type: "cancel" }); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session.phase, dispatch]);

  useEffect(() => () => teardown(false), [teardown]);
  const connectionLost = useCallback(() => {
    if (!micOpen(state.current.phase)) return;
    const partial = state.current.partial.trim();
    if (partial) onInterrupted?.(partial);
    dispatch({ type: "failure", message: "Se interrumpió la conexión de voz. Revisa el texto y vuelve a intentarlo." });
  }, [dispatch, onInterrupted]);
  useEffect(() => {
    window.addEventListener("offline", connectionLost);
    return () => window.removeEventListener("offline", connectionLost);
  }, [connectionLost]);

  async function begin() {
    if (busy || reviewOpen || micOpen(state.current.phase)) return;
    if (!canSendNow(canSend)) {
      dispatch({ type: "failure", message: "Se requiere conexión para usar el micrófono. Puedes escribir tu instrucción." });
      return;
    }
    onInterrupt();
    dispatch({ type: "start" });
    const ticketId = ++attempt.current;
    setMetrics({});
    const current: Live = { startedAt: performance.now(), timers: [], bytes: 0 };
    live.current = current;
    current.timers.push(window.setTimeout(() => {
      if (attempt.current === ticketId && state.current.phase === "connecting") connectionLost();
    }, 16_000));
    try {
      current.context = new AudioContext();
      void current.context.resume().catch(() => undefined);
    } catch {
      dispatch({ type: "failure", message: "No se pudo preparar el audio en este navegador. Escribe tu instrucción." });
      return;
    }
    const worklet = current.context.audioWorklet;
    if (!worklet || !navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode !== "function") {
      dispatch({ type: "failure", message: "El navegador no admite esta grabación. Escribe tu instrucción." });
      return;
    }
    // Descarga el procesador mientras se concede permiso y se abre la sesión de voz.
    const workletLoaded = worklet.addModule("/voice/pcm-capture.js").then(() => true, () => false);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      if (attempt.current === ticketId) dispatch({ type: "failure", message: "El navegador no permitió usar el micrófono. Revisa los permisos o escribe tu instrucción." });
      return;
    }
    if (attempt.current !== ticketId) { stream.getTracks().forEach(track => track.stop()); return; }
    current.stream = stream;
    const ticket = await startListening(business).catch(() => ({ error: "No se pudo conectar con el servicio de voz." }));
    if (attempt.current !== ticketId) {
      stream.getTracks().forEach(track => track.stop());
      if ("reservation" in ticket) void finishListening(business, ticket.reservation, 0, null).catch(() => undefined);
      return;
    }
    if ("error" in ticket) {
      stream.getTracks().forEach(track => track.stop());
      dispatch({ type: "failure", message: ticket.error });
      return;
    }
    current.reservation = ticket.reservation;
    try {
      const context = current.context;
      const ready = await workletLoaded;
      if (attempt.current !== ticketId) return;
      if (!ready) throw new Error("voice worklet unavailable");
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);
      const node = new AudioWorkletNode(context, "vark-pcm-capture", { processorOptions: { targetRate: ticket.sampleRate } });
      source.connect(node);
      // Mantiene activo el procesamiento del micrófono, con salida silenciada.
      const silentOutput = context.createGain();
      silentOutput.gain.value = 0;
      node.connect(silentOutput).connect(context.destination);
      current.node = node;
      const socket = new WebSocket(ticket.url);
      socket.binaryType = "arraybuffer";
      current.socket = socket;
      const maxBytes = ticket.maxSeconds * ticket.sampleRate * 2;
      node.port.onmessage = message => {
        const frame = message.data as ArrayBuffer;
        if (live.current !== current || current.closeRequested || socket.readyState !== WebSocket.OPEN ||
          current.bytes + frame.byteLength > maxBytes) return;
        if (socket.bufferedAmount > ticket.sampleRate * 10) {
          connectionLost();
          return;
        }
        socket.send(frame);
        current.bytes += frame.byteLength;
      };
      const connectTimeout = window.setTimeout(() => {
        if (state.current.phase === "connecting") dispatch({ type: "failure", message: "La conexión de voz tardó demasiado. Intenta de nuevo o escribe tu instrucción." });
      }, 8_000);
      current.timers.push(connectTimeout);
      socket.onmessage = message => {
        if (live.current !== current) return;
        const event = parseTurnMessage(message.data);
        if (current.closeRequested && event.kind !== "final" && event.kind !== "error") return;
        if (event.kind === "connected") {
          if (state.current.phase !== "connecting") return;
          window.clearTimeout(connectTimeout);
          const connectionMs = Math.round(performance.now() - current.startedAt);
          setMetrics({ connectionMs });
          dispatch({ type: "connected" });
          current.timers.push(window.setTimeout(() => {
            if (state.current.phase === "listening" && !state.current.partial) dispatch({ type: "silence" });
          }, silenceMs));
        }
        else if (event.kind === "start") dispatch({ type: "speech-started" });
        else if (event.kind === "partial") dispatch({ type: "partial", text: event.transcript });
        else if (event.kind === "eager") { current.speechEndedAt = performance.now(); dispatch({ type: "eager" }); }
        else if (event.kind === "resume") { current.speechEndedAt = undefined; dispatch({ type: "resume" }); }
        else if (event.kind === "final") { current.finishedAt = performance.now(); dispatch({ type: "final", text: event.transcript }); }
        else if (event.kind === "error") dispatch({ type: "failure", message: event.status === 402 || event.status === 429
          ? "El servicio de voz rechazó la sesión por límite o créditos." : "El servicio de voz devolvió un error. Escribe tu instrucción." });
      };
      socket.onerror = socket.onclose = () => {
        if (live.current === current) connectionLost();
      };
      // Control de silencio y duración máxima: el micrófono nunca queda abierto.
      current.timers.push(window.setTimeout(() => {
        if (live.current !== current || !micOpen(state.current.phase)) return;
        current.closeRequested = true;
        stopCapture(current);
        dispatch({ type: "eager" });
        if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: "close" }));
        current.timers.push(window.setTimeout(() => { if (micOpen(state.current.phase)) dispatch({ type: "silence" }); }, 3000));
      }, ticket.maxSeconds * 1000));
      const data = new Uint8Array(analyser.fftSize);
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let last = 0;
      const draw = (time: number) => {
        if (motion.matches) return;
        current.frame = requestAnimationFrame(draw);
        if (time - last < 60) return;
        last = time;
        analyser.getByteTimeDomainData(data);
        const size = Math.floor(data.length / bars);
        for (let bar = 0; bar < bars; bar++) {
          let sum = 0;
          for (let i = bar * size; i < (bar + 1) * size; i++) sum += ((data[i] - 128) / 128) ** 2;
          const level = Math.min(1, Math.sqrt(sum / size) * 4);
          const element = levels.current[bar];
          if (element) element.style.transform = "scaleY(" + Math.max(0.08, level).toFixed(3) + ")";
        }
      };
      if (!motion.matches) current.frame = requestAnimationFrame(draw);
    } catch {
      if (attempt.current === ticketId) dispatch({ type: "failure", message: "No se pudo preparar el audio en este navegador. Escribe tu instrucción." });
    }
  }

  const listening = micOpen(session.phase);
  const phase = listening ? session.phase : playing ? "speaking" : reviewOpen ? "awaiting"
    : busy ? "interpreting" : playbackError || session.error ? "error" : session.phase;
  const label = phaseLabels[phase];
  const tone = phase === "error" ? "bg-error-bg text-error-text" : listening ? "bg-success-bg text-success-text"
    : phase === "awaiting" ? "bg-warning-bg text-warning-ink" : phase === "idle" ? "bg-subtle text-muted" : "bg-info-bg text-info-text";

  return (
    <section aria-labelledby={compact ? undefined : "vark-voice-title"} aria-label={compact ? "VARK Voice" : undefined}
      className={compact ? "vark-voice-composer space-y-2" : "vark-voice-composer space-y-2 p-3"}>
      <p id="vark-voice-title" className={compact ? "sr-only" : "text-sm font-semibold text-action"}>VARK Voice</p>
      <div className="flex flex-wrap items-center gap-2">
        {listening ? (
          <button type="button" onClick={() => dispatch({ type: "cancel" })} className={"ui-button ui-button-secondary " + (compact ? "min-h-11 px-3 py-2 text-xs" : "")}>
            Cancelar grabación <kbd className="ml-1 hidden text-xs text-muted sm:inline">Esc</kbd>
          </button>
        ) : (
          <button type="button" onClick={begin} disabled={busy || reviewOpen || session.phase === "interpreting"}
            className={"ui-button ui-button-secondary " + (compact ? "min-h-11 px-3 py-2 text-xs" : "")} aria-describedby={compact ? undefined : "vark-voice-hint"}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0V5Zm-3 6a6 6 0 0 0 12 0m-6 6v4m-3 0h6" />
            </svg>
            Hablar
          </button>
        )}
        {playing && <button type="button" onClick={onStop}
          className={"ui-button ui-button-ghost " + (compact ? "min-h-11 px-2.5 py-2 text-xs" : "")}>Detener respuesta</button>}
        <span role="status" aria-live="polite" className={"inline-flex min-h-8 items-center gap-2 rounded-full px-3 font-semibold " + (compact ? "text-xs " : "text-sm ") + tone}>
          {(phase === "interpreting" || phase === "connecting") && <MotionSpinner />}
          {label}
        </span>
        {listening && !reduced && <div aria-hidden="true" className="vark-voice-meter flex h-8 min-w-20 flex-1 items-center gap-0.5 motion-reduce:hidden">
          {Array.from({ length: bars }, (_, index) => (
            <span key={index} ref={element => { levels.current[index] = element; }}
              className="h-full flex-1 origin-center rounded-full bg-action"
              style={{ transform: "scaleY(0.08)" }} />
          ))}
        </div>}
      </div>
      {session.partial && <p aria-live="off" className="text-sm italic text-muted [overflow-wrap:anywhere]">{session.partial}</p>}
      {session.error && <p role="alert" className="ui-alert ui-alert-error">{session.error}</p>}
      {(!compact || listening || Boolean(session.error)) && (
        <p id="vark-voice-hint" className="text-xs text-muted">
          El micrófono se apaga al terminar el turno.
          {!speaks && " Las respuestas se muestran por escrito."}
        </p>
      )}
      {!compact && (metrics.seconds !== undefined || metrics.connectionMs !== undefined) && (
        <p className="text-xs tabular-nums text-muted">
          {metrics.connectionMs !== undefined && "Micrófono listo en " + metrics.connectionMs + " ms"}
          {metrics.seconds !== undefined && (metrics.connectionMs === undefined ? "" : " · ") + "Audio " + metrics.seconds + " s"}
          {metrics.sttMs !== undefined && " · transcripción " + Math.round(metrics.sttMs) + " ms"}
        </p>
      )}
    </section>
  );
}
