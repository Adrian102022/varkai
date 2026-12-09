"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AuthField } from "@/components/auth/auth-field";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { registerAction } from "@/lib/auth/actions";
import type { AuthFormState } from "@/lib/auth/form-state";

export default function RegisterForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(registerAction, { status: "idle" });

  return (
    <form className="space-y-4" action={action} aria-busy={pending}>
      {state.status === "error" && state.message && (
        <p role="alert" className="ui-alert ui-alert-error">{state.message}</p>
      )}

      {state.status === "success" && (
        <p role="status" className="ui-alert ui-alert-success">
          Si tu cuenta requiere confirmación, recibirás un correo. Si ya la confirmaste, puedes iniciar sesión.
        </p>
      )}

      <AuthField name="fullName" label="Nombre completo" autoComplete="name" error={state.fieldErrors?.fullName} />
      <AuthField name="email" label="Correo electrónico" type="email" autoComplete="username"
        placeholder="nombre@correo.com" error={state.fieldErrors?.email} />
      <AuthField name="password" label="Contraseña" type="password" autoComplete="new-password"
        placeholder="Mínimo 8 caracteres" error={state.fieldErrors?.password} />
      <AuthField name="passwordConfirmation" label="Confirmar contraseña" type="password" autoComplete="new-password"
        error={state.fieldErrors?.passwordConfirmation} />

      <AuthSubmit pending={pending} pendingLabel="Creando cuenta…" disabled={state.status === "success"}>Registrarse</AuthSubmit>
      <Link href="/reenviar-confirmacion" className="ui-button ui-button-ghost w-full justify-center">Reenviar correo de confirmación</Link>
    </form>
  );
}
