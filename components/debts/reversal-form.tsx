"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { prepareConfirmationCue } from "@/components/confirm/confirmation-cue";
import { VarkConfirm } from "@/components/confirm/vark-confirm";
import { SectionCard } from "@/components/ui/section-card";
import { cancelOffer, confirmOffer, requestReversalReview } from "@/lib/ai/actions";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { mxn } from "@/lib/domain/debts/rules";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";

export function ReversalForm({ business, name, debt, payment, amount, available, cancel }: {
  business: string; name: string; debt: string; payment: string; amount: string; available: boolean; cancel: string;
}) {
  const router = useRouter();
  const { canSend, check } = useWorkspaceConnection();
  const button = useRef<HTMLButtonElement>(null);
  const locked = useRef(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ scope: string; offer: Proposal }>();
  const [result, setResult] = useState<Reply>();

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    if (!canSendNow(canSend)) { setError(needsConnection); return; }
    prepareConfirmationCue();
    const form = new FormData(event.currentTarget);
    locked.current = true;
    setError("");
    start(async () => {
      try {
        const { reply, scope } = await withDeadline(requestReversalReview(business, debt, payment, form));
        if (reply.offer && scope) {
          setResult(undefined);
          setReview({ scope, offer: reply.offer });
        } else setError(reply.message);
      } catch {
        setError("No pudimos preparar la reversión. Intenta de nuevo.");
      } finally {
        locked.current = false;
      }
    });
  }

  function close() {
    setReview(undefined);
    if (result?.link) router.replace(result.link.href);
    else requestAnimationFrame(() => button.current?.focus());
    setResult(undefined);
  }

  function finish(authorize: boolean) {
    if (!review || locked.current || !canSendNow(canSend)) return;
    locked.current = true;
    start(async () => {
      try {
        if (authorize) setResult(await withDeadline(confirmOffer(business, review.scope, review.offer.id, review.offer.digest)));
        else {
          const reply = await cancelOffer(business, review.scope, review.offer.id);
          if (reply.error) setError(reply.message);
          close();
        }
      } catch {
        check();
        setResult({ error: true, message: waitingForReceipt });
      } finally {
        locked.current = false;
      }
    });
  }

  return <SectionCard id="revertir-abono" className="max-w-3xl space-y-4 p-4 sm:p-6">
    <h2 className="text-lg font-semibold">Revertir abono manual de {mxn(amount)}</h2>
    {available ? <form onSubmit={prepare} method="post" aria-busy={pending} className="space-y-3">
      <label className="block text-sm font-semibold">Motivo de la reversión
        <textarea name="reason" className="ui-input mt-1 w-full" required maxLength={500} rows={3} />
      </label>
      {error && <p role="alert" className="ui-alert ui-alert-error">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button ref={button} type="submit" className="ui-button ui-button-primary" disabled={pending || !canSend}>
          {pending ? "Preparando…" : "Revisar reversión"}
        </button>
        <Link href={cancel} className="ui-button ui-button-ghost">Cancelar</Link>
      </div>
    </form> : <Link href={cancel} className="ui-button ui-button-ghost">Volver al historial de abonos</Link>}
    <VarkConfirm offer={review?.offer ?? null} business={name} pending={pending} result={result}
      onAuthorize={() => finish(true)} onCorrect={() => finish(false)} onCancel={() => finish(false)} onClose={close} />
  </SectionCard>;
}
