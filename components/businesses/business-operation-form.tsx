"use client";

import { useActionState, type ReactNode } from "react";
import type { BusinessOperationState } from "@/lib/businesses/actions";

export function BusinessOperationForm({ action, label, children }: {
  action: (state: BusinessOperationState, form: FormData) => Promise<BusinessOperationState>;
  label: string;
  children?: ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return <form action={submit} aria-busy={pending} className="space-y-2">
    <fieldset disabled={pending} className="min-w-0 space-y-3">
      {children}
      <button type="submit" className="ui-button ui-button-secondary">{pending ? "Guardando…" : label}</button>
    </fieldset>
    {state.error ? <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>
      : <p role="status" className={state.message ? "text-sm text-success-text" : "sr-only"}>{state.message ?? (pending ? "Guardando…" : "")}</p>}
  </form>;
}
