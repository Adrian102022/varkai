import type { Model } from "vosk-browser";
import { createMicrophone, micError, queryMicrophonePermission, type VoiceAudioPool } from "./audio-engine.ts";
import { loadVoskArchive } from "./vosk-model.ts";
import type { EmitRecognition, Recognizer } from "./recognition.ts";

const sampleRate = 16_000;
const trailingSilenceMs = 1600;
const speechLevel = 0.014;

function removeExtractedModel(url: string) {
  if (!globalThis.indexedDB) return;
  // IDBFS de vosk-browser 0.0.8 guarda una extracción por URL. El archivo
  // comprimido ya vive en Cache Storage. Borra solo las claves de este turno.
  const prefix = "/vosk/" + url.replace(/[\W]/g, "_");
  const request = indexedDB.open("/vosk");
  request.onsuccess = () => {
    const db = request.result;
    if (db.objectStoreNames.contains("FILE_DATA")) {
      const store = db.transaction("FILE_DATA", "readwrite").objectStore("FILE_DATA");
      store.delete(prefix);
      store.delete(IDBKeyRange.bound(prefix + "/", prefix + "/\uffff"));
    }
    db.close();
  };
}

export function createVoskRecognition(
  emit: EmitRecognition,
  pool: VoiceAudioPool,
  acquire?: () => Promise<MediaStream>,
  loadArchive = loadVoskArchive,
  loadLibrary = () => import("vosk-browser"),
): Recognizer {
  const controller = new AbortController();
  const { signal } = controller;
  const mic = createMicrophone(pool, sampleRate, acquire, () => emit({ type: "error", code: "microphone" }));
  let worker: Worker | undefined;
  let objectUrl: string | undefined;
  let recognizer: InstanceType<Model["KaldiRecognizer"]> | undefined;
  let silence: ReturnType<typeof setTimeout> | undefined;
  let stopping = false;

  function stop() {
    if (stopping || signal.aborted) return;
    stopping = true;
    clearTimeout(silence);
    void mic.close();
    emit({ type: "flushing" });
    recognizer?.retrieveFinalResult();
  }

  function loadModel(Vosk: typeof Model, archive: Blob): Promise<Model> {
    objectUrl = URL.createObjectURL(archive);
    const model = new Vosk(objectUrl);
    // 0.0.8 solo encola terminate(). La terminación del Worker cancela
    // también la inicialización WASM y la extracción que estén en curso.
    worker = Reflect.get(model, "worker") as Worker | undefined;
    return new Promise((resolve, reject) => {
      const fail = () => reject(new Error("model_load"));
      signal.addEventListener("abort", fail, { once: true });
      worker?.addEventListener("error", fail, { once: true });
      model.on("error", fail);
      model.on("load", event => {
        signal.removeEventListener("abort", fail);
        if (event.event === "load" && event.result) resolve(model);
        else fail();
      });
      if (worker) worker.addEventListener("error", () => {
        if (model.ready && !signal.aborted) emit({ type: "error", code: "provider" });
      });
      else fail();
    });
  }

  return {
    async start() {
      if (signal.aborted) return;
      emit({ type: "mode", local: true });
      const audio = pool.prepare().catch(() => null);
      try {
        const [ready, permission] = await Promise.all([audio, queryMicrophonePermission()]);
        signal.throwIfAborted();
        if (permission === "denied" || !ready) {
          emit({ type: "error", code: permission === "denied" ? "permission" : "unsupported" });
          return;
        }
        const [archive, { Model: Vosk }] = await Promise.all([
          loadArchive(signal, percent => emit({ type: "progress", stage: "download", percent })),
          loadLibrary(),
        ]);
        signal.throwIfAborted();
        emit({ type: "progress", stage: "load" });
        const model = await loadModel(Vosk, archive);
        signal.throwIfAborted();
        try {
          await mic.open();
        } catch (error) {
          if (!signal.aborted) emit({ type: "error", code: micError(error) });
          return;
        }
        signal.throwIfAborted();
        const { node, analyser } = mic.attach(ready.context);
        const instance = new model.KaldiRecognizer(sampleRate);
        recognizer = instance;
        instance.on("error", () => emit({ type: "error", code: "provider" }));
        let heard = false;
        instance.on("partialresult", event => {
          if (!stopping && event.event === "partialresult") {
            if (!heard && event.result.partial.trim()) {
              heard = true;
              silence = setTimeout(stop, trailingSilenceMs);
            }
            emit({ type: "partial", text: event.result.partial });
          }
        });
        instance.on("result", event => {
          if (event.event === "result" && (stopping || event.result.text.trim())) emit({ type: "final", text: event.result.text });
        });
        let running = false;
        node.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
          if (signal.aborted || stopping) return;
          const samples = Float32Array.from(new Int16Array(data), sample => sample / 32768);
          const level = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
          instance.acceptWaveformFloat(samples, sampleRate);
          if (!running) {
            running = true;
            emit({ type: "ready", analyser });
          }
          if (heard && level >= speechLevel) {
            clearTimeout(silence);
            silence = setTimeout(stop, trailingSilenceMs);
          }
        };
      } catch {
        if (!signal.aborted) emit({ type: "error", code: "model" });
      }
    },
    stop,
    abort() {
      if (signal.aborted) return;
      controller.abort();
      clearTimeout(silence);
      worker?.terminate();
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        removeExtractedModel(objectUrl);
      }
      return mic.close();
    },
  };
}
