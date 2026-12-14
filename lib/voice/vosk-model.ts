const modelUrl = "https://huggingface.co/Andesprit/vosk-small/resolve/4d38d0a236510fb9877d125f2d79e7e6d8edd4a5/vosk-model-small-es-0.42.tar.gz";
const modelBytes = 39_748_934;
const modelSha256 = "357867a8d602f1ce7f605c8ccafadf42ab441e5b34c6b55ba3c65cdad2c28fa2";
const cacheName = "vark-voice-models-v1";

type ArchiveOptions = {
  url: string;
  bytes: number;
  sha256: string;
  fetcher?: typeof fetch;
  storage?: CacheStorage;
};

export async function loadVoskArchive(
  signal: AbortSignal,
  onProgress: (percent: number) => void,
  { url, bytes, sha256, fetcher = fetch, storage = globalThis.caches }: ArchiveOptions = {
    url: modelUrl, bytes: modelBytes, sha256: modelSha256,
  },
): Promise<Blob> {
  const cache = await storage?.open(cacheName).catch(() => undefined);
  const cached = await cache?.match(url).catch(() => undefined);
  signal.throwIfAborted();
  if (cached) {
    const blob = await cached.blob();
    signal.throwIfAborted();
    if (blob.size === bytes) return blob;
  }

  onProgress(0);
  const response = await fetcher(url, { credentials: "omit", referrerPolicy: "no-referrer", signal });
  if (!response.ok || !response.body) throw new Error("model_response");
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let received = 0;
  let lastPercent = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      received += value.byteLength;
      if (received > bytes) throw new Error("model_size");
      chunks.push(value);
      const percent = Math.floor(received * 100 / bytes);
      if (percent !== lastPercent) {
        onProgress(percent);
        lastPercent = percent;
      }
    }
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  if (received !== bytes) throw new Error("model_size");
  const blob = new Blob(chunks, { type: "application/gzip" });
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  const actual = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  signal.throwIfAborted();
  if (actual !== sha256) throw new Error("model_integrity");
  await cache?.put(url, new Response(blob)).catch(() => undefined);
  signal.throwIfAborted();
  return blob;
}
