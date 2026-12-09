import "server-only";

import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readElevenLabsConfig, readVoiceConfig, type ElevenLabsState } from "./config";
import type { UsageKind } from "./credits";
import { synthesizeSpeech, type AudioCacheLookup } from "./elevenlabs";
import { resolvePhraseAudio } from "./phrase-files";
import type { VoicePhraseId } from "./phrases";

// Secretos solo en el servidor. Nunca NEXT_PUBLIC_ para Cartesia ni ElevenLabs.
export function voiceState() {
  return readVoiceConfig(process.env);
}

export function browserVoiceEnabled() {
  return process.env.VARK_VOICE_ENABLED === "1";
}

export function ttsState(): ElevenLabsState {
  return readElevenLabsConfig(process.env);
}

export type Reservation = { id: string; provider: string };
export type ReserveFailure = "rate" | "unavailable";
export type TelemetryInfo = { provider?: "cartesia" | "elevenlabs"; model?: string; charactersSent?: number };
export type SettleOutcome = {
  providerCharacters?: number | null;
  status?: "ok" | "error" | "timeout" | "aborted";
  errorCode?: string | null;
};

export async function reserve(
  actor: string,
  business: string,
  kind: UsageKind,
  units: number,
  telemetry?: TelemetryInfo,
): Promise<{ ok: true; reservation: Reservation } | { ok: false; error: ReserveFailure }> {
  const admin = createSupabaseAdmin();
  if (!admin) return { ok: false, error: "unavailable" };
  const result = await admin.rpc("voice_reserve", {
    p_actor: actor,
    p_business: business,
    p_kind: kind,
    p_units: units,
    p_provider: telemetry?.provider ?? (kind === "tts" ? "elevenlabs" : "cartesia"),
    p_model: telemetry?.model ?? null,
    p_characters_sent: telemetry?.charactersSent ?? null,
  });
  if (result.error?.code === "PT429") return { ok: false, error: "rate" };
  const data = result.data as { id?: string; provider?: string } | null;
  if (result.error || typeof data?.id !== "string") return { ok: false, error: "unavailable" };
  return { ok: true, reservation: { id: data.id, provider: data.provider ?? telemetry?.provider ?? "cartesia" } };
}

export async function settle(
  id: string,
  actor: string,
  units: number,
  latency: number | null,
  outcome?: SettleOutcome,
) {
  const admin = createSupabaseAdmin();
  if (!admin) return null;
  const result = await admin.rpc("voice_settle", {
    p_id: id,
    p_actor: actor,
    p_units: units,
    p_latency: latency === null ? null : Math.round(latency),
    p_provider_characters: outcome?.providerCharacters ?? null,
    p_status: outcome?.status ?? "ok",
    p_error_code: outcome?.errorCode ?? null,
  });
  return result.error ? null : (result.data as Record<string, unknown> | null);
}

export type Spoken = {
  audio?: string;
  audioUrl?: string;
  audioPhraseId?: VoicePhraseId;
  type: string;
  ms: number;
  characters: number;
  providerCharacters?: number;
  source?: "library" | "elevenlabs";
};
export type SpeakResult = { spoken?: Spoken; error?: string };

const inFlightSpeech = new Map<string, Promise<SpeakResult>>();

export type SpeakDependencies = {
  getTtsState?: () => ElevenLabsState;
  reserveUsage?: typeof reserve;
  settleUsage?: typeof settle;
  synthesize?: typeof synthesizeSpeech;
  resolvePhrase?: typeof resolvePhraseAudio;
};

/**
 * Sintetiza con ElevenLabs un texto breve compuesto por el servidor o reutiliza un audio
 * pregrabado de la biblioteca de frases cuando el identificador semántico corresponde.
 * Registra el intento en `vark_ai_private.voice_usage` para observabilidad y aplica límite por minuto,
 * sin topes locales ni bloqueo mensual; ElevenLabs controla la cuota real de la cuenta.
 */
export async function speak(
  actor: string,
  business: string,
  text: string,
  options?: { signal?: AbortSignal; cacheLookup?: AudioCacheLookup; audioPhraseId?: VoicePhraseId; deps?: SpeakDependencies },
): Promise<SpeakResult> {
  if (options?.audioPhraseId) {
    const libraryAudio = (options.deps?.resolvePhrase ?? resolvePhraseAudio)(options.audioPhraseId);
    if (libraryAudio) {
      return { spoken: libraryAudio };
    }
  }

  const state = (options?.deps?.getTtsState ?? ttsState)();
  if (!state.enabled) return { error: state.reason === "disabled" ? "disabled" : "no_voice" };
  const cleanText = text.replace(/\s+/g, " ").trim();
  if (!cleanText) return { error: "invalid_request" };

  const cached = await options?.cacheLookup?.({
    text: cleanText,
    voiceId: state.config.voiceId,
    modelId: state.config.modelId,
    outputFormat: state.config.outputFormat,
  });
  if (cached) {
    return {
      spoken: {
        audio: Buffer.from(cached.audio).toString("base64"),
        type: cached.type,
        ms: 0,
        characters: cached.characters,
        source: "library",
      },
    };
  }

  const dedupeKey = `${actor}:${business}:${state.config.voiceId}:${state.config.modelId}:${cleanText}`;
  const existing = inFlightSpeech.get(dedupeKey);
  if (existing && !options?.signal?.aborted) {
    return existing;
  }

  const reserveFn = options?.deps?.reserveUsage ?? reserve;
  const settleFn = options?.deps?.settleUsage ?? settle;
  const synthesizeFn = options?.deps?.synthesize ?? synthesizeSpeech;

  const task = (async (): Promise<SpeakResult> => {
    const reserved = await reserveFn(actor, business, "tts", cleanText.length, {
      provider: "elevenlabs",
      model: state.config.modelId,
      charactersSent: cleanText.length,
    });
    if (!reserved.ok) return { error: reserved.error };

    const started = performance.now();
    const result = await synthesizeFn(
      { apiKey: state.config.apiKey },
      {
        text: cleanText,
        voiceId: state.config.voiceId,
        modelId: state.config.modelId,
        outputFormat: state.config.outputFormat,
        signal: options?.signal,
      },
    );
    const ms = performance.now() - started;

    if (!result.ok) {
      const outcomeStatus =
        result.error === "timeout" ? "timeout" : result.error === "aborted" ? "aborted" : "error";
      await settleFn(reserved.reservation.id, actor, 0, ms, {
        status: outcomeStatus,
        errorCode: result.error,
      });
      return { error: result.error };
    }

    await settleFn(reserved.reservation.id, actor, cleanText.length, ms, {
      providerCharacters: result.providerCharacters ?? null,
      status: "ok",
    });

    return {
      spoken: {
        audio: Buffer.from(result.audio).toString("base64"),
        type: result.type,
        ms,
        characters: cleanText.length,
        providerCharacters: result.providerCharacters,
        source: "elevenlabs",
      },
    };
  })().finally(() => {
    inFlightSpeech.delete(dedupeKey);
  });

  inFlightSpeech.set(dedupeKey, task);
  return task;
}
