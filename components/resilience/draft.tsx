"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { draftKey, packDraft, readDraft, unpackDraft, writeDraft } from "@/lib/resilience/drafts";
import { useWorkspaceConnection } from "./workspace-resilience";

const empty = () => "";
const subscribe = () => () => {};

export function useWorkspaceDraft<T>(scope: string, decode: (value: unknown) => T | undefined) {
  const { userId, business } = useWorkspaceConnection();
  const key = draftKey(userId, business, scope);
  const stored = useSyncExternalStore(subscribe, () => readDraft(key), empty);
  const [edit, setEdit] = useState<{ key: string; raw: string; saved: boolean }>();
  const current = edit?.key === key ? edit : undefined;
  const raw = current?.raw ?? stored;
  const value = useMemo(() => decode(unpackDraft(raw)), [decode, raw]);

  function replace(rawValue: string) {
    setEdit({ key, raw: rawValue, saved: writeDraft(key, rawValue) });
  }

  return { value, saved: value !== undefined && (current?.saved ?? true), save: (next: T) => replace(packDraft(next)), clear: () => replace("") };
}

type FieldDraft = Record<string, string>;

function fieldDraft(value: unknown): FieldDraft | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const entries = Object.entries(value).filter((item): item is [string, string] =>
    /^[\w-]{1,32}$/.test(item[0]) && typeof item[1] === "string" && item[1].length <= 500);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
function isControl(node: unknown): node is Control {
  return node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement
    || (node instanceof HTMLInputElement && !["hidden", "password", "file", "checkbox", "radio"].includes(node.type));
}

function restoreControl(control: Control, value: string) {
  if (control.isConnected) control.value = value;
}

export function useFormDraft(ref: RefObject<HTMLFormElement | null>, scope: string, fields: readonly string[]) {
  const original = useRef(new Map<Control, string>());
  const draft = useWorkspaceDraft(scope, fieldDraft);
  const current = draft.value as FieldDraft | undefined;

  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    for (const field of fields) {
      const control = form.elements.namedItem(field);
      if (!isControl(control)) continue;
      if (!original.current.has(control)) original.current.set(control, control.value);
      if (current && Object.hasOwn(current, field)) {
        const value = current[field];
        if (!(control instanceof HTMLSelectElement) || [...control.options].some(option => option.value === value)) {
          restoreControl(control, value);
        }
      }
    }
  }, [current, fields, ref]);

  return {
    value: draft.value,
    saved: draft.saved,
    clear: draft.clear,
    change(target: EventTarget) {
      if (!isControl(target) || !fields.includes(target.name)) return;
      draft.save({ ...current, [target.name]: target.value.slice(0, 500) });
    },
    discard() {
      for (const [control, value] of original.current) restoreControl(control, value);
      draft.clear();
    },
  };
}

export function DraftNotice({ available, saved, discard, disabled = false }: {
  available: boolean; saved: boolean; discard: () => void; disabled?: boolean;
}) {
  return available ? <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
    <span role="status" className="text-muted">{saved ? "Borrador guardado en esta pestaña" : "Borrador en pantalla. Evita recargar."}</span>
    <button type="button" onClick={discard} disabled={disabled} className="min-h-8 font-semibold text-action underline underline-offset-4 disabled:opacity-50">Descartar borrador</button>
  </div> : null;
}
