// Catálogo centralizado de audios pregrabados para VARK Voice.
// Solo contiene frases genéricas y estáticas; jamás almacena datos financieros privados.
import {
  defaultElevenLabsModelId,
  defaultElevenLabsOutputFormat,
  defaultElevenLabsVoiceId,
} from "./elevenlabs.ts";

export const voicePhraseIds = [
  "scope_outside_vark",
  "codi_qr_generated",
  "payment_confirmed",
] as const;

export type VoicePhraseId = (typeof voicePhraseIds)[number];

export type VoicePhraseEntry = {
  id: VoicePhraseId;
  text: string;
  path: string;
  locale: "es-MX";
  provider: "elevenlabs";
  model: string;
  voiceId: string;
  outputFormat: string;
  version: string;
};

export const voicePhraseBasePath = "/audio/vark-voice/phrases";

export const voicePhraseLibrary: Record<VoicePhraseId, VoicePhraseEntry> = {
  scope_outside_vark: {
    id: "scope_outside_vark",
    text: "Esa solicitud queda fuera de VARK AI. Aquí verás tus consultas y las respuestas del asistente.",
    path: `${voicePhraseBasePath}/scope_outside_vark.mp3`,
    locale: "es-MX",
    provider: "elevenlabs",
    model: defaultElevenLabsModelId,
    voiceId: defaultElevenLabsVoiceId,
    outputFormat: defaultElevenLabsOutputFormat,
    version: "1",
  },
  codi_qr_generated: {
    id: "codi_qr_generated",
    text: "Se generó el QR.",
    path: `${voicePhraseBasePath}/codi_qr_generated.mp3`,
    locale: "es-MX",
    provider: "elevenlabs",
    model: defaultElevenLabsModelId,
    voiceId: defaultElevenLabsVoiceId,
    outputFormat: defaultElevenLabsOutputFormat,
    version: "1",
  },
  payment_confirmed: {
    id: "payment_confirmed",
    text: "Pago confirmado.",
    path: `${voicePhraseBasePath}/payment_confirmed.mp3`,
    locale: "es-MX",
    provider: "elevenlabs",
    model: defaultElevenLabsModelId,
    voiceId: defaultElevenLabsVoiceId,
    outputFormat: defaultElevenLabsOutputFormat,
    version: "1",
  },
};

export function isVoicePhraseId(value: unknown): value is VoicePhraseId {
  return typeof value === "string" && Object.hasOwn(voicePhraseLibrary, value);
}

export function getVoicePhrase(id: VoicePhraseId | undefined | null): VoicePhraseEntry | undefined {
  return id && isVoicePhraseId(id) ? voicePhraseLibrary[id] : undefined;
}
