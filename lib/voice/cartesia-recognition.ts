import { createMicrophone, micError, queryMicrophonePermission, type VoiceAudioPool } from "./audio-engine.ts";
import type { ListenTicket } from "./actions.ts";
import { parseTurnMessage, sampleRate } from "./cartesia.ts";
import type { EmitRecognition, Recognizer } from "./recognition.ts";

type CartesiaAccess = {
  authorize: () => Promise<ListenTicket>;
  settle: (reservation: string, seconds: number, latency: number | null) => Promise<void>;
};

export function createCartesiaRecognition(
  emit: EmitRecognition,
  pool: VoiceAudioPool,
  access: CartesiaAccess,
  acquire?: () => Promise<MediaStream>,
  Socket = WebSocket,
  permission = queryMicrophonePermission,
): Recognizer {
  const mic = createMicrophone(pool, sampleRate, acquire);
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
          case "start": emit({ type: "activity" }); break;
          case "partial": emit({ type: "partial", text: event.transcript }); break;
          case "eager":
            speechEndedAt = performance.now();
            emit({ type: "flushing" });
            break;
          case "resume":
            speechEndedAt = undefined;
            emit({ type: "resumed" });
            break;
          case "final":
            finalLatency = speechEndedAt === undefined ? null : performance.now() - speechEndedAt;
            completed = true;
            emit({ type: "final", text: event.transcript });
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
      closeStream();
    },
    abort() {
      if (closed) return;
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
