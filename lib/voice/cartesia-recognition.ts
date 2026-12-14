import { createMicrophone, micError, queryMicrophonePermission, type VoiceAudioPool } from "./audio-engine.ts";
import type { ListenTicket } from "./actions.ts";
import { parseTurnMessage, sampleRate } from "./cartesia.ts";
import { silenceFor } from "./endpointing.ts";
import type { EmitRecognition, Recognizer } from "./recognition.ts";

type CartesiaAccess = {
  authorize: () => Promise<ListenTicket>;
  settle: (reservation: string, seconds: number, latency: number | null) => Promise<void>;
  /**
   * Fin de instrucción propio. Ink-2 cierra un turno (`turn.end`) en pausas de ~1 s, a mitad de frases como
   * «Cobra trescientos… cincuenta». Con un valor, los turnos se acumulan y la instrucción termina tras
   * `endpointMs` sin voz nueva. Sin valor, el primer `turn.end` termina la captura (comportamiento anterior).
   */
  endpointMs?: number;
  /** Silencio cuando la frase quedó abierta («cobra trescientos…»). Por defecto, `endpointMs` + 1 s. */
  openEndpointMs?: number;
  /** Espera extra máxima mientras el micrófono capta voz después de un `turn.end` (el ruido no la alarga más). */
  maxExtraMs?: number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  now?: () => number;
};

/** Nivel RMS (0–1) de un bloque PCM de 16 bits. Por encima de `voiceLevel` se considera voz. */
export function pcmLevel(data: ArrayBuffer) {
  const samples = new Int16Array(data, 0, Math.floor(data.byteLength / 2));
  if (!samples.length) return 0;
  let sum = 0;
  for (const sample of samples) sum += (sample / 32768) ** 2;
  return Math.sqrt(sum / samples.length);
}
const voiceLevel = 0.02;

