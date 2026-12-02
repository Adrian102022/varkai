// Lectura pura de la configuración de VARK Voice. Solo la usa código de servidor (lib/voice/server.ts).
import { batchModels, sttModels, ttsModels } from "./cartesia.ts";
import { readBudget } from "./credits.ts";

type Env = Record<string, string | undefined>;
export type VoiceConfig = { apiKey: string; sttModel: string; batchModel: string; ttsModel: string; language: string;
  voice: string | null; budget: number };
export type VoiceState = { enabled: true; config: VoiceConfig } | { enabled: false; reason: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readVoiceConfig(env: Env): VoiceState {
  if (env.VARK_VOICE_ENABLED !== "1") return { enabled: false, reason: "disabled" };
  const apiKey = env.CARTESIA_API_KEY?.trim();
  if (!apiKey || !/^sk_car_\S+$/.test(apiKey)) return { enabled: false, reason: "api_key" };
  const sttModel = env.CARTESIA_STT_MODEL?.trim() || sttModels[0];
  const ttsModel = env.CARTESIA_TTS_MODEL?.trim() || ttsModels[0];
  if (!sttModels.includes(sttModel as typeof sttModels[number])) return { enabled: false, reason: "stt_model" };
  if (!ttsModels.includes(ttsModel as typeof ttsModels[number])) return { enabled: false, reason: "tts_model" };
  const language = env.CARTESIA_LANGUAGE?.trim() || "es";
  if (!/^es(?:[-_]MX)?$/i.test(language)) return { enabled: false, reason: "language" };
  const voice = env.CARTESIA_VOICE_ID?.trim() || null;
  if (voice && !uuid.test(voice)) return { enabled: false, reason: "voice" };
  return { enabled: true, config: { apiKey, sttModel, batchModel: batchModels[0], ttsModel,
    language: language.replace("_", "-"), voice, budget: readBudget(env.VARK_VOICE_CREDIT_BUDGET) } };
}
