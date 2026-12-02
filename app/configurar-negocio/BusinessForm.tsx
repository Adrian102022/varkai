"use client";

import { useActionState, useState } from "react";
import { AuthSubmit } from "@/components/auth/auth-submit";
import { createFirstBusiness, type BusinessFormState } from "@/lib/businesses/actions";

const initialState: BusinessFormState = {};

export default function BusinessForm() {
  const [state, action, pending] = useActionState(createFirstBusiness, initialState);
  const [name, setName] = useState("");

  return (
    <form action={action} aria-busy={pending} className="space-y-5">
      <div>
        <label htmlFor="business-name" className="block text-sm font-semibold text-ink">
          Nombre del negocio
        </label>
        <input
          id="business-name"
          name="name"
          required
          autoComplete="organization"
          value={name}
          readOnly={pending}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(state.fieldError)}
          aria-describedby={state.fieldError ? "business-name-error" : undefined}
          className="ui-input mt-1.5 w-full"
          placeholder="Abarrotes La Esquina"
        />
        {state.fieldError && (
          <p id="business-name-error" role="alert" className="mt-2 text-sm text-error-text">{state.fieldError}</p>
        )}
      </div>
      {state.message && <p role="alert" className="ui-alert ui-alert-error">{state.message}</p>}
      <AuthSubmit pending={pending} pendingLabel="Creando negocio…">Crear negocio</AuthSubmit>
      <span role="status" className="sr-only">{pending ? "Guardando tu negocio…" : ""}</span>
    </form>
  );
}
