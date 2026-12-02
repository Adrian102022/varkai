"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AuthField } from "@/components/auth/auth-field";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { requestPasswordResetAction } from "@/lib/auth/actions";
import type { AuthFormState } from "@/lib/auth/form-state";

export default function PasswordResetForm() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(requestPasswordResetAction, { status: "idle" });

  return (
    <form className="space-y-4" action={action} aria-busy={pending}>
      {state.status === "error" && state.message && (
        <p role="alert" className="ui-alert ui-alert-error">{state.message}</p>
      )}

      {state.status === "success" && (
        <p role="status" className="ui-alert ui-alert-success">
          Si existe una cuenta con ese correo, recibirás un enlace para cambiar tu contraseña.
        </p>
      )}

      <AuthField name="email" label="Correo electrónico" type="email" autoComplete="email"
        placeholder="nombre@correo.com" error={state.fieldErrors?.email} />

      <AuthSubmit pending={pending} pendingLabel="Enviando enlace…" disabled={state.status === "success"}>Enviar enlace de recuperación</AuthSubmit>

      <Link href="/iniciar-sesion" className="ui-button ui-button-ghost w-full justify-center">
        Volver a iniciar sesión
      </Link>
    </form>
  );
}
