"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";
import { MotionSpinner } from "@/components/motion/feedback";

type State = { error?: string };

export function FinancialForm({ perform, children, label, cancel }: {
  perform: (state: State, form: FormData) => Promise<State>;
  children: ReactNode;
  label: string;
  cancel?: string;
}) {
  const [state, submit, pending] = useActionState(perform, {});
  return (
    <form action={submit} onReset={(event) => event.preventDefault()} aria-busy={pending} className="ui-surface vark-motion-enter max-w-3xl space-y-5 p-4 sm:p-6">
      <fieldset disabled={pending} className="min-w-0 space-y-4">{children}</fieldset>
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-line pt-4 sm:flex sm:flex-wrap">
        <button type="submit" disabled={pending} className="ui-button ui-button-primary">
          {pending ? <><MotionSpinner /> Guardando…</> : label}
        </button>
        {cancel && <Link href={cancel} className="ui-button ui-button-ghost">Cancelar</Link>}
      </div>
      <span role="status" className="sr-only">{pending ? "Guardando movimiento…" : ""}</span>
    </form>
  );
}
