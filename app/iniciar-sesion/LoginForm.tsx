"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuthField } from "@/components/auth/auth-field";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { loginAction } from "@/lib/auth/actions";
import type { AuthFormState } from "@/lib/auth/form-state";

export default function LoginForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(loginAction, { status: "idle" });
  const searchParams = useSearchParams();
  const next = searchParams.get("next");

  return (
    <form className="space-y-4" action={action} aria-busy={pending}>
      {state.status === "error" && state.message && (
        <p role="alert" className="ui-alert ui-alert-error">{state.message}</p>
      )}

      <AuthField name="email" label="Correo electrónico" type="email" autoComplete="username"
        placeholder="nombre@correo.com" error={state.fieldErrors?.email} />
      <AuthField name="password" label="Contraseña" type="password" autoComplete="current-password"
        error={state.fieldErrors?.password} />

      <input type="hidden" name="next" value={next || "/app"} />

      <AuthSubmit pending={pending} pendingLabel="Iniciando sesión…">Iniciar sesión</AuthSubmit>

      <Link href="/recuperar-contrasena" className="ui-button ui-button-ghost w-full justify-center">
        Recuperar contraseña
      </Link>
      <Link href="/reenviar-confirmacion" className="ui-button ui-button-ghost w-full justify-center">
        Reenviar correo de confirmación
      </Link>
    </form>
  );
}
