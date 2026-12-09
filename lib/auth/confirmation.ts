type LinkParam = string | string[] | null | undefined;

export type AuthLink =
  | { kind: "otp"; credential: string; type: "email" | "recovery"; recovery: boolean }
  | { kind: "pkce"; credential: string; recovery: boolean };

type LinkParams = { token_hash?: LinkParam; code?: LinkParam; type?: LinkParam; flow?: LinkParam; next?: LinkParam };

const credentialPattern = /^[a-zA-Z0-9_-]{8,512}$/;

export function isRecoveryLink({ type, flow, next }: LinkParams): boolean {
  return type === "recovery" || flow === "recovery" || next === "/actualizar-contrasena";
}

export function readAuthLink(params: LinkParams): AuthLink | undefined {
  const { token_hash, type, code } = params;
  if (token_hash && !code && typeof token_hash === "string" && credentialPattern.test(token_hash)) {
    if (type === "recovery") return { kind: "otp", credential: token_hash, type, recovery: true };
    if (type === "signup" || type === "email") return { kind: "otp", credential: token_hash, type: "email", recovery: false };
  }
  if (code && !token_hash && typeof code === "string" && credentialPattern.test(code)) {
    return { kind: "pkce", credential: code, recovery: isRecoveryLink(params) };
  }
}

export function confirmErrorPath(code: string, recovery: boolean): string {
  return "/auth/confirm/error?" + new URLSearchParams({
    code, ...(recovery ? { flow: "recovery" } : {}),
  });
}

export function confirmationError(error: { code?: string; status?: number }): string {
  if (error.code === "otp_expired" || error.code === "flow_state_expired") return "otp_expired";
  if (error.code === "pkce_code_verifier_not_found" || error.code === "flow_state_not_found") return "pkce_unavailable";
  if (error.status === 429) return "rate_limited";
  return "verification_failed";
}
