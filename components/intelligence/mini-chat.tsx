"use client";

import { type FormEvent, type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useRef } from "react";
import { CriticalBlock, VarkConfirm } from "@/components/confirm/vark-confirm";
import { MotionSpinner } from "@/components/motion/feedback";
import { ResponseAudio } from "@/components/voice/playback";
import { VarkVoice, type VoiceHandle } from "@/components/voice/vark-voice";
import type { AssistantSuggestion } from "@/lib/ai/context";
import { useVarkAssistant } from "./assistant-provider";
import { Response, ReviewCard } from "./message-view";

function VarkAiMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3.2 13.7 7.8 18.3 9.5 13.7 11.2 12 15.8 10.3 11.2 5.7 9.5 10.3 7.8Z" />
      <path d="M18.5 15.2v4.1M16.5 17.2h4" />
      <path d="M4.8 16.5a2 2 0 1 0 0 .1" />
    </svg>
  );
}

export function VarkMiniChat() {
  const {
    businessId,
    businessName,
    simulation,
    voice,
    sectionInfo,
    isFullView,
    open,
    setOpen,
    demo,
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
    stopCapture,
    registerLauncherElement,
    focusLauncher,
    sendTurn,
    confirmTurn,
    cancelTurn,
    correctTurn,
    resetConversation,
    expandToFullView,
  } = useVarkAssistant();

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const voiceRef = useRef<VoiceHandle>(null);
  const isVoiceListening = useCallback(() => Boolean(voiceRef.current?.isListening?.()), []);
  const wasReviewOpen = useRef(false);
  const reviewOpen = Boolean(review);

  // Register active voice handle when mini chat is mounted.
  useEffect(() => {
    if (!open || isFullView) return;
    registerVoiceHandle(voiceRef.current);
    return () => registerVoiceHandle(null);
  }, [open, isFullView, registerVoiceHandle]);

  // Focus composer when opening mini chat.
  useEffect(() => {
    if (!open || isFullView) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, isFullView]);

  // Return focus to mini chat composer after VARK Confirm closes.
  useEffect(() => {
    if (isFullView) return;
    if (reviewOpen) {
      wasReviewOpen.current = true;
    } else if (wasReviewOpen.current) {
      wasReviewOpen.current = false;
      if (open) {
        const frame = requestAnimationFrame(() => inputRef.current?.focus());
        return () => cancelAnimationFrame(frame);
      }
    }
  }, [isFullView, open, reviewOpen]);

  // Auto-scroll conversation log when messages or pending state change.
  useEffect(() => {
    const container = logRef.current;
    if (!container || !open) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, working, open]);

  // Close mini chat on Escape when VARK Confirm is not open.
  useEffect(() => {
    if (!open || isFullView || reviewOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isVoiceListening()) return;
      setOpen(false);
      focusLauncher();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isFullView, reviewOpen, isVoiceListening, setOpen, focusLauncher]);

  // Don't show floating widget on full view (/app/inteligencia) or when no active business exists.
  if (!businessId || !businessName || isFullView) return null;

  const latestMessage = messages.at(-1);
  const hasPendingOffer = Boolean(
    latestMessage?.reply?.offer &&
      !latestMessage.closed &&
      (!latestMessage.confirmation || latestMessage.confirmation.error),
  );
  const availabilityLabel = working
    ? "Procesando…"
    : demo
      ? "Demo de voz"
      : simulation
        ? "Disponible · simulación"
        : "Disponible";

  function handleSuggestion(suggestion: AssistantSuggestion) {
    if (working || reviewOpen) return;
    if (suggestion.mode === "prefill") {
      setText(suggestion.instruction);
      requestAnimationFrame(() => {
        const element = inputRef.current;
        if (!element) return;
        element.focus();
        element.setSelectionRange(suggestion.instruction.length, suggestion.instruction.length);
      });
      return;
    }
    void sendTurn(suggestion.instruction);
  }

  async function handleVoiceFinal(transcript: string) {
    if (reviewText) {
      setText(transcript);
      window.setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    await sendTurn(transcript);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendTurn(text, { consumeDraft: true });
  }

  function handleTextareaKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (text.trim() && !working) {
        void sendTurn(text, { consumeDraft: true });
      }
    }
  }

  return (
    <>
      {!open && (
        <button
          ref={registerLauncherElement}
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-controls="vark-mini-chat-panel"
          aria-label={hasPendingOffer ? "Abrir VARK AI (tienes una operación pendiente por revisar)" : "Abrir asistente VARK AI"}
          className="vark-fab print:hidden fixed right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 inline-flex min-h-13 items-center gap-2.5 rounded-full border border-on-dark/25 bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-[0_12px_28px_rgb(20_50_56_/_0.26)] hover:bg-nav focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus sm:right-6 sm:bottom-6"
        >
          <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-mint text-ink">
            <VarkAiMark className="size-4.5" />
            <span
              aria-hidden="true"
              className={
                "absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-ink " +
                (hasPendingOffer ? "bg-warning-bg" : "bg-mint")
              }
            />
          </span>
          <span className="flex flex-col items-start text-left leading-none">
            <span className="tracking-tight">VARK AI</span>
            <span className="mt-0.5 text-[0.7rem] font-medium text-on-dark">
              {hasPendingOffer ? "Revisar operación" : sectionInfo.label}
            </span>
          </span>
        </button>
      )}

      {open && (
        <section
          id="vark-mini-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="vark-mini-chat-title"
          aria-describedby="vark-mini-chat-context"
          className="vark-mini-chat print:hidden fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex max-h-[min(82dvh,39rem)] flex-col overflow-hidden rounded-panel border border-line bg-paper text-ink shadow-[0_18px_44px_rgb(20_50_56_/_0.22)] sm:inset-x-auto sm:right-[max(1rem,env(safe-area-inset-right))] sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:w-[min(25rem,calc(100vw-2rem))] md:right-6 md:bottom-6"
        >
          <header className="shrink-0 border-b border-on-dark/20 bg-ink px-3.5 py-2.5 text-paper">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-control bg-mint text-ink">
                  <VarkAiMark className="size-4.5" />
                </span>
                <div className="min-w-0">
                  <h2 id="vark-mini-chat-title" className="truncate text-sm font-semibold tracking-tight">
                    VARK AI
                  </h2>
                  <p className="flex items-center gap-1.5 truncate text-xs text-on-dark">
                    <span
                      aria-hidden="true"
                      className={"size-2 shrink-0 rounded-full " + (working ? "bg-warning-bg" : "bg-mint")}
                    />
                    <span>{availabilityLabel}</span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={expandToFullView}
                  aria-label="Abrir vista completa de VARK AI"
                  title="Expandir a vista completa"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-control text-on-dark transition-colors hover:bg-nav hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint"
                >
                  <svg aria-hidden="true" className="size-4.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12.5 3.5h4v4M16.5 3.5l-5 5M7.5 16.5h-4v-4M3.5 16.5l5-5" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    focusLauncher();
                  }}
                  aria-label="Minimizar asistente"
                  title="Minimizar"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-control text-on-dark transition-colors hover:bg-nav hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint"
                >
                  <svg aria-hidden="true" className="size-4.5" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 8 5 5 5-5" />
                  </svg>
                </button>
              </div>
            </div>
          </header>

          <div
            id="vark-mini-chat-context"
            className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-mist/70 px-3.5 py-1.5 text-xs text-muted"
          >
            <p className="min-w-0 truncate">
              <span className="font-semibold text-ink">{sectionInfo.label}</span>
              {" · "}
              <span title={businessName}>{businessName}</span>
            </p>
            {messages.length > 0 && (
              <button
                type="button"
                disabled={working || reviewOpen}
                onClick={() => {
                  resetConversation();
                  inputRef.current?.focus();
                }}
                className="ui-button-xs ui-button-xs-ghost shrink-0"
              >
                Limpiar
              </button>
            )}
          </div>

          <div
            ref={logRef}
            role="log"
            tabIndex={messages.length ? 0 : undefined}
            aria-label="Conversación del asistente"
            aria-live="polite"
            aria-relevant="additions text"
            className="min-h-44 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-3.5 py-3"
          >
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="space-y-1.5 rounded-panel border border-line bg-subtle p-3">
                  <p className="text-sm leading-relaxed text-ink">{sectionInfo.welcomeMessage}</p>
                  <p className="text-xs text-muted">{sectionInfo.contextSummary}</p>
                </div>
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted">Accesos para {sectionInfo.label}</p>
                  <ul className="grid grid-cols-1 gap-1.5 min-[20rem]:grid-cols-2">
                    {sectionInfo.suggestions.map(suggestion => (
                      <li key={suggestion.label}>
                        <button
                          type="button"
                          disabled={working || reviewOpen}
                          onClick={() => handleSuggestion(suggestion)}
                          className="ui-button ui-button-secondary min-h-11 w-full justify-start px-3 py-2 text-left text-xs font-semibold"
                        >
                          {suggestion.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <article key={message.id} className="vark-motion-enter space-y-2.5">
                  <p className="ml-auto max-w-[88%] whitespace-pre-wrap rounded-control bg-ink px-3 py-2 text-sm leading-relaxed text-paper [overflow-wrap:anywhere]">
                    {message.instruction}
                  </p>
                  {!message.reply && (
                    <p role="status" className="inline-flex items-center gap-2 rounded-control bg-subtle px-3 py-2 text-xs font-medium text-muted">
                      <MotionSpinner /> Consultando el negocio…
                    </p>
                  )}
                  {message.reply && (
                    <div className="space-y-2.5">
                      {!message.reply.blocked && (
                        <Response
                          compact
                          reply={message.reply}
                          pending={busy}
                          onNavigate={() => setOpen(false)}
                          choose={
                            index === messages.length - 1
                              ? number => void sendTurn("Opción " + (number + 1))
                              : undefined
                          }
                        />
                      )}
                      {message.reply.blocked && <CriticalBlock message={message.reply.message} />}
                      <ResponseAudio
                        id={String(message.id)}
                        spoken={message.audio?.spoken}
                        error={voice.speaks ? message.audio?.spokenError : undefined}
                        playback={playback}
                        onPlay={stopCapture}
                      />
                      {message.reply.offer && (
                        <ReviewCard
                          compact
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
                      {message.confirmation && (
                        <Response
                          compact
                          reply={message.confirmation}
                          pending={busy}
                          onNavigate={() => setOpen(false)}
                        />
                      )}
                      <ResponseAudio
                        id={message.id + ":confirm"}
                        spoken={message.confirmationAudio?.spoken}
                        error={voice.speaks ? message.confirmationAudio?.spokenError : undefined}
                        playback={playback}
                        onPlay={stopCapture}
                      />
                    </div>
                  )}
                </article>
              ))
            )}
          </div>

          <footer className="shrink-0 space-y-2.5 border-t border-line bg-paper p-3">
            {voice.enabled && (
              <div className="space-y-1.5">
                <VarkVoice
                  ref={voiceRef}
                  compact
                  business={businessId}
                  speaks={voice.speaks}
                  busy={working}
                  reviewOpen={Boolean(reviewing?.reply?.offer)}
                  playing={Boolean(playback.playing)}
                  playbackError={Boolean(
                    voice.speaks &&
                      (playback.failure ||
                        messages.at(-1)?.audio?.spokenError ||
                        messages.at(-1)?.confirmationAudio?.spokenError),
                  )}
                  onFinal={handleVoiceFinal}
                  onInterrupt={() => {
                    playback.arm();
                    playback.stop();
                  }}
                  onStop={playback.stop}
                />
                <label className="flex min-h-9 w-fit items-center gap-2 px-0.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={reviewText}
                    onChange={event => setReviewText(event.target.checked)}
                    className="size-4"
                  />
                  Revisar dictado antes de enviar
                </label>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-end gap-2 pt-0.5">
              <div className="min-w-0 flex-1">
                <label htmlFor="vark-mini-chat-input" className="sr-only">
                  Instrucción para VARK AI
                </label>
                <textarea
                  ref={inputRef}
                  id="vark-mini-chat-input"
                  value={text}
                  onChange={event => setText(event.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  rows={1}
                  maxLength={500}
                  readOnly={working}
                  placeholder="Ej. ¿Cuánto me debe María?"
                  className="ui-input max-h-28 min-h-12 resize-none py-2.5 text-base"
                />
              </div>
              <button
                type="submit"
                disabled={!text.trim() || working}
                aria-label={working ? "Consultando…" : "Enviar instrucción"}
                className="ui-button ui-button-primary min-h-12 shrink-0 px-3.5 py-2.5"
              >
                {working ? (
                  <MotionSpinner />
                ) : (
                  <svg
                    aria-hidden="true"
                    className="size-5"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M10 15.5V4.5m0 0-4.5 4.5M10 4.5l4.5 4.5" />
                  </svg>
                )}
                <span className="hidden min-[22rem]:inline">Enviar</span>
              </button>
            </form>
            <p className="text-[0.72rem] leading-tight text-muted">
              Las operaciones sensibles se autorizan en VARK Confirm.
            </p>
          </footer>
        </section>
      )}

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
              error={voice.speaks ? (review?.result ? reviewing.confirmationAudio : reviewing.audio)?.spokenError : undefined}
              playback={playback}
              onPlay={stopCapture}
            />
          )
        }
        result={review?.result}
        onAuthorize={() => confirmTurn()}
        onCorrect={correctTurn}
        onCancel={() => cancelTurn()}
        onClose={closeReview}
      />
    </>
  );
}
