"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef, type ReactNode } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { DraftNotice, useFormDraft, useWorkspaceDraft } from "@/components/resilience/draft";
import { RecoveryNotice, useOperationRecovery } from "@/components/resilience/recovery";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { debtUrl } from "@/lib/domain/debts/rules";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";

type State = { error?: string; href?: string; uncertain?: boolean };
const debtFields = ["client", "concept", "amount", "due_date", "description"] as const;
const paymentFields = ["amount", "method"] as const;
const pendingDebt = (value: unknown) => value === true ? true : undefined;

export function FinancialForm({ perform, children, label, cancel, business, payment }: {
  perform: (state: State, form: FormData) => Promise<State>;
  children: ReactNode;
  label: string;
  cancel?: string;
  business: string;
  payment?: { debt: string; request: string };
}) {
  const router = useRouter();
  const scope = payment ? "payment:" + payment.debt : "new-debt";
  const form = useRef<HTMLFormElement>(null);
  const draft = useFormDraft(form, scope, payment ? paymentFields : debtFields);
  const debtAttempt = useWorkspaceDraft("attempt:" + scope, pendingDebt);
  const recovery = useOperationRecovery(scope, business, "debt_payment", payment?.request ?? "");
  const { canSend, check } = useWorkspaceConnection();
  const lock = useRef(false);
  const waiting = payment ? recovery.waiting : Boolean(debtAttempt.value);
  const [state, submit, pending] = useActionState(async (previous: State, data: FormData) => {
    if (lock.current || waiting || previous.href) return previous;
    if (!canSendNow(canSend)) return { error: needsConnection };
    lock.current = true;
    if (payment) {
      recovery.start();
      data.set("request", recovery.id);
    } else debtAttempt.save(true);
    try {
      const result = await withDeadline(perform(previous, data));
      if (!result.uncertain) {
        if (payment) recovery.ready();
        else debtAttempt.clear();
      }
      if (result.href) {
        recovery.clear();
        draft.clear();
        router.replace(result.href);
      }
      return result;
    } catch {
      check();
      return { error: waitingForReceipt };
    } finally {
      lock.current = false;
    }
  }, {});
  return (
    <form ref={form} action={submit} onChange={event => draft.change(event.target)}
      onReset={event => event.preventDefault()} aria-busy={pending} className="ui-surface vark-motion-enter max-w-3xl space-y-5 p-4 sm:p-6">
      <fieldset disabled={pending} className="min-w-0 space-y-4">{children}</fieldset>
      {state.error && <p role="alert" className="ui-alert ui-alert-error">{state.error}</p>}
      {payment ? <RecoveryNotice waiting={!pending && recovery.waiting} looking={recovery.looking} message={recovery.message} verify={() => void recovery.verify(outcome => {
        recovery.clear();
        draft.clear();
        router.replace(debtUrl(business, { folio: outcome.debt ?? payment.debt, resultado: "abono" }));
      })} /> : waiting && !pending && <p role="status" className="text-sm text-muted">Comprueba el adeudo en el listado antes de descartar el intento.</p>}
      <DraftNotice available={Boolean(draft.value || debtAttempt.value)} saved={draft.saved} disabled={pending || (Boolean(payment) && waiting)}
        discard={() => { draft.discard(); debtAttempt.clear(); }} />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-t border-line pt-4 sm:flex sm:flex-wrap">
        <button type="submit" disabled={pending || waiting || !canSend} className="ui-button ui-button-primary">
          {pending ? <><MotionSpinner /> Guardando…</> : label}
        </button>
        {cancel && <Link href={cancel} className="ui-button ui-button-ghost">Cancelar</Link>}
      </div>
      <span role="status" className="sr-only">{pending ? "Guardando movimiento…" : ""}</span>
    </form>
  );
}
