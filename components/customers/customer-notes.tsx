"use client";

import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { createCustomerNote, deleteCustomerNote, updateCustomerNote } from "@/lib/domain/customers/note-actions";
import { noteMaxLength, type NoteFormState } from "@/lib/domain/customers/profile-rules";

export type NoteView = {
  id: string;
  content: string;
  author: string;
  created: string;
  createdIso: string;
  edited: string | null;
  canManage: boolean;
};

const empty: NoteFormState = {};

function NoteField({ id, defaultValue, error, disabled, label, focus = false }: {
  id: string; defaultValue?: string; error?: string; disabled: boolean; label: string; focus?: boolean;
}) {
  const [length, setLength] = useState([...(defaultValue ?? "")].length);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold">{label}</label>
      <textarea id={id} name="content" required rows={3} autoFocus={focus} maxLength={noteMaxLength} defaultValue={defaultValue}
        readOnly={disabled} onChange={event => setLength([...event.target.value].length)}
        aria-invalid={Boolean(error)} aria-describedby={id + "-help" + (error ? " " + id + "-error" : "")}
        className="ui-input mt-1.5 block w-full min-w-0" />
      <p id={id + "-help"} className="mt-1 flex justify-between gap-2 text-xs text-muted">
        <span>Solo la ve tu equipo. No se envía al cliente ni a VARK AI.</span>
        <span className="tabular-nums" aria-live="polite">{length}/{noteMaxLength}</span>
      </p>
      {error && <p id={id + "-error"} role="alert" className="mt-1 text-sm text-error-text">{error}</p>}
    </div>
  );
}

export function NewCustomerNote({ businessId, customerId }: { businessId: string; customerId: string }) {
  const { canSend } = useWorkspaceConnection();
  const [state, action, pending] = useActionState(createCustomerNote.bind(null, businessId, customerId), empty);

  // Un formulario nuevo después de guardar evita reenviar la misma nota.
  return (
    <form key={state.saved ?? 0} action={action} aria-busy={pending} className="space-y-3">
      <NoteField id="new-note" label="Nueva nota interna" error={state.field} disabled={pending} />
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="ui-button ui-button-primary" disabled={pending || !canSend}>
          {pending ? <><MotionSpinner /> Guardando…</> : "Guardar nota"}
        </button>
        <p role="status" className="text-sm text-muted">{pending ? "Guardando la nota…" : state.saved ? "Nota guardada." : ""}</p>
      </div>
    </form>
  );
}

function NoteEditor({ businessId, customerId, note, close }: {
  businessId: string; customerId: string; note: NoteView; close: () => void;
}) {
  const { canSend } = useWorkspaceConnection();
  const [state, action, pending] = useActionState(async (previous: NoteFormState, data: FormData) => {
    const result = await updateCustomerNote(businessId, customerId, note.id, previous, data);
    if (result.saved) close();
    return result;
  }, empty);
  return (
    <form action={action} aria-busy={pending} className="space-y-3">
      <NoteField id={"note-" + note.id} label="Editar nota" focus defaultValue={note.content} error={state.field} disabled={pending} />
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="ui-button ui-button-primary" disabled={pending || !canSend}>
          {pending ? <><MotionSpinner /> Guardando…</> : "Guardar cambios"}
        </button>
        <button type="button" className="ui-button ui-button-ghost" onClick={close} disabled={pending}>Cancelar</button>
      </div>
    </form>
  );
}

function NoteDeletion({ businessId, customerId, note, close }: {
  businessId: string; customerId: string; note: NoteView; close: () => void;
}) {
  const { canSend } = useWorkspaceConnection();
  const confirm = useRef<HTMLButtonElement>(null);
  const [state, action, pending] = useActionState(async () => {
    const result = await deleteCustomerNote(businessId, customerId, note.id);
    if (result.saved) close();
    return result;
  }, empty);
  useEffect(() => { confirm.current?.focus(); }, []);
  return (
    <form action={action} aria-busy={pending} className="space-y-3 rounded-control border border-error-text/30 bg-error-bg/40 p-3">
      <p className="text-sm font-semibold">¿Eliminar esta nota? Esta acción no se puede deshacer.</p>
      {state.error && <p role="alert" className="text-sm text-error-text">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button ref={confirm} type="submit" className="ui-button ui-button-danger" disabled={pending || !canSend}>
          {pending ? <><MotionSpinner /> Eliminando…</> : "Sí, eliminar nota"}
        </button>
        <button type="button" className="ui-button ui-button-ghost" onClick={close} disabled={pending}>Cancelar</button>
      </div>
    </form>
  );
}

export function CustomerNoteList({ businessId, customerId, notes }: { businessId: string; customerId: string; notes: NoteView[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const close = useCallback(() => { setEditing(null); setRemoving(null); }, []);

  return (
    <ol aria-label="Notas internas" className="divide-y divide-line border-y border-line">
      {notes.map(note => (
        <li key={note.id} className="min-w-0 space-y-2 py-4">
          {editing === note.id ? <NoteEditor businessId={businessId} customerId={customerId} note={note} close={close} /> : <>
            <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{note.content}</p>
            <p className="text-xs text-muted">
              {note.author} · <time dateTime={note.createdIso}>{note.created}</time>{note.edited && <> · Editada {note.edited}</>}
            </p>
            {note.canManage && removing !== note.id && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="ui-button ui-button-ghost" onClick={() => { setRemoving(null); setEditing(note.id); }}>
                  Editar<span className="sr-only"> nota</span>
                </button>
                <button type="button" className="ui-button ui-button-ghost text-error-text" onClick={() => { setEditing(null); setRemoving(note.id); }}>
                  Eliminar<span className="sr-only"> nota</span>
                </button>
              </div>
            )}
            {removing === note.id && <NoteDeletion businessId={businessId} customerId={customerId} note={note} close={close} />}
          </>}
        </li>
      ))}
    </ol>
  );
}
