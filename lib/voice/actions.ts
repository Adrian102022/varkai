"use server";

import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { cancelOffer as cancelProposal, confirmOffer, interpretTurn } from "@/lib/ai/actions";
import type { AssistantContext, Reply } from "@/lib/ai/contracts";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { mintAccessToken, sampleRate, turnsUrl } from "./cartesia";
import { maxListenSeconds } from "./credits";
import { resolvePhraseAudio } from "./phrase-files";
import { getVoicePhrase } from "./phrases";
import { reserve, settle, speak, ttsState, voiceState, type Spoken } from "./server";
import { speechFor } from "./speech";
import { demoReply, voiceDemoEnabled } from "./demo";

export type VoiceAvailability = { enabled: boolean; listen?: boolean; speaks: boolean; autoplay?: boolean; demo?: boolean };
export type ListenTicket = { url: string; reservation: string; maxSeconds: number; sampleRate: number } | { error: string };
export type VoiceReply = { reply: Reply; speech: string; spoken?: Spoken; spokenError?: string };

const unavailable = "VARK Voice no está disponible. Puedes escribir tu instrucción.";

async function member(business: string) {
  const { supabase, user } = await requireWorkspaceUser("/app/inteligencia", AbortSignal.timeout(12_000));
  const memberships = await readMemberships(supabase, user.id);
  const active = isCustomerId(business) && memberships.data ? resolveActiveMembership(memberships.data, business) : undefined;
  return active ? user.id : null;
}

/** Emite un token temporal solo para reconocimiento, tras reservar el máximo de segundos de la sesión. */
export async function startListening(business: string): Promise<ListenTicket> {
  const actor = await member(business);
  const state = voiceState();
  if (!actor || !state.enabled) return { error: unavailable };
  const reserved = await reserve(actor, business, "stt", maxListenSeconds, {
    provider: "cartesia",
    model: state.config.sttModel,
  });
  if (!reserved.ok) {
    return {
      error: reserved.error === "rate" ? "Espera un momento antes de volver a hablar." : unavailable,
    };
  }
  const token = await mintAccessToken({ apiKey: state.config.apiKey }, "stt", 60);
  if (!token.ok) {
    await settle(reserved.reservation.id, actor, 0, null, { status: "error", errorCode: token.error });
    return { error: token.error === "credits" ? "Cartesia rechazó la sesión por créditos insuficientes." : "No se pudo conectar con el servicio de voz." };
  }
  return { url: turnsUrl(token.token, state.config.sttModel), reservation: reserved.reservation.id, maxSeconds: maxListenSeconds, sampleRate };
}

/** Ajusta la reserva al audio que realmente se envió. */
export async function finishListening(business: string, reservation: string, seconds: number, latency: number | null) {
  const actor = await member(business);
  if (!actor || !isCustomerId(reservation) || !Number.isFinite(seconds)) return;
  await settle(reservation, actor, Math.max(0, Math.min(maxListenSeconds, seconds)), latency, { status: "ok" });
}

async function withSpeech(business: string, reply: Reply, confirmation = false, simulation = localVerifyEnabled()): Promise<VoiceReply> {
  const speech = speechFor(reply, { simulation, confirmation });
  if (reply.audioPhraseId) {
    const libraryAudio = resolvePhraseAudio(reply.audioPhraseId);
    if (libraryAudio) {
      const entry = getVoicePhrase(reply.audioPhraseId);
      return { reply, speech: entry?.text ?? speech, spoken: libraryAudio };
    }
  }
  if (!ttsState().enabled) return { reply, speech };
  const actor = await member(business);
  if (!actor) return { reply, speech };
  const { spoken, error } = await speak(actor, business, speech, { audioPhraseId: reply.audioPhraseId });
  return { reply, speech, spoken, spokenError: error };
}

/** La transcripción final entra al mismo contrato de Intelligence que el teclado. Nunca autoriza. */
export async function interpretVoiceTurn(business: string, scope: string, transcript: string, context?: AssistantContext): Promise<VoiceReply> {
  const text = typeof transcript === "string" ? transcript.replace(/\s+/g, " ").trim() : "";
  const reply = await interpretTurn(business, scope, text, context);
  return withSpeech(business, reply);
}

/** Llamada solo desde el botón de VARK Confirm. Comunica el resultado verificado por el servidor. */
export async function authorizeWithSpeech(business: string, scope: string, offer: string, digest: string): Promise<VoiceReply> {
  return withSpeech(business, await confirmOffer(business, scope, offer, digest), true);
}

export async function cancelWithSpeech(business: string, scope: string, offer: string): Promise<VoiceReply> {
  return withSpeech(business, await cancelProposal(business, scope, offer), true);
}

export async function interpretVoiceDemo(business: string, transcript: string, stage: unknown) {
  if (!await voiceDemoEnabled() || !await member(business)) {
    return { reply: { error: true, message: "La demo de voz no está disponible." } as Reply, speech: "", stage: "initial" as const };
  }
  const result = await demoReply(transcript, stage);
  return { ...await withSpeech(business, result.reply, false, true), stage: result.stage };
}
