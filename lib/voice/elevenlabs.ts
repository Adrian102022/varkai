export const defaultElevenLabsVoiceId = "LgkUduUnNELIv0NBU2rV";
export const defaultElevenLabsModelId = "eleven_multilingual_v2";
export const defaultElevenLabsOutputFormat = "mp3_44100_128";
export const elevenLabsOrigin = "https://api.elevenlabs.io";
export const maxElevenLabsSpeechChars = 280;

const voiceIdPattern = /^[A-Za-z0-9_-]{8,64}$/;
const modelIdPattern = /^[a-z0-9_.-]{3,64}$/i;
const formatPattern = /^[a-z0-9_]{4,32}$/i;
const defaultTimeoutMs = 12_000;

export class ElevenLabsInputError extends Error {}

export type ElevenLabsAuth = {
  apiKey: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
  baseUrl?: string;
};

export type ElevenLabsVoiceSettings = {
  stability?: number;
  similarity_boost?: number;
  style?: number;
  use_speaker_boost?: boolean;
  speed?: number;
};

export type AudioCacheEntry = {
  audio: ArrayBuffer;
  type: string;
  characters: number;
};

export type AudioCacheLookup = (key: {
  text: string;
  voiceId: string;
  modelId: string;
  outputFormat: string;
}) => Promise<AudioCacheEntry | null> | AudioCacheEntry | null;

export type ElevenLabsSynthesisInput = {
  text: string;
  voiceId?: string;
  modelId?: string;
  outputFormat?: string;
  voiceSettings?: ElevenLabsVoiceSettings;
  signal?: AbortSignal;
};

export type ElevenLabsFailure =
  | "unauthorized"
  | "credits"
  | "rate_limit"
  | "invalid_request"
  | "provider"
  | "timeout"
  | "aborted"
  | "invalid_response";

export type ElevenLabsSynthesisResult =
  | { ok: true; audio: ArrayBuffer; type: string; characters: number; providerCharacters?: number; requestId?: string; cached?: boolean }
  | { ok: false; error: ElevenLabsFailure; status?: number; requestId?: string };

export type ElevenLabsSubscription =
  | {
      ok: true;
      tier: string;
      characterCount: number;
      characterLimit: number;
      canExtendCharacterLimit: boolean;
      nextResetUnix: number | null;
    }
  | { ok: false; error: "unauthorized" | "provider" | "timeout" | "invalid_response"; status?: number };

