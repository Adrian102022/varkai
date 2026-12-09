"use client";

import { useActionState } from "react";
import { AuthField } from "@/components/auth/auth-field";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { resendConfirmationAction } from "@/lib/auth/actions";
import { initialAuthFormState } from "@/lib/auth/form-state";

export default function ResendConfirmationForm() {
  const [state, action, pending] = useActionState(resendConfirmationAction, initialAuthFormState);

  return (
    <form action={action} className="space-y-4" aria-busy={pending}>
      {state.status === "error" && state.message && <p role="alert" className="ui-alert ui-alert-error">{state.message}</p>}
      {state.status === "success" && (
        <p role="status" className="ui-alert ui-alert-success">
          Si tu cuenta sigue pendiente de confirmación, recibirás un correo. Revisa también la carpeta de correo no deseado.
        </p>
      )}
      <AuthField name="email" label="Correo electrónico" type="email" autoComplete="email" error={state.fieldErrors?.email} />
      <AuthSubmit pending={pending} pendingLabel="Enviando correo…">Reenviar correo</AuthSubmit>
    </form>
  );
}
