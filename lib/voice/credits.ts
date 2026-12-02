// Tarifas publicadas por Cartesia (docs.cartesia.ai/pricing, 29 de noviembre de 2026):
// TTS ~1 crédito por carácter; Ink-2 por /stt/turns/websocket 3 créditos por segundo, con el silencio incluido;
// Ink-Whisper por /stt 1 crédito cada 2 segundos.
export const creditRates = { stt: 3, batch: 0.5, tts: 1 } as const;
export const defaultBudget = 1000;
export const maxListenSeconds = 15;

export type UsageKind = keyof typeof creditRates;

export function creditsFor(kind: UsageKind, units: number) {
  if (!Number.isFinite(units) || units < 0) throw new Error("units");
  // Redondeo hacia arriba al centavo de crédito, sin el error de coma flotante (4.2 × 3 = 12.600000000000001).
  return Math.ceil(Math.round(units * creditRates[kind] * 1e6) / 1e4) / 100;
}

export function readBudget(raw: string | undefined) {
  const value = Number(raw ?? defaultBudget);
  return Number.isFinite(value) && value > 0 && value <= 100_000 ? value : defaultBudget;
}
