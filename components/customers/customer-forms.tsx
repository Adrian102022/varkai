"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { deleteCustomer, saveCustomer } from "@/lib/domain/customers/actions";
import type { Customer, CustomerFormState } from "@/lib/domain/customers/rules";

const initialState: CustomerFormState = {};
const cancelStyle = "ui-button ui-button-ghost";
const inputStyle = "ui-input mt-1.5 block w-full";

export function CustomerEditor({
  businessId,
  customer,
  cancel,
}: {
  businessId: string;
  customer?: Customer;
  cancel: string;
}) {
  const [state, action, pending] = useActionState(saveCustomer.bind(null, businessId, customer?.id ?? null), initialState);
  const [name, setName] = useState(customer?.name ?? "");
  const [contact, setContact] = useState(customer?.contact ?? "");

  return (
    <form action={action} aria-busy={pending} className="ui-surface ui-elevated max-w-3xl space-y-5 p-4 sm:p-6">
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
          value={name}
          readOnly={pending}
          onChange={(event) => setName(event.target.value)}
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
          value={contact}
          readOnly={pending}
          onChange={(event) => setContact(event.target.value)}
          aria-invalid={Boolean(state.fields?.contact)}
          aria-describedby={state.fields?.contact ? "customer-contact-help customer-contact-error" : "customer-contact-help"}
          className={inputStyle}
        />
        <p id="customer-contact-help" className="mt-1.5 text-sm text-muted">Teléfono, correo o el medio que uses para contactar al cliente.</p>
        {state.fields?.contact && <p id="customer-contact-error" role="alert" className="mt-2 text-sm text-error-text">{state.fields.contact}</p>}
      </div>
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-line pt-4 sm:flex sm:flex-wrap">
        <button type="submit" disabled={pending} className="ui-button ui-button-primary">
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

  return (
    <form action={action} aria-busy={pending} className="ui-surface max-w-3xl space-y-4 p-4 sm:p-6">
      <h2 className="text-lg font-bold tracking-tight [overflow-wrap:anywhere] sm:text-xl">¿Eliminar a {customer.name}?</h2>
      <p className="ui-alert ui-alert-error">Se eliminará su ficha del directorio. Esta acción es permanente.</p>
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Link href={cancel} className={cancelStyle}>Cancelar</Link>
        <button type="submit" disabled={pending} className="ui-button ui-button-danger">
          {pending ? "Eliminando…" : "Sí, eliminar cliente"}
        </button>
      </div>
      <p role="status" className="sr-only">{pending ? "Eliminando la ficha del cliente…" : ""}</p>
    </form>
  );
}
