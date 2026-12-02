import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/db/supabase/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const isRecovery = type === "recovery";

  function redirect(path: string, code?: string) {
    const params = new URLSearchParams();
    if (code) {
      params.set("code", code);
      if (isRecovery) params.set("flow", "recovery");
    }
    return new NextResponse(null, {
      status: 303,
      headers: {
        Location: params.size ? `${path}?${params}` : path,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  }

  function reject(code: string) {
    return redirect("/auth/confirm/error", code);
  }

  if (!tokenHash || (!isRecovery && type !== "email" && type !== "signup")) {
    return reject("invalid_link");
  }

  const signal = AbortSignal.timeout(10_000);
  try {
    const supabase = await createClient(signal);
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: isRecovery ? "recovery" : "email",
    });

    if (signal.aborted) return reject("verification_timeout");
    if (error) return reject(error.code ?? "verification_failed");
    if (!data.session) return reject("session_missing");

    return redirect(isRecovery ? "/actualizar-contrasena" : "/app");
  } catch {
    return reject(signal.aborted ? "verification_timeout" : "verification_failed");
  }
}
