import { NextResponse } from "next/server";
import { readMemberships, resolveActiveMembership } from "@/lib/businesses/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { supabaseConfig } from "@/lib/db/supabase/env";
import { createClient } from "@/lib/db/supabase/server";
import { maxElevenLabsSpeechChars } from "@/lib/voice/elevenlabs";
import { speak, ttsState } from "@/lib/voice/server";

const statusByError: Record<string, number> = {
  disabled: 503,
  no_voice: 503,
  unavailable: 503,
  credits: 402,
  rate: 429,
  rate_limit: 429,
  unauthorized: 502,
  invalid_request: 400,
  provider: 502,
  invalid_response: 502,
  timeout: 504,
  aborted: 499,
};

export async function POST(request: Request) {
  if (!supabaseConfig) {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user || user.is_anonymous) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { business?: unknown; text?: unknown } | null = null;
  try {
    body = (await request.json()) as { business?: unknown; text?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const business = typeof body?.business === "string" ? body.business.trim() : "";
  const text = typeof body?.text === "string" ? body.text.replace(/\s+/g, " ").trim() : "";
  if (!isCustomerId(business) || !text || text.length > maxElevenLabsSpeechChars) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const memberships = await readMemberships(supabase, user.id);
  const active = memberships.data ? resolveActiveMembership(memberships.data, business) : undefined;
  if (!active) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const tts = ttsState();
  if (!tts.enabled) {
    return NextResponse.json({ error: tts.reason === "disabled" ? "disabled" : "no_voice" }, { status: 503 });
  }

  const { spoken, error } = await speak(user.id, business, text, { signal: request.signal });
  if (!spoken) {
    const code = error ?? "provider";
    return NextResponse.json({ error: code }, { status: statusByError[code] ?? 502 });
  }

  return NextResponse.json(spoken, {
    headers: { "cache-control": "no-store" },
  });
}
