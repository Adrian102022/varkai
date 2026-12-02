import "server-only";

import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { synthesize } from "./cartesia";
import { readVoiceConfig } from "./config";
import type { UsageKind } from "./credits";

// Secretos solo en el servidor. Nunca NEXT_PUBLIC_ para Cartesia.
export function voiceState() {
  return readVoiceConfig(process.env);
}

export type Reservation = { id: string; credits: number; remaining: number };
export type ReserveFailure = "budget" | "rate" | "unavailable";

export async function reserve(actor: string, business: string, kind: UsageKind, units: number, budget: number)
  : Promise<{ ok: true; reservation: Reservation } | { ok: false; error: ReserveFailure }> {
  const admin = createSupabaseAdmin();
  if (!admin) return { ok: false, error: "unavailable" };
  const result = await admin.rpc("voice_reserve", { p_actor: actor, p_business: business, p_kind: kind, p_units: units, p_budget: budget });
  if (result.error?.code === "PT402") return { ok: false, error: "budget" };
  if (result.error?.code === "PT429") return { ok: false, error: "rate" };
  const data = result.data as { id?: string; credits?: number; remaining?: number } | null;
  if (result.error || typeof data?.id !== "string") return { ok: false, error: "unavailable" };
  return { ok: true, reservation: { id: data.id, credits: Number(data.credits), remaining: Number(data.remaining) } };
}

export async function settle(id: string, actor: string, units: number, latency: number | null) {
  const admin = createSupabaseAdmin();
  if (!admin) return null;
  const result = await admin.rpc("voice_settle", { p_id: id, p_actor: actor, p_units: units, p_latency: latency === null ? null : Math.round(latency) });
  return result.error ? null : result.data as { credits: number } | null;
}

export type Spoken = { audio: string; type: string; ms: number; characters: number; credits: number; remaining: number };

/** Sintetiza un texto que el servidor ya compuso. Reserva créditos antes y se ajusta al resultado. */
export async function speak(actor: string, business: string, text: string): Promise<{ spoken?: Spoken; error?: string }> {
  const state = voiceState();
  if (!state.enabled) return { error: "disabled" };
  if (!state.config.voice) return { error: "no_voice" };
  const reserved = await reserve(actor, business, "tts", text.length, state.config.budget);
  if (!reserved.ok) return { error: reserved.error };
  const started = performance.now();
  const result = await synthesize({ apiKey: state.config.apiKey }, { text, voice: state.config.voice, model: state.config.ttsModel,
    language: state.config.language });
  const ms = performance.now() - started;
  if (!result.ok) {
    // Una síntesis fallida no se cobra en el registro local; Cartesia puede facturar si llegó a procesarla.
    await settle(reserved.reservation.id, actor, result.error === "timeout" ? text.length : 0, ms);
    return { error: result.error };
  }
  await settle(reserved.reservation.id, actor, result.characters, ms);
  return { spoken: { audio: Buffer.from(result.audio).toString("base64"), type: result.type, ms, characters: result.characters,
    credits: reserved.reservation.credits, remaining: reserved.reservation.remaining } };
}
