"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/supabase/server";
import type { AuthFormState } from "./form-state";
import { safeNextPath } from "./redirects";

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

export async function registerAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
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
      data: { full_name: fullName },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });

  if (error) {
    return { status: "error", message: "No pudimos crear tu cuenta. Intenta de nuevo." };
  }

  return { status: "success", message: email };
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
      return { status: "error", message: "Todavía no confirmas tu correo. Abre el enlace que te enviamos y vuelve a intentar." };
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

  if (error) {
    return { status: "error", message: "No pudimos enviar el enlace. Revisa tu conexión e intenta de nuevo." };
  }

  return { status: "success" };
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
