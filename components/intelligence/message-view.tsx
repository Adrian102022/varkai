"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/ui/status-badge";
import { operationLabel } from "@/lib/ai/confirm";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { mxn } from "@/lib/domain/debts/rules";
import type { VoiceReply } from "@/lib/voice/actions";

export type AssistantMessage = {
  id: number;
  instruction: string;
  /** Dictado enviado de forma automática. Permite recuperar el texto para corregirlo. */
  source?: "voice";
  reply?: Reply;
  confirmation?: Reply;
  closed?: "cancelled" | "correcting";
  audio?: VoiceReply;
  confirmationAudio?: VoiceReply;
};

export function Readouts({ values, compact = false }: { values: { label: string; value: string }[]; compact?: boolean }) {
  return (
    <dl className={"vark-thread-readouts grid " + (compact ? "grid-cols-1 min-[19rem]:grid-cols-2" : "min-[22rem]:grid-cols-2")}>
      {values.map(({ label, value }) => (
        <div key={label} className="min-w-0 px-3 py-2.5">
          <dt className="text-xs font-medium text-muted">{label}</dt>
          <dd className={"mt-1 font-semibold tabular-nums [overflow-wrap:anywhere] " + (compact ? "text-sm" : "")}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReviewCard({
  offer,
  onReview,
  state,
  compact = false,
}: {
  offer: Proposal;
  onReview?: () => void;
  state?: string;
  compact?: boolean;
}) {
  return (
    <section
      aria-label={operationLabel(offer)}
      className={"vark-thread-proposal flex flex-wrap items-center justify-between gap-3 " + (compact ? "p-3" : "p-4")}
      data-pending={Boolean(onReview)}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold text-muted">{onReview ? "Pendiente de autorización" : "Propuesta"} · {operationLabel(offer)}</p>
        <p className="mt-0.5 break-words text-sm">
          {offer.customer ? offer.customer + " · " : ""}
          {offer.concept}
        </p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        {offer.amount && (
          <p className={"font-semibold tabular-nums text-action [overflow-wrap:anywhere] " + (compact ? "text-base" : "text-lg")}>
            {mxn(offer.amount)}
          </p>
        )}
        {onReview ? (
          <button
            type="button"
            onClick={onReview}
            className={"ui-button ui-button-primary " + (compact ? "min-h-11 px-3 py-2 text-xs" : "")}
          >
            Revisar y autorizar
          </button>
        ) : (
          state && <StatusBadge tone={state === "Autorizada" ? "success" : state === "Sin autorizar" ? "warning" : "neutral"}>{state}</StatusBadge>
        )}
      </div>
    </section>
  );
}

export function Response({
  reply,
  choose,
  pending,
  compact = false,
  onNavigate,
}: {
  reply: Reply;
  choose?: (n: number) => void;
  pending: boolean;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <div className={compact ? "space-y-2.5" : "space-y-3"}>
      <p role={reply.error ? "alert" : undefined} className={reply.error ? "ui-alert ui-alert-error" : "text-sm leading-relaxed text-ink"}>{reply.message}</p>
      {reply.metrics?.length ? <Readouts values={reply.metrics} compact={compact} /> : null}
      {reply.rows?.length ? (
        <ul className={"divide-y divide-line rounded-control border border-line " + (compact ? "px-2.5" : "px-3")}>
          {reply.rows.map((row, index) => (
            <li className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2" key={index}>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                {row.href ? (
                  <Link
                    onClick={onNavigate}
                    className="inline-flex min-h-10 items-center text-sm font-semibold text-action underline underline-offset-4"
                    href={row.href}
                  >
                    {row.label}
                  </Link>
                ) : (
                  <p className="text-sm font-semibold">{row.label}</p>
                )}
                {row.detail && <p className="text-xs text-muted">{row.detail}</p>}
              </div>
              {reply.choose && choose && (
                <button
                  type="button"
                  disabled={pending}
                  className={"ui-button ui-button-secondary " + (compact ? "min-h-10 px-2.5 py-1.5 text-xs" : "")}
                  aria-label={"Elegir opción " + (index + 1) + " · " + row.label}
                  onClick={() => choose(index)}
                >
                  Elegir {index + 1}
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {reply.link && (
        <Link
          href={reply.link.href}
          onClick={onNavigate}
          className={"ui-button ui-button-secondary " + (compact ? "min-h-11 px-3 py-2 text-xs" : "")}
        >
          {reply.link.label}
        </Link>
      )}
    </div>
  );
}
