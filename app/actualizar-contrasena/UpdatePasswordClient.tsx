"use client";

import { useActionState } from "react";
import { AuthField } from "@/components/auth/auth-field";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { updatePasswordAction } from "@/lib/auth/actions";
import type { AuthFormState } from "@/lib/auth/form-state";

export default function UpdatePasswordClient() {
  const [state, action, pending] = useActionState<AuthFormState, FormData>(updatePasswordAction, { status: "idle" });

  return (
    <form className="space-y-4" action={action} aria-busy={pending}>
      {state.status === "error" && state.message && (
        <p role="alert" className="ui-alert ui-alert-error">{state.message}</p>
      )}
      {state.status === "success" && (
        <p role="status" className="ui-alert ui-alert-success">Contraseña actualizada. Abriendo el panel…</p>
      )}

      <AuthField name="password" label="Nueva contraseña" type="password" autoComplete="new-password"
        error={state.fieldErrors?.password} />
      <AuthField name="passwordConfirmation" label="Confirmar nueva contraseña" type="password" autoComplete="new-password"
        error={state.fieldErrors?.passwordConfirmation} />

      <AuthSubmit pending={pending} pendingLabel="Guardando contraseña…" disabled={state.status === "success"}>Actualizar contraseña</AuthSubmit>
    </form>
  );
}
