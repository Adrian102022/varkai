// Gestión eficiente y determinista de recursos de audio del navegador para VARK Voice.
// Nunca activa el micrófono ni solicita permisos por adelantado; solo precarga el script estático
// del AudioWorklet en caché HTTP y reutiliza un único AudioContext suspendido entre turnos.

export type MicPermissionState = "granted" | "denied" | "prompt" | "unknown";

export const PCM_WORKLET_URL = "/voice/pcm-capture.js";

let workletPreloadPromise: Promise<void> | null = null;

/** Precarga el archivo estático del procesador PCM en la caché HTTP sin tocar permisos ni audio. */
export function preloadPcmWorklet(): Promise<void> {
  if (typeof window === "undefined" || typeof fetch !== "function") return Promise.resolve();
  if (!workletPreloadPromise) {
    workletPreloadPromise = fetch(PCM_WORKLET_URL, { cache: "force-cache" })
      .then(() => undefined)
      .catch(() => {
        workletPreloadPromise = null;
      });
  }
  return workletPreloadPromise;
}

/** Consulta el estado de permiso del micrófono sin disparar un diálogo del navegador. */
export async function queryMicrophonePermission(): Promise<MicPermissionState> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return "unknown";
  try {
    const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
    if (status.state === "granted" || status.state === "denied" || status.state === "prompt") {
      return status.state;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}

export type ActiveCaptureNodes = {
  stream: MediaStream;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  node: AudioWorkletNode;
  silentOutput: GainNode;
};

export type AudioPoolDeps = {
  AudioContextCtor?: typeof AudioContext;
  AudioWorkletNodeCtor?: typeof AudioWorkletNode;
};

/**
 * Mantiene un único AudioContext por sesión con el módulo `vark-pcm-capture` cargado una sola vez.
 * Al terminar cada turno se detienen todas las pistas MediaStreamTrack y se suspende el AudioContext
 * para apagar el indicador del micrófono sin volver a compilar el AudioWorklet en el siguiente turno.
 */
export class VoiceAudioPool {
  private context: AudioContext | null = null;
  private workletReady: Promise<boolean> | null = null;
  private workletLoaded = false;
  private active: ActiveCaptureNodes | null = null;
  private readonly AudioContextCtor: typeof AudioContext | undefined;
  private readonly AudioWorkletNodeCtor: typeof AudioWorkletNode | undefined;

  constructor(deps?: AudioPoolDeps) {
    this.AudioContextCtor = deps?.AudioContextCtor;
    this.AudioWorkletNodeCtor = deps?.AudioWorkletNodeCtor;
  }

  async prepare(): Promise<{ context: AudioContext; reused: boolean; workletMs: number }> {
    const t0 = performance.now();
    const ContextCtor = this.AudioContextCtor ?? (typeof AudioContext === "function" ? AudioContext : undefined);
    const WorkletCtor = this.AudioWorkletNodeCtor ?? (typeof AudioWorkletNode === "function" ? AudioWorkletNode : undefined);
    if (!ContextCtor || !WorkletCtor) {
      throw new Error("worklet_unsupported");
    }
    const reused = Boolean(this.context && this.context.state !== "closed" && this.workletLoaded);
    if (!this.context || this.context.state === "closed") {
      this.context = new ContextCtor();
      this.workletLoaded = false;
      this.workletReady = null;
    }
    const ctx = this.context;
    if (!ctx.audioWorklet) {
      throw new Error("worklet_unsupported");
    }
    if (!this.workletReady) {
      this.workletReady = ctx.audioWorklet
        .addModule(PCM_WORKLET_URL)
        .then(() => {
          this.workletLoaded = true;
          return true;
        })
        .catch(() => {
          this.workletReady = null;
          this.workletLoaded = false;
          return false;
        });
    }
    const [loaded] = await Promise.all([
      this.workletReady,
      ctx.state === "suspended" && typeof ctx.resume === "function"
        ? ctx.resume()
        : Promise.resolve(),
    ]);
    if (!loaded) throw new Error("worklet_unavailable");
    return { context: ctx, reused, workletMs: Math.round(performance.now() - t0) };
  }

  attach(context: AudioContext, stream: MediaStream, sampleRate: number): ActiveCaptureNodes {
    if (this.active) throw new Error("capture_active");
    const WorkletCtor = this.AudioWorkletNodeCtor ?? AudioWorkletNode;
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const node = new WorkletCtor(context, "vark-pcm-capture", { processorOptions: { targetRate: sampleRate } });
    source.connect(node);
    const silentOutput = context.createGain();
    silentOutput.gain.value = 0;
    node.connect(silentOutput).connect(context.destination);
    this.active = { stream, source, analyser, node, silentOutput };
    return this.active;
  }

  /** Detiene todas las pistas del micrófono y suspende el contexto (sin destruir el worklet cargado). */
  releaseTurn() {
    if (this.active) {
      try {
        this.active.node.port.close();
      } catch {
        /* ignore */
      }
      try {
        this.active.node.disconnect?.();
        this.active.source.disconnect?.();
        this.active.analyser.disconnect?.();
        this.active.silentOutput.disconnect?.();
      } catch {
        /* ignore */
      }
      this.active.stream.getTracks().forEach(track => track.stop());
      this.active = null;
    }
    if (this.context && this.context.state === "running" && typeof this.context.suspend === "function") {
      void this.context.suspend().catch(() => undefined);
    }
  }

  /** Cierre definitivo al desmontar el componente. */
  dispose() {
    this.releaseTurn();
    if (this.context && this.context.state !== "closed" && typeof this.context.close === "function") {
      void this.context.close().catch(() => undefined);
    }
    this.context = null;
    this.workletReady = null;
    this.workletLoaded = false;
  }
}

export function createMicrophone(pool: VoiceAudioPool, sampleRate: number, acquire = () => navigator.mediaDevices.getUserMedia({
  audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
}), onLost?: () => void) {
  let closed = false;
  let stream: MediaStream | undefined;
  let pending: Promise<MediaStream> | undefined;
  let attached = false;

  return {
    open() {
      pending = acquire().then(value => {
        if (closed) value.getTracks().forEach(track => track.stop());
        else {
          stream = value;
          // Permiso revocado o micrófono desconectado a mitad del turno: la pista termina sola.
          for (const track of value.getTracks()) {
            if (typeof track.addEventListener === "function") track.addEventListener("ended", () => { if (!closed) onLost?.(); }, { once: true });
          }
        }
        return value;
      });
      return pending;
    },
    attach(context: AudioContext) {
      if (closed || !stream) throw new Error("capture_closed");
      const nodes = pool.attach(context, stream, sampleRate);
      attached = true;
      return nodes;
    },
    close() {
      if (closed) return;
      closed = true;
      if (!attached) stream?.getTracks().forEach(track => track.stop());
      pool.releaseTurn();
      return !stream && pending ? pending.then(() => undefined, () => undefined) : undefined;
    },
  };
}

export function micError(error: unknown): "permission" | "microphone" {
  return error && typeof error === "object" && "name" in error &&
    (error.name === "NotAllowedError" || error.name === "SecurityError") ? "permission" : "microphone";
}
