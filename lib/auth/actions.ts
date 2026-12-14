"use server";

import { acceptsLegalDocuments, privacyVersion, termsVersion } from "@/lib/legal/versions";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/supabase/server";
import type { AuthFormState } from "./form-state";
import { safeNextPath } from "./redirects";
import { confirmErrorPath, confirmationError, isRecoveryLink, readAuthLink } from "./confirmation";

const PASSWORD_MIN_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function siteOrigin(): Promise<string> {
  const publicSite = process.env.NEXT_PUBLIC_SITE_URL;
  if (publicSite && URL.canParse(publicSite)) {
    const url = new URL(publicSite);
    if (url.protocol === "https:" && !url.username && !url.password) return url.origin;
  }

  const origin = (await headers()).get("origin");
  if (origin) {
    try {
      const { hostname } = new URL(origin);
      if (hostname === "127.0.0.1" || hostname === "localhost") {
        return origin;
      }
    } catch {
      // Origen inválido: se usa el valor local por defecto.
    }
  }

  return "http://127.0.0.1:3000";
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim() : "";
}

function validatePassword(password: string, confirmation: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `La contraseña necesita al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  } else if (password !== confirmation) {
    errors.passwordConfirmation = "Las contraseñas no coinciden.";
  }

  return errors;
}

const retryEmailMessage = "Se alcanzó un límite de envío. Espera antes de volver a solicitar un correo.";
const emailFailureMessage = "No pudimos enviar el correo. Intenta más tarde.";

function emailLimited(error: { code?: string; status?: number }) {
  return error.status === 429 || error.code === "over_email_send_rate_limit"
    || error.code === "over_request_rate_limit";
}

export async function resendConfirmationAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readText(formData, "email").toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", fieldErrors: { email: "Escribe un correo válido, por ejemplo nombre@correo.com." } };
  }

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${origin}/auth/confirm` },
  });

  if (error && !["user_not_found", "user_already_exists", "email_exists", "email_already_confirmed"].includes(error.code ?? "")) {
    return { status: "error", message: emailLimited(error) ? retryEmailMessage : emailFailureMessage };
  }
  return { status: "success" };
}

export async function registerAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!acceptsLegalDocuments(formData)) {
    return { status: "error", message: "Revisa y acepta los documentos legales vigentes para crear tu cuenta. Si cambió la versión, recarga el formulario." };
  }
  const fullName = readText(formData, "fullName");
  const email = readText(formData, "email").toLowerCase();
  const password = readText(formData, "password");
  const passwordConfirmation = readText(formData, "passwordConfirmation");

  const fieldErrors: Record<string, string> = {};
  if (!fullName) fieldErrors.fullName = "Escribe tu nombre.";
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "Escribe un correo válido, por ejemplo nombre@correo.com.";
  Object.assign(fieldErrors, validatePassword(password, passwordConfirmation));
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors };
  }

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName, legal_terms_version: termsVersion, legal_privacy_version: privacyVersion },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
    return { status: "error", message: emailLimited(error) ? retryEmailMessage : "No pudimos crear tu cuenta. Intenta de nuevo." };
  }

  return { status: "success" };
}

export async function loginAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readText(formData, "email").toLowerCase();
  const password = readText(formData, "password");
  const next = safeNextPath(readText(formData, "next") || null);

  const fieldErrors: Record<string, string> = {};
  if (!EMAIL_PATTERN.test(email)) fieldErrors.email = "Escribe un correo válido, por ejemplo nombre@correo.com.";
  if (!password) fieldErrors.password = "Escribe tu contraseña.";
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    if (error.code === "email_not_confirmed") {
      return { status: "error", message: "Confirma tu correo para iniciar sesión. Si el enlace ya no funciona, solicita otro." };
    }

    if (error.code === "invalid_credentials") {
      return { status: "error", message: "El correo o la contraseña no coinciden. Revisa los datos e intenta de nuevo." };
    }

    return { status: "error", message: "No pudimos iniciar sesión. Revisa tu conexión e intenta de nuevo." };
  }

  redirect(next);
}

export async function requestPasswordResetAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = readText(formData, "email").toLowerCase();

  if (!EMAIL_PATTERN.test(email)) {
    return { status: "error", fieldErrors: { email: "Escribe un correo válido, por ejemplo nombre@correo.com." } };
  }

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm?next=/actualizar-contrasena`,
  });

  if (error && error.code !== "user_not_found") {
    return { status: "error", message: emailLimited(error) ? retryEmailMessage : emailFailureMessage };
  }

  return { status: "success" };
}

export async function confirmEmailAction(formData: FormData): Promise<void> {
  const params = {
    token_hash: readText(formData, "token_hash"),
    type: readText(formData, "type"),
    code: readText(formData, "code"),
    flow: readText(formData, "flow"),
  };
  const link = readAuthLink(params);
  if (!link) redirect(confirmErrorPath("invalid_link", isRecoveryLink(params)));

  const signal = AbortSignal.timeout(10_000);
  let destination: string;
  try {
    const client = await createClient(signal);
    const result = link.kind === "otp"
      ? await client.auth.verifyOtp({ type: link.type, token_hash: link.credential })
      : await client.auth.exchangeCodeForSession(link.credential);
    if (result.error) {
      destination = confirmErrorPath(confirmationError(result.error), link.recovery);
    } else if (!result.data.session) {
      destination = confirmErrorPath("session_missing", link.recovery);
    } else {
      const recovery = link.recovery || ("redirectType" in result.data && result.data.redirectType === "recovery");
      destination = recovery ? "/actualizar-contrasena" : "/app";
    }
  } catch {
    destination = confirmErrorPath(signal.aborted ? "verification_timeout" : "verification_failed", link.recovery);
  }
  redirect(destination);
}

export async function updatePasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const password = readText(formData, "password");
  const passwordConfirmation = readText(formData, "passwordConfirmation");

  const fieldErrors = validatePassword(password, passwordConfirmation);
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors };
  }

  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) {
    return { status: "error", message: "Tu sesión ya no es válida. Pide un enlace nuevo desde Recuperar contraseña." };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { status: "error", message: "No pudimos guardar la contraseña nueva. Intenta de nuevo." };
  }

  redirect("/app");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
