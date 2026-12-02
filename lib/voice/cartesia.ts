// Cliente de Cartesia sin dependencias de Next.js, para poder probarlo con mocks.
// Contratos verificados en docs.cartesia.ai el 29 de noviembre de 2026 (Cartesia-Version 2026-08-14):
// POST /access-token, wss /stt/turns/websocket, POST /stt, POST /tts/bytes y GET /voices.
// No hay reintentos: un fallo se informa y la instrucción sigue disponible por teclado.

export const cartesiaVersion = "2026-08-14";
export const cartesiaBase = "https://api.cartesia.ai";
export const cartesiaSocket = "wss://api.cartesia.ai/stt/turns/websocket";
export const sttModels = ["ink-2"] as const;
export const batchModels = ["ink-whisper"] as const;
export const ttsModels = ["sonic-3.6", "sonic-3.6-2026-08-27"] as const;
export const sampleRate = 16_000;
const maxText = 280;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;
export type CartesiaAuth = { apiKey: string; timeoutMs?: number; fetch?: Fetch };
export type CartesiaFailure = { ok: false; error: "timeout" | "network" | "unauthorized" | "credits" | "rate_limit" | "provider" | "invalid_request" | "invalid_response"; status?: number };

export class CartesiaInputError extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function failure(status: number): CartesiaFailure {
  if (status === 400 || status === 404 || status === 422) return { ok: false, error: "invalid_request", status };
  if (status === 401 || status === 403) return { ok: false, error: "unauthorized", status };
  // Con sobreconsumo desactivado, Cartesia rechaza las solicitudes que exceden el saldo. El código exacto no está documentado.
  if (status === 402) return { ok: false, error: "credits", status };
  if (status === 429) return { ok: false, error: "rate_limit", status };
  return { ok: false, error: "provider", status };
}

async function call(auth: CartesiaAuth, path: string, init: RequestInit) {
  if (!auth.apiKey || /\s/.test(auth.apiKey)) throw new CartesiaInputError("api_key");
  const fetcher = auth.fetch ?? fetch;
  return fetcher(cartesiaBase + path, {
    ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(auth.timeoutMs ?? 8000),
    headers: { ...init.headers, Authorization: "Bearer " + auth.apiKey, "Cartesia-Version": cartesiaVersion },
  });
}

function caught(error: unknown): CartesiaFailure {
  const name = isRecord(error) ? error.name : undefined;
  return { ok: false, error: name === "TimeoutError" || name === "AbortError" ? "timeout" : "network" };
}

/** Token temporal con el permiso mínimo. El navegador nunca recibe la API key. */
export async function mintAccessToken(auth: CartesiaAuth, grant: "stt" | "tts", expiresIn: number) {
  if (!Number.isInteger(expiresIn) || expiresIn < 10 || expiresIn > 300) throw new CartesiaInputError("expires_in");
  try {
    const response = await call(auth, "/access-token", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grants: { [grant]: true }, expires_in: expiresIn }) });
    if (!response.ok) return failure(response.status);
    const body = await response.json().catch(() => null);
    if (!isRecord(body) || typeof body.token !== "string" || !body.token || body.token.length > 4096) return { ok: false as const, error: "invalid_response" as const };
    return { ok: true as const, token: body.token };
  } catch (error) {
    return caught(error);
  }
}

export function turnsUrl(token: string, model: string = sttModels[0]) {
  if (!sttModels.includes(model as typeof sttModels[number])) throw new CartesiaInputError("model");
  if (!token || /\s/.test(token)) throw new CartesiaInputError("token");
  // ink-2 rechaza language_hint: el español se detecta sin pista.
  const query = new URLSearchParams({ model, encoding: "pcm_s16le", sample_rate: String(sampleRate),
    cartesia_version: cartesiaVersion, access_token: token });
  return cartesiaSocket + "?" + query;
}

export type TurnEvent =
  | { kind: "connected" }
  | { kind: "start"; turn: string }
  | { kind: "partial"; turn: string; transcript: string }
  | { kind: "eager" | "resume"; turn: string }
  | { kind: "final"; turn: string; transcript: string }
  | { kind: "error"; status: number; message: string }
  | { kind: "ignored" };