export function createCartesiaRecognition(
  emit: EmitRecognition,
  pool: VoiceAudioPool,
  access: CartesiaAccess,
  acquire?: () => Promise<MediaStream>,
  Socket = WebSocket,
  permission = queryMicrophonePermission,
): Recognizer {
  const mic = createMicrophone(pool, sampleRate, acquire, () => emit({ type: "error", code: "microphone" }));
  let socket: WebSocket | undefined;
  let reservation: string | undefined;
  let bytes = 0;
  let speechEndedAt: number | undefined;
  let finalLatency: number | null = null;
  let closed = false;
  let closing = false;
  let connected = false;
  let streaming = false;
  let completed = false;
  const heard: string[] = [];
  let endpoint: unknown;
  const setTimer = access.setTimer ?? ((callback: () => void, ms: number) => setTimeout(callback, ms));
  const clearTimer = access.clearTimer ?? ((handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  const now = access.now ?? (() => performance.now());
  let lastVoiceAt = Number.NEGATIVE_INFINITY;
  let turnEndedAt = 0;
  const holdEndpoint = () => { if (endpoint !== undefined) clearTimer(endpoint); endpoint = undefined; };
  // Tras un turn.end, la instrucción termina cuando el micrófono lleva `endpointMs` sin voz.
  // Si la persona retoma la frase tras una pausa, el nivel de voz lo detecta antes que el proveedor.
  const awaitSilence = () => {
    holdEndpoint();
    const base = access.endpointMs ?? 0;
    const limit = silenceFor(heard.join(" "), base, access.openEndpointMs ?? base + 1_000);
    const quietFor = now() - lastVoiceAt;
    if (quietFor >= limit || now() - turnEndedAt >= limit + (access.maxExtraMs ?? 2_500)) deliver();
    else endpoint = setTimer(awaitSilence, Math.max(50, limit - quietFor));
  };
  const deliver = () => {
    holdEndpoint();
    if (closed || completed) return;
    completed = true;
    emit({ type: "final", text: heard.join(" ") });
  };

  const settle = (ticket: string) => void access.settle(ticket, bytes / 2 / sampleRate, finalLatency).catch(() => undefined);
  const closeStream = () => {
    if (socket?.readyState === Socket.OPEN && !closing) {
      closing = true;
      socket.send(JSON.stringify({ type: "close" }));
    }
  };

  return {
    async start() {
      emit({ type: "mode", local: false });
      const ticket = async () => {
        try {
          const reply = await access.authorize();
          if ("reservation" in reply) {
            if (closed) settle(reply.reservation);
            else reservation = reply.reservation;
          }
          return reply;
        } catch {
          return { error: "No se pudo conectar con el servicio de voz." };
        }
      };
      const state = await permission();
      if (closed) return;
      if (state === "denied") {
        emit({ type: "error", code: "permission" });
        return;
      }
      const audio = pool.prepare().catch(() => null);
      const stream = mic.open().catch((error: unknown) => {
        if (!closed) emit({ type: "error", code: micError(error) });
        return null;
      });
      const authorized = state === "granted" ? ticket() : stream.then(value => value && !closed ? ticket() : null);
      const [ready, input, reply] = await Promise.all([audio, stream, authorized]);
      if (closed || !input || !reply) return;
      if ("error" in reply || !ready) {
        emit("error" in reply
          ? { type: "error", code: "provider", message: reply.error }
          : { type: "error", code: "unsupported" });
        return;
      }
      const { node, analyser } = mic.attach(ready.context);
      const channel = new Socket(reply.url);
      socket = channel;
      channel.binaryType = "arraybuffer";
      const maxBytes = reply.maxSeconds * reply.sampleRate * 2;
      node.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
        if (closed || closing || !connected || channel.readyState !== Socket.OPEN || bytes + data.byteLength > maxBytes) return;
        if (channel.bufferedAmount > reply.sampleRate * 10) {
          emit({ type: "error", code: "network" });
          return;
        }
        channel.send(data);
        bytes += data.byteLength;
        if (access.endpointMs && pcmLevel(data) >= voiceLevel) lastVoiceAt = now();
        if (!streaming) {
          streaming = true;
          emit({ type: "ready", analyser });
        }
      };
      channel.onerror = channel.onclose = () => { if (!closed) emit({ type: "error", code: "network" }); };
      channel.onmessage = ({ data }) => {
        if (closed) return;
        const event = parseTurnMessage(data);
        if (closing && event.kind !== "final" && event.kind !== "error") return;
        switch (event.kind) {
          case "connected":
            connected = true;
            break;
          case "start":
            holdEndpoint();
            emit({ type: "activity" });
            break;
          case "partial":
            if (event.transcript) holdEndpoint();
            emit({ type: "partial", text: [...heard, event.transcript].filter(Boolean).join(" ") });
            break;
          case "eager":
            speechEndedAt = performance.now();
            emit({ type: "flushing" });
            break;
          case "resume":
            speechEndedAt = undefined;
            holdEndpoint();
            emit({ type: "resumed" });
            break;
          case "final":
            finalLatency = speechEndedAt === undefined ? null : performance.now() - speechEndedAt;
            if (!access.endpointMs) {
              completed = true;
              emit({ type: "final", text: event.transcript });
              break;
            }
            if (event.transcript) heard.push(event.transcript);
            // El usuario ya pulsó «Ya terminé» o el micrófono se cerró: no hay nada más que esperar.
            if (closing) deliver();
            else {
              emit({ type: "partial", text: heard.join(" ") });
              turnEndedAt = now();
              holdEndpoint();
              endpoint = setTimer(awaitSilence, silenceFor(heard.join(" "), access.endpointMs, access.openEndpointMs ?? access.endpointMs + 1_000));
            }
            break;
          case "error":
            emit({ type: "error", code: "provider", message: event.status === 402 || event.status === 429
              ? "El servicio de voz rechazó la sesión por límite o créditos." : undefined });
            break;
        }
      };
    },
    stop() {
      void mic.close();
      // Con turnos acumulados y sin voz pendiente, la instrucción ya está completa.
      if (access.endpointMs && endpoint !== undefined) deliver();
      closeStream();
    },
    abort() {
      if (closed) return;
      holdEndpoint();
      closed = true;
      const release = mic.close();
      try {
        if (completed) closeStream();
      } finally {
        socket?.close();
        if (reservation) settle(reservation);
      }
      return release;
    },
  };
}
