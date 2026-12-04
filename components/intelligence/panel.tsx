"use client";

import { type FormEvent, useEffect, useRef } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { SectionCard } from "@/components/ui/section-card";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { CriticalBlock, VarkConfirm } from "@/components/confirm/vark-confirm";
import { VarkVoice, type VoiceHandle } from "@/components/voice/vark-voice";
import { ResponseAudio } from "@/components/voice/playback";
import type { VoiceAvailability } from "@/lib/voice/actions";
import { useVarkAssistant } from "./assistant-provider";
import { Response, ReviewCard } from "./message-view";

const suggestions = [
  ["Cuentas por cobrar", "¿Cuánto me deben en total?"],
  ["Vencimientos", "¿Quién tiene adeudos vencidos?"],
  ["Actividad", "Muéstrame la actividad reciente"],
  ["Corte de hoy", "Hazme un corte de cómo vamos hoy"],
];

export function IntelligencePanel({
  business,
  businessName,
  simulation = false,
  voice,
}: {
  business: string;
  businessName: string;
  draftKey?: string;
  simulation?: boolean;
  voice?: VoiceAvailability;
}) {
  const {
    demo,
    toggleDemo,
    reviewText,
    setReviewText,
    text,
    setText,
    messages,
    working,
    busy,
    review,
    reviewing,
    openReview,
    closeReview,
    playback,
    registerVoiceHandle,
    sendTurn,
    confirmTurn,
    cancelTurn,
    correctTurn,
    resetConversation,
  } = useVarkAssistant();

  const voiceControl = useRef<VoiceHandle>(null);
  const stopCapture = () => voiceControl.current?.suspend();
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const reviewWasOpen = useRef(false);
  const reviewOpen = Boolean(review);

  useEffect(() => {
    registerVoiceHandle(voiceControl.current);
    return () => registerVoiceHandle(null);
  }, [registerVoiceHandle]);

  useEffect(() => {
    if (reviewOpen) {
      reviewWasOpen.current = true;
    } else if (reviewWasOpen.current) {
      reviewWasOpen.current = false;
      const frame = requestAnimationFrame(() => input.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [reviewOpen]);

  useEffect(() => {
    const container = log.current;
    if (!container) return;
    const latest = container.querySelector<HTMLElement>("article:last-of-type");
    if (messages.at(-1)?.confirmation) container.scrollTop = container.scrollHeight;
    else if (latest) container.scrollTop = latest.offsetTop;
  }, [messages]);

  async function request(instruction: string, consumeDraft = false) {
    await sendTurn(instruction, { consumeDraft, autoplay: voice?.autoplay !== false });
  }

  async function voiceRequest(transcript: string) {
    if (reviewText) {
      setText(transcript);
      window.setTimeout(() => input.current?.focus(), 0);
      return;
    }
    await request(transcript);
  }

  // La autorización solo sale del botón de VARK Confirm, con la huella de la versión mostrada.
  function authorize() {
    confirmTurn({ autoplay: voice?.autoplay !== false });
  }

  function cancel() {
    cancelTurn({ autoplay: voice?.autoplay !== false });
  }

  // Corregir cierra la revisión y devuelve la instrucción. El siguiente turno invalida la propuesta en el servidor.
  function correct() {
    correctTurn();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void request(text, true);
  }

  return (
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(14rem,0.36fr)]">
      <SectionCard className="ui-elevated min-w-0">
        <form onSubmit={submit} className="space-y-3 p-4 sm:p-6">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <span className="rounded-control bg-mist p-2 text-action">
                <WorkspaceGlyph name="inteligencia" />
              </span>
              {demo ? "Negocio ficticio" : "Asistente del negocio"}
            </h2>
            {voice?.demo && (
              <button
                type="button"
                className="ui-button ui-button-secondary"
                aria-pressed={demo}
                disabled={working || Boolean(review)}
                onClick={toggleDemo}
              >
                {demo ? "Salir de la demo" : "Probar demo de voz"}
              </button>
            )}
          </header>
          <div>
            <label htmlFor="ai-instruction" className="block text-sm font-semibold">
              Tu instrucción
            </label>
            <textarea
              ref={input}
              id="ai-instruction"
              value={text}
              onChange={event => setText(event.target.value)}
              rows={3}
              maxLength={500}
              readOnly={working}
              className="ui-input mt-1.5 block w-full resize-y"
              placeholder="Ej. ¿Cuánto me debe María?"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <button type="submit" className="ui-button ui-button-primary" disabled={!text.trim() || working}>
                {working ? (
                  <>
                    <MotionSpinner /> Consultando…
                  </>
                ) : (
                  "Enviar instrucción"
                )}
              </button>
              {messages.length > 0 && (
                <a href="#vark-conversation" className="ui-button ui-button-ghost">
                  Ver conversación
                </a>
              )}
            </div>
            {!voice?.enabled && (
              <p role="status" className="sr-only">
                {working ? "Consultando el negocio…" : ""}
              </p>
            )}
            <p className="text-xs text-muted">Las operaciones se autorizan en VARK Confirm.</p>
          </div>
          {voice?.enabled && (
            <div>
              <VarkVoice
                business={business}
                speaks={voice.speaks}
                busy={working}
                reviewOpen={Boolean(reviewing?.reply?.offer)}
                onFinal={voiceRequest}
                ref={voiceControl}
                playing={Boolean(playback.playing)}
                playbackError={Boolean(
                  voice.speaks &&
                    (playback.failure ||
                      messages.at(-1)?.audio?.spokenError ||
                      messages.at(-1)?.confirmationAudio?.spokenError),
                )}
                onInterrupt={() => {
                  playback.arm();
                  playback.stop();
                }}
                onStop={playback.stop}
              />
              <label className="flex min-h-11 w-fit items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={reviewText}
                  onChange={event => setReviewText(event.target.checked)}
                  className="size-4"
                />
                Revisar el texto dictado antes de enviarlo
              </label>
            </div>
          )}
        </form>
      </SectionCard>
      <SectionCard className="space-y-3 bg-subtle p-4 sm:px-5">
        <h2 className="font-semibold">Consultas rápidas</h2>
        <ul className="grid grid-cols-2 gap-2 xl:grid-cols-1">
          {(demo ? ["Hola", "¿Cuánto me debe?", "Alma Demostración", "¿Y su saldo?"].map(phrase => [phrase, phrase]) : suggestions).map(
            ([label, instruction]) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={working || Boolean(review)}
                  className="ui-button ui-button-secondary h-full w-full justify-start px-2.5 text-left sm:px-4"
                  onClick={() => void request(instruction)}
                >
                  {label}
                </button>
              </li>
            ),
          )}
        </ul>
      </SectionCard>
      <SectionCard className="min-w-0 xl:col-start-1">
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 sm:px-6">
          <h2 className="font-semibold">Conversación</h2>
          {messages.length > 0 && (
            <button
              type="button"
              className="ui-button ui-button-ghost"
              disabled={working || Boolean(review)}
              onClick={() => {
                resetConversation();
                input.current?.focus();
              }}
            >
              Limpiar conversación
            </button>
          )}
        </header>
        <div
          ref={log}
          id="vark-conversation"
          role="log"
          tabIndex={messages.length ? 0 : undefined}
          aria-label="Conversación del asistente"
          aria-live="polite"
          aria-relevant="additions text"
          className="relative max-h-[min(33rem,68dvh)] space-y-5 overflow-y-auto px-4 pt-2 pb-4 sm:px-6"
        >
          {messages.length === 0 && (
            <p className="text-sm text-muted">
              {demo ? "Puedes saludar o preguntar cuánto te debe Alma Demostración." : "Aquí verás tus consultas y las respuestas del asistente."}
            </p>
          )}
          {messages.map((message, index) => (
            <article key={message.id} className="vark-motion-enter space-y-3">
              <p className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-control bg-ink px-3 py-2.5 text-sm leading-relaxed text-paper [overflow-wrap:anywhere]">
                {message.instruction}
              </p>
              {message.reply && (
                <div className="space-y-3">
                  {!message.reply.blocked && (
                    <Response
                      reply={message.reply}
                      pending={busy}
                      choose={index === messages.length - 1 ? number => request("Opción " + (number + 1)) : undefined}
                    />
                  )}
                  {message.reply.blocked && <CriticalBlock message={message.reply.message} />}
                  <ResponseAudio
                    id={String(message.id)}
                    spoken={message.audio?.spoken}
                    error={voice?.speaks ? message.audio?.spokenError : undefined}
                    playback={playback}
                    onPlay={stopCapture}
                  />
                  {message.reply.offer && (
                    <ReviewCard
                      offer={message.reply.offer}
                      state={
                        message.closed === "cancelled"
                          ? "Cancelada"
                          : message.closed === "correcting"
                            ? "En corrección"
                            : message.confirmation && !message.confirmation.error
                              ? "Autorizada"
                              : "Sin autorizar"
                      }
                      onReview={
                        index === messages.length - 1 &&
                        !message.closed &&
                        (!message.confirmation || Boolean(message.confirmation.error))
                          ? () => openReview(message.id)
                          : undefined
                      }
                    />
                  )}
                  {message.confirmation && <Response reply={message.confirmation} pending={busy} />}
                  <ResponseAudio
                    id={message.id + ":confirm"}
                    spoken={message.confirmationAudio?.spoken}
                    error={voice?.speaks ? message.confirmationAudio?.spokenError : undefined}
                    playback={playback}
                    onPlay={stopCapture}
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      </SectionCard>
      <VarkConfirm
        offer={reviewing?.reply?.offer ?? null}
        business={businessName}
        simulation={simulation}
        pending={busy}
        audio={
          reviewing && (
            <ResponseAudio
              id={review?.result ? reviewing.id + ":confirm" : String(reviewing.id)}
              spoken={(review?.result ? reviewing.confirmationAudio : reviewing.audio)?.spoken}
              error={voice?.speaks ? (review?.result ? reviewing.confirmationAudio : reviewing.audio)?.spokenError : undefined}
              playback={playback}
              onPlay={stopCapture}
            />
          )
        }
        result={review?.result}
        onAuthorize={authorize}
        onCorrect={correct}
        onCancel={cancel}
        onClose={closeReview}
      />
    </div>
  );
}
