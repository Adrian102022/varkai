"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { DraftNotice, useFormDraft, useWorkspaceDraft } from "@/components/resilience/draft";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { deleteCustomer, saveCustomer } from "@/lib/domain/customers/actions";
import type { Customer, CustomerFormState } from "@/lib/domain/customers/rules";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";

const initialState: CustomerFormState = {};
const cancelStyle = "ui-button ui-button-ghost";
const inputStyle = "ui-input mt-1.5 block w-full";
const customerFields = ["name", "contact"] as const;
const pendingCustomer = (value: unknown) => value === true ? true : undefined;

export function CustomerEditor({
  businessId,
  customer,
  cancel,
}: {
  businessId: string;
  customer?: Customer;
  cancel: string;
}) {
  const router = useRouter();
  const scope = "customer:" + (customer?.id ?? "new");
  const form = useRef<HTMLFormElement>(null);
  const draft = useFormDraft(form, scope, customerFields);
  const attempt = useWorkspaceDraft("attempt:" + scope, pendingCustomer);
  const { canSend, check } = useWorkspaceConnection();
  const locked = useRef(false);
  const [state, action, pending] = useActionState(async (previous: CustomerFormState, data: FormData) => {
    if (locked.current || attempt.value || previous.href) return previous;
    if (!canSendNow(canSend)) return { error: needsConnection };
    locked.current = true;
    attempt.save(true);
    let uncertain = true;
    try {
      const result = await withDeadline(saveCustomer(businessId, customer?.id ?? null, previous, data));
      uncertain = Boolean(result.uncertain);
      if (!uncertain) attempt.clear();
      if (result.href) {
        draft.clear();
        router.replace(result.href);
      }
      return result;
    } catch {
      check();
      return { error: waitingForReceipt };
    } finally {
      if (!uncertain) locked.current = false;
    }
  }, initialState);

  return (
    <form ref={form} action={action} onChange={event => draft.change(event.target)} onReset={event => event.preventDefault()}
      aria-busy={pending} className="ui-surface ui-elevated max-w-3xl space-y-5 p-4 sm:p-6">
      <header className="border-b border-line pb-4">
        <h2 className="text-xl font-semibold tracking-tight">{customer ? "Editar cliente" : "Nuevo cliente"}</h2>
        {customer && <p className="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{customer.name}</p>}
      </header>
      <div>
        <label htmlFor="customer-name" className="block text-sm font-semibold">Nombre</label>
        <input
          id="customer-name"
          name="name"
          required
          defaultValue={customer?.name ?? ""}
          readOnly={pending}
          aria-invalid={Boolean(state.fields?.name)}
          aria-describedby={state.fields?.name ? "customer-name-error" : undefined}
          className={inputStyle}
        />
        {state.fields?.name && <p id="customer-name-error" role="alert" className="mt-2 text-sm text-error-text">{state.fields.name}</p>}
      </div>
      <div>
        <label htmlFor="customer-contact" className="block text-sm font-semibold">Contacto (opcional)</label>
        <input
          id="customer-contact"
          name="contact"
          defaultValue={customer?.contact ?? ""}
          readOnly={pending}
          aria-invalid={Boolean(state.fields?.contact)}
          aria-describedby={state.fields?.contact ? "customer-contact-help customer-contact-error" : "customer-contact-help"}
          className={inputStyle}
        />
        <p id="customer-contact-help" className="mt-1.5 text-sm text-muted">Teléfono, correo o el medio que uses para contactar al cliente.</p>
        {state.fields?.contact && <p id="customer-contact-error" role="alert" className="mt-2 text-sm text-error-text">{state.fields.contact}</p>}
      </div>
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      {attempt.value && !pending && <p role="status" className="text-sm text-muted">
        Consulta el directorio para comprobar si se guardó. Si ya comprobaste el resultado, puedes descartar este intento.
      </p>}
      <DraftNotice available={Boolean(draft.value || attempt.value)} saved={draft.saved} disabled={pending}
        discard={() => { draft.discard(); attempt.clear(); locked.current = false; }} />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-line pt-4 sm:flex sm:flex-wrap">
        <button type="submit" disabled={pending || !canSend || Boolean(attempt.value)} className="ui-button ui-button-primary">
          {pending ? <><MotionSpinner /> Guardando…</> : customer ? "Guardar cambios" : "Guardar cliente"}
        </button>
        <Link href={cancel} className={cancelStyle}>Cancelar</Link>
      </div>
      <p role="status" className="sr-only">{pending ? "Guardando la ficha del cliente…" : ""}</p>
    </form>
  );
}

export function CustomerDeletion({ businessId, customer, cancel }: {
  businessId: string;
  customer: Customer;
  cancel: string;
}) {
  const [state, action, pending] = useActionState(deleteCustomer.bind(null, businessId, customer.id), initialState);
  const { canSend } = useWorkspaceConnection();

  return (
    <form action={action} onSubmit={event => { if (!canSendNow(canSend)) event.preventDefault(); }}
      aria-busy={pending} className="ui-surface max-w-3xl space-y-4 p-4 sm:p-6">
      <h2 className="text-lg font-bold tracking-tight [overflow-wrap:anywhere] sm:text-xl">¿Eliminar a {customer.name}?</h2>
      <p className="ui-alert ui-alert-error">Se eliminará su ficha del directorio. Esta acción es permanente.</p>
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Link href={cancel} className={cancelStyle}>Cancelar</Link>
        <button type="submit" disabled={pending || !canSend} className="ui-button ui-button-danger">
          {pending ? "Eliminando…" : "Sí, eliminar cliente"}
        </button>
      </div>
      <p role="status" className="sr-only">{pending ? "Eliminando la ficha del cliente…" : ""}</p>
    </form>
  );
}
