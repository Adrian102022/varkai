"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, type ReactNode } from "react";
import { DraftNotice, useFormDraft } from "@/components/resilience/draft";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import type { BusinessOperationState } from "@/lib/businesses/actions";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, withDeadline } from "@/lib/resilience/operation";

const noFields: readonly string[] = [];
const settingsFields = ["name", "zone", "reminder_days"] as const;
const preferenceFields = ["autoplay"] as const;

export function BusinessOperationForm({ action, label, children, draftScope }: {
  action: (state: BusinessOperationState, form: FormData) => Promise<BusinessOperationState>;
  label: string;
  children?: ReactNode;
  draftScope?: "settings" | "preferences";
}) {
  const router = useRouter();
  const { canSend, check } = useWorkspaceConnection();
  const locked = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const draft = useFormDraft(form, draftScope ?? "", draftScope === "settings" ? settingsFields : draftScope === "preferences" ? preferenceFields : noFields);
  const [state, submit, pending] = useActionState(async (previous: BusinessOperationState, data: FormData) => {
    if (locked.current) return previous;
    if (!canSendNow(canSend)) return { error: needsConnection };
    locked.current = true;
    try {
      const result = await withDeadline(action(previous, data));
      if (draftScope && !result.error && (result.message || result.href)) draft.clear();
      if (result.href) router.replace(result.href);
      return result;
    } catch {
      check();
      return { error: "No se pudo confirmar el cambio. Revisa la configuración actual antes de volver a guardar." };
    } finally {
      locked.current = false;
    }
  }, {});
  return <form ref={form} action={submit} onChange={event => draft.change(event.target)}
    onReset={event => { if (draftScope) event.preventDefault(); }} aria-busy={pending} className="space-y-2">
    <fieldset disabled={pending} className="min-w-0 space-y-3">
      {children}
      <button type="submit" disabled={!canSend} className="ui-button ui-button-secondary">{pending ? "Guardando…" : label}</button>
    </fieldset>
    <DraftNotice available={Boolean(draft.value)} saved={draft.saved} disabled={pending} discard={draft.discard} />
    {state.error ? <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>
      : <p role="status" className={state.message ? "text-sm text-success-text" : "sr-only"}>{state.message ?? (pending ? "Guardando…" : "")}</p>}
  </form>;
}
