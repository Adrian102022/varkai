"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AuthField } from "@/components/auth/auth-field";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { registerAction } from "@/lib/auth/actions";
import { termsVersion, privacyVersion } from "@/lib/legal/versions";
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

      <fieldset className="space-y-2 rounded-control border border-line p-3">
        <legend className="px-1 text-sm font-semibold">Documentos legales</legend>
        <p className="text-sm text-muted">Consulta los <Link href="/terminos" target="_blank" rel="noopener" className="underline">Términos y condiciones</Link> y el <Link href="/privacidad" target="_blank" rel="noopener" className="underline">Aviso de privacidad</Link> antes de crear tu cuenta. Se abren en otra pestaña.</p>
        <input type="hidden" name="termsVersion" value={termsVersion} />
        <input type="hidden" name="privacyVersion" value={privacyVersion} />
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input className="size-5 shrink-0 accent-action" type="checkbox" name="acceptTerms" value="yes" required />
          Acepto los Términos y condiciones.
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input className="size-5 shrink-0 accent-action" type="checkbox" name="consentAccountPrivacy" value="yes" required />
          Leí el Aviso de privacidad y consiento el tratamiento de mis datos personales, incluidos los financieros y patrimoniales de mi cuenta, para crear y administrar mi cuenta.
        </label>
      </fieldset>

      <AuthSubmit pending={pending} pendingLabel="Creando cuenta…" disabled={state.status === "success"}>Registrarse</AuthSubmit>
      <Link href="/reenviar-confirmacion" className="ui-button ui-button-ghost w-full justify-center">Reenviar correo de confirmación</Link>
    </form>
  );
}