function isAbortError(error: unknown) {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

function combinedSignal(timeoutMs: number, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function mapHttpFailure(response: Response): Promise<ElevenLabsFailure> {
  if (response.status === 402) return "credits";
  if (response.status === 429) {
    try {
      const payload = (await response.json()) as { detail?: { status?: string; message?: string } };
      const status = payload?.detail?.status?.toLowerCase();
      if (status === "quota_exceeded") return "credits";
    } catch {
      /* Body may not be JSON; keep HTTP status mapping. */
    }
    return "rate_limit";
  }
  if (response.status === 401 || response.status === 403) {
    try {
      const payload = (await response.json()) as { detail?: { status?: string } };
      if (payload?.detail?.status?.toLowerCase() === "quota_exceeded") return "credits";
    } catch {
      /* Ignore parse errors and return unauthorized. */
    }
    return "unauthorized";
  }
  if (response.status === 400 || response.status === 404 || response.status === 422) return "invalid_request";
  return "provider";
}

export function normalizeElevenLabsVoiceId(value?: string | null): string {
  const clean = value?.trim() || defaultElevenLabsVoiceId;
  if (!voiceIdPattern.test(clean)) throw new ElevenLabsInputError("Identificador de voz de ElevenLabs inválido.");
  return clean;
}

export function normalizeElevenLabsModelId(value?: string | null): string {
  const clean = value?.trim() || defaultElevenLabsModelId;
  if (!modelIdPattern.test(clean)) throw new ElevenLabsInputError("Modelo de síntesis de ElevenLabs inválido.");
  return clean;
}

export function normalizeElevenLabsOutputFormat(value?: string | null): string {
  const clean = value?.trim() || defaultElevenLabsOutputFormat;
  if (!formatPattern.test(clean)) throw new ElevenLabsInputError("Formato de audio de ElevenLabs inválido.");
  return clean;
}

/**
 * Sintetiza una respuesta de texto en audio MP3 mediante la API oficial de ElevenLabs.
 * Solo debe ejecutarse en servidor. Nunca expone la API key ni registra el contenido del texto.
 */
export async function synthesizeSpeech(
  auth: ElevenLabsAuth,
  input: ElevenLabsSynthesisInput,
): Promise<ElevenLabsSynthesisResult> {
  const key = auth.apiKey?.trim();
  if (!key || /\s/.test(key)) throw new ElevenLabsInputError("Clave de ElevenLabs inválida.");
  const text = input.text.replace(/\s+/g, " ").trim();
  if (!text || text.length > maxElevenLabsSpeechChars) {
    throw new ElevenLabsInputError("Texto fuera de límite para síntesis de voz.");
  }
  const voiceId = normalizeElevenLabsVoiceId(input.voiceId);
  const modelId = normalizeElevenLabsModelId(input.modelId);
  const outputFormat = normalizeElevenLabsOutputFormat(input.outputFormat);
  const origin = (auth.baseUrl ?? elevenLabsOrigin).replace(/\/+$/, "");
  const requestFetch = auth.fetch ?? fetch;
  const endpoint = new URL(`/v1/text-to-speech/${encodeURIComponent(voiceId)}`, origin);
  endpoint.searchParams.set("output_format", outputFormat);

  let response: Response;
  try {
    response = await requestFetch(endpoint.toString(), {
      method: "POST",
      redirect: "error",
      signal: combinedSignal(auth.timeoutMs ?? defaultTimeoutMs, input.signal),
      headers: {
        "xi-api-key": key,
        "content-type": "application/json",
        accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          ...input.voiceSettings,
        },
      }),
    });
  } catch (error) {
    if (input.signal?.aborted) return { ok: false, error: "aborted" };
    if (isAbortError(error)) return { ok: false, error: "timeout" };
    return { ok: false, error: "provider" };
  }

  const requestId = response.headers.get("request-id") ?? response.headers.get("x-request-id") ?? undefined;
  if (!response.ok) {
    return { ok: false, error: await mapHttpFailure(response), status: response.status, requestId };
  }

  const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!contentType.startsWith("audio/")) {
    return { ok: false, error: "invalid_response", requestId };
  }

  const audio = await response.arrayBuffer();
  if (audio.byteLength === 0) {
    return { ok: false, error: "invalid_response", requestId };
  }

  const rawHeader = response.headers.get("character-cost") ?? response.headers.get("x-character-count");
  const headerCost = rawHeader === null ? NaN : Number(rawHeader);
  const providerCharacters = Number.isFinite(headerCost) && headerCost >= 0 ? Math.round(headerCost) : undefined;

  return {
    ok: true,
    audio,
    type: contentType || "audio/mpeg",
    characters: text.length,
    providerCharacters,
    requestId,
  };
}

/**
 * Consulta opcional de solo lectura sobre la cuota real reportada por ElevenLabs (`/v1/user/subscription`).
 * Requiere permiso `user_read` en la clave; si la clave solo tiene permiso de TTS devuelve error controlado
 * sin bloquear ni simular saldo.
 */
export async function fetchElevenLabsSubscription(
  auth: ElevenLabsAuth,
  signal?: AbortSignal,
): Promise<ElevenLabsSubscription> {
  const key = auth.apiKey?.trim();
  if (!key || /\s/.test(key)) throw new ElevenLabsInputError("Clave de ElevenLabs inválida.");
  const origin = (auth.baseUrl ?? elevenLabsOrigin).replace(/\/+$/, "");
  const requestFetch = auth.fetch ?? fetch;

  let response: Response;
  try {
    response = await requestFetch(`${origin}/v1/user/subscription`, {
      method: "GET",
      redirect: "error",
      signal: combinedSignal(auth.timeoutMs ?? defaultTimeoutMs, signal),
      headers: { "xi-api-key": key, accept: "application/json" },
    });
  } catch (error) {
    if (isAbortError(error)) return { ok: false, error: "timeout" };
    return { ok: false, error: "provider" };
  }

  if (!response.ok) {
    return {
      ok: false,
      error: response.status === 401 || response.status === 403 ? "unauthorized" : "provider",
      status: response.status,
    };
  }

  let data: Record<string, unknown>;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    return { ok: false, error: "invalid_response" };
  }

  if (typeof data.character_count !== "number" || typeof data.character_limit !== "number") {
    return { ok: false, error: "invalid_response" };
  }

  return {
    ok: true,
    tier: typeof data.tier === "string" ? data.tier : "unknown",
    characterCount: data.character_count,
    characterLimit: data.character_limit,
    canExtendCharacterLimit: Boolean(data.can_extend_character_limit),
    nextResetUnix: typeof data.next_character_count_reset_unix === "number" ? data.next_character_count_reset_unix : null,
  };
}