/** Solo `turn.end` produce una instrucción. Los parciales se muestran y nunca se interpretan. */
export function parseTurnMessage(raw: unknown): TurnEvent {
  if (typeof raw !== "string" || raw.length > 20_000) return { kind: "ignored" };
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return { kind: "ignored" }; }
  if (!isRecord(data) || typeof data.type !== "string") return { kind: "ignored" };
  const turn = typeof data.turn_id === "string" ? data.turn_id.slice(0, 120) : "";
  const transcript = typeof data.transcript === "string" ? data.transcript.replace(/\s+/g, " ").trim().slice(0, 500) : "";
  switch (data.type) {
    case "connected": return { kind: "connected" };
    case "turn.start": return { kind: "start", turn };
    case "turn.update": return { kind: "partial", turn, transcript };
    case "turn.eager_end": return { kind: "eager", turn };
    case "turn.resume": return { kind: "resume", turn };
    case "turn.end": return transcript ? { kind: "final", turn, transcript } : { kind: "ignored" };
    case "error": return { kind: "error", status: typeof data.status_code === "number" ? data.status_code : 0,
      message: typeof data.title === "string" ? data.title.slice(0, 160) : "Error del servicio de voz" };
    default: return { kind: "ignored" };
  }
}

/** Alternativa para grabaciones completas con Ink-Whisper. */
export async function transcribeRecording(auth: CartesiaAuth, audio: Blob, filename: string, language = "es") {
  if (audio.size === 0 || audio.size > 2_000_000) throw new CartesiaInputError("audio");
  const form = new FormData();
  form.set("file", audio, filename);
  form.set("model", batchModels[0]);
  form.set("language", language);
  try {
    const response = await call(auth, "/stt", { method: "POST", body: form });
    if (!response.ok) return failure(response.status);
    const body = await response.json().catch(() => null);
    if (!isRecord(body) || body.type !== "transcript" || typeof body.text !== "string") return { ok: false as const, error: "invalid_response" as const };
    return { ok: true as const, text: body.text.trim().slice(0, 500), seconds: typeof body.duration === "number" ? body.duration : null };
  } catch (error) {
    return caught(error);
  }
}

/** Síntesis de un texto ya aprobado por el servidor. */
export async function synthesize(auth: CartesiaAuth, input: { text: string; voice: string; model?: string; language?: string }) {
  const text = input.text.trim();
  const model = input.model ?? ttsModels[0];
  if (!text || text.length > maxText) throw new CartesiaInputError("text");
  if (!ttsModels.includes(model as typeof ttsModels[number])) throw new CartesiaInputError("model");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.voice)) throw new CartesiaInputError("voice");
  try {
    const response = await call(auth, "/tts/bytes", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model_id: model, transcript: text, voice: { id: input.voice }, language: input.language ?? "es",
        output_format: { container: "mp3", sample_rate: 24000, bit_rate: 64000 } }) });
    if (!response.ok) return failure(response.status);
    const type = response.headers.get("content-type") ?? "";
    const audio = new Uint8Array(await response.arrayBuffer());
    if (!type.startsWith("audio/") || audio.length === 0 || audio.length > 1_500_000) return { ok: false as const, error: "invalid_response" as const };
    return { ok: true as const, audio, type, characters: text.length };
  } catch (error) {
    return caught(error);
  }
}

export type VoiceOption = { id: string; name: string; gender: string | null; locales: string[] };

/** Consulta de solo lectura de las voces disponibles en español. */
export async function listSpanishVoices(auth: CartesiaAuth, limit = 100) {
  try {
    const response = await call(auth, "/voices?" + new URLSearchParams({ language: "es", limit: String(Math.min(100, Math.max(1, limit))) }), { method: "GET" });
    if (!response.ok) return failure(response.status);
    const body = await response.json().catch(() => null);
    if (!isRecord(body) || !Array.isArray(body.data)) return { ok: false as const, error: "invalid_response" as const };
    const voices: VoiceOption[] = body.data.filter(isRecord).filter(voice => typeof voice.id === "string" && typeof voice.name === "string"
      && voice.status !== "archived").map(voice => ({ id: voice.id as string, name: (voice.name as string).slice(0, 80),
      gender: typeof voice.gender === "string" ? voice.gender : null,
      locales: Array.isArray(voice.accents) ? voice.accents.filter(isRecord).map(accent => String(accent.locale ?? "")).filter(Boolean) : [] }));
    return { ok: true as const, voices };
  } catch (error) {
    return caught(error);
  }
}
