"use client";

import { type FormEvent, type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { CriticalBlock } from "@/components/confirm/vark-confirm";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { MotionSpinner } from "@/components/motion/feedback";
import { ResponseAudio } from "@/components/voice/playback";
import { useVarkVoice, type VoiceHandle } from "@/components/voice/vark-voice";
import type { AssistantSuggestion } from "@/lib/ai/context";
import { preloadPcmWorklet } from "@/lib/voice/audio-engine";
import { appendDictation } from "@/lib/voice/session";
import { useVarkAssistant, type VarkAssistantValue } from "./assistant-provider";
import { DraftNotice } from "@/components/resilience/draft";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { Response, ReviewCard, type AssistantMessage } from "./message-view";
import { AssistantLauncher } from "./assistant-launcher";

const VarkConfirm = dynamic(() => import("@/components/confirm/vark-confirm").then(mod => mod.VarkConfirm), {
  ssr: false,
});

export function VarkMiniChat() {
  const assistant = useVarkAssistant();
  const { businessId, businessName, isFullView } = assistant;
  if (!businessId || !businessName || isFullView) return null;
  return <MiniChat key={businessId} businessId={businessId} businessName={businessName} assistant={assistant} />;
}

function MiniChat({ businessId, businessName, assistant }: { businessId: string; businessName: string; assistant: VarkAssistantValue }) {
  const {
    simulation,
    voice,
    section,
    sectionInfo,
    open,
    setOpen,
    demo,
    text,
    setText,
    connectionError,
    draftSaved,
    messages,
    working,
    turnPhaseLabel,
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
    cancelPendingTurn,
    confirmTurn,
    cancelTurn,
    correctTurn,
    resetConversation,
    expandToFullView,
  } = assistant;
  const { canSend } = useWorkspaceConnection();

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const voiceRef = useRef<VoiceHandle>(null);
  const micRef = useRef<HTMLButtonElement>(null);
  const directInput = useRef<HTMLTextAreaElement>(null);
  const directHeading = useRef<HTMLHeadingElement>(null);
  const [voicePanel, setVoicePanel] = useState<"draft" | "result" | null>(null);
  const [previousTurn, setPreviousTurn] = useState<number>();
  const isVoiceListening = useCallback(() => Boolean(voiceRef.current?.isListening?.()), []);
  const wasReviewOpen = useRef(false);
  const reviewOpen = Boolean(review);
  const voiceEnabled = voice.enabled && voice.listen !== false;

  const bindVoice = useCallback((handle: VoiceHandle | null) => {
    voiceRef.current = handle;
    registerVoiceHandle(handle);
  }, [registerVoiceHandle]);

  useEffect(() => { stopCapture(); }, [section, stopCapture]);

  useEffect(() => {
    if (!open) return;
    if (voiceEnabled) void preloadPcmWorklet();
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, voiceEnabled]);

  const closeVoicePanel = useCallback(() => {
    setVoicePanel(null);
    requestAnimationFrame(() => micRef.current?.focus());
  }, []);

  useEffect(() => {
    if (reviewOpen) {
      wasReviewOpen.current = true;
    } else if (wasReviewOpen.current) {
      wasReviewOpen.current = false;
      if (open) {
        const frame = requestAnimationFrame(() => inputRef.current?.focus());
        return () => cancelAnimationFrame(frame);
      }
      const frame = requestAnimationFrame(() => (directHeading.current ?? micRef.current)?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [open, reviewOpen]);

  useEffect(() => {
    if (open || !voicePanel || reviewOpen) return;
    const frame = requestAnimationFrame(() => {
      (voicePanel === "draft" ? directInput.current : directHeading.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, reviewOpen, voicePanel]);

  // Auto-scroll conversation log when messages or pending state change.
  useEffect(() => {
    const container = logRef.current;
    if (!container || !open) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, working, open]);

  // Close mini chat on Escape when VARK Confirm is not open.
  useEffect(() => {
    if ((!open && !voicePanel) || reviewOpen) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isVoiceListening()) return;
      if (open) {
        setOpen(false);
        focusLauncher();
      } else closeVoicePanel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, voicePanel, reviewOpen, isVoiceListening, setOpen, focusLauncher, closeVoicePanel]);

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
        ? "Simulación local"
        : "Asistente del negocio";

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

  // Revisión (preferencia o transcripción dudosa): el texto queda editable y el usuario decide cuándo enviarlo.
  function receiveDictation(transcript: string) {
    setText(appendDictation(text, transcript));
    if (open) inputRef.current?.focus();
    else setVoicePanel("draft");
  }

  // Envío automático: la transcripción final llega una sola vez a VARK Intelligence. El borrador escrito no se toca.
  function submitDictation(transcript: string) {
    if (!open) {
      setPreviousTurn(latestMessage?.id);
      setVoicePanel("result");
    }
    // Único camino de envío del dictado. El fin real del audio vuelve a VARK Voice para decidir la siguiente escucha.
    void sendTurn(transcript, { source: "voice", onAudioFinished: naturalEnd => voiceRef.current?.audioFinished?.(naturalEnd) });
  }

  function correctDictation(instruction: string) {
    setText(instruction);
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
    else setVoicePanel("draft");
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

  function renderReply(message: AssistantMessage, latest: boolean, onNavigate: () => void, fromVoice = false) {
    const reply = message.reply;
    if (!reply) return null;
    return (
      <div className="vark-thread-reply">
        <p className="vark-thread-author">VARK AI</p>
        {reply.blocked ? <CriticalBlock message={reply.message} /> : (
          <Response compact reply={reply} pending={busy} onNavigate={onNavigate}
            choose={latest ? number => {
              if (fromVoice) setPreviousTurn(message.id);
              void sendTurn("Opción " + number);
            } : undefined} />
        )}
        <ResponseAudio id={String(message.id)} spoken={message.audio?.spoken}
          error={voice.speaks ? message.audio?.spokenError : undefined} playback={playback} onPlay={stopCapture} />
        {reply.offer && (
          <ReviewCard compact offer={reply.offer}
            state={message.closed === "cancelled" ? "Cancelada" : message.closed === "correcting" ? "En corrección"
              : message.confirmation && !message.confirmation.error ? "Autorizada" : "Sin autorizar"}
            onReview={latest && !message.closed && (!message.confirmation || message.confirmation.error)
              ? () => openReview(message.id) : undefined} />
        )}
        {message.confirmation && <Response compact reply={message.confirmation} pending={busy} onNavigate={onNavigate} />}
        <ResponseAudio id={message.id + ":confirm"} spoken={message.confirmationAudio?.spoken}
          error={voice.speaks ? message.confirmationAudio?.spokenError : undefined} playback={playback} onPlay={stopCapture} />
      </div>
    );
  }

  const { capture, composer } = useVarkVoice({
    ref: voiceEnabled ? bindVoice : undefined,
    compact: true, enabled: voiceEnabled, business: businessId, speaks: voice.speaks, cartesia: voice.cartesia,
    busy: working, reviewOpen, playing: Boolean(playback.playing || playback.paused), audioPending: Boolean(playback.loading),
    isPlaybackActive: playback.isActive,
    playbackError: Boolean(voice.speaks && (playback.failure || latestMessage?.audio?.spokenError || latestMessage?.confirmationAudio?.spokenError)),
    onSubmit: submitDictation, onFinal: receiveDictation, onInterrupt: () => { playback.arm(); playback.stop(); }, onStop: playback.stop,
  });

  const directMessage = voicePanel === "result" && latestMessage?.id !== previousTurn ? latestMessage : undefined;
  const editDictation = voicePanel === "draft" || Boolean(connectionError && !working && !directMessage);
  const directPanel = voicePanel && (
      <section id="vark-direct-voice-panel" aria-labelledby="vark-direct-voice-title"
        className="vark-assistant-float-panel vark-direct-voice rounded-panel border border-line bg-paper text-ink shadow-float">
        <header className="flex items-center justify-between gap-3 border-b border-line py-1 ps-4 pe-2">
          <h2 id="vark-direct-voice-title" ref={directHeading} tabIndex={-1} className="text-sm font-semibold">
            {editDictation ? "Revisa el dictado" : "Respuesta de VARK AI"}
          </h2>
          <button type="button" onClick={closeVoicePanel} className="ui-button ui-button-ghost min-h-11 px-2.5 text-xs">Cerrar</button>
        </header>
        <div className="vark-direct-voice-content space-y-3 p-3.5">
          {editDictation ? (
            <form className="space-y-3" onSubmit={event => {
              event.preventDefault();
              if (!text.trim() || !canSend || working || reviewOpen) return;
              setPreviousTurn(latestMessage?.id);
              setVoicePanel("result");
              void sendTurn(text, { consumeDraft: true });
            }}>
              <textarea ref={directInput} name="dictado" autoComplete="off" aria-label="Instrucción dictada" value={text} onChange={event => setText(event.target.value)}
                maxLength={500} rows={3} className="ui-input w-full text-base" />
              {!canSend && <p role="status" className="text-xs text-muted">El dictado queda en el borrador. Podrás enviarlo al recuperar la conexión.</p>}
              <button type="submit" disabled={!text.trim() || !canSend || working || reviewOpen}
                className="ui-button ui-button-primary min-h-11 w-full">Enviar instrucción</button>
            </form>
          ) : directMessage?.reply ? (
            <>
              {renderReply(directMessage, true, () => setVoicePanel(null), true)}
              {directMessage.reply.error && text.trim() && (
                <button type="button" className="ui-button ui-button-secondary min-h-11 text-sm" onClick={() => setVoicePanel("draft")}>Editar dictado</button>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="inline-flex items-center gap-2 text-sm text-muted"><MotionSpinner /> Procesando instrucción…</p>
              <button type="button" onClick={cancelPendingTurn} className="ui-button ui-button-ghost min-h-11 text-xs">Cancelar consulta</button>
            </div>
          )}
          {connectionError && <p role="status" className="text-xs text-muted">{connectionError}</p>}
        </div>
      </section>
  );

  return (
    <>
      {!open && (
        <AssistantLauncher voice={voiceEnabled ? capture : undefined} pendingOffer={hasPendingOffer} bindChat={registerLauncherElement}
          bindMic={element => { micRef.current = element; }} panel={directPanel}
          onChat={() => { setVoicePanel(null); setOpen(true); }}
          onVoice={() => {
            if (!voiceEnabled || capture.phase === "interpreting" || capture.phase === "awaiting") return;
            if (capture.phase === "idle" || capture.phase === "error") setVoicePanel(null);
            capture.toggle();
          }} />
      )}

      {open && (
        <section
          id="vark-mini-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="vark-mini-chat-title"
          aria-describedby="vark-mini-chat-context"
          className="vark-mini-chat print:hidden fixed inset-x-3 z-40 flex flex-col overflow-hidden rounded-panel border border-line bg-paper text-ink shadow-float sm:inset-x-auto sm:right-[max(1rem,env(safe-area-inset-right))] sm:w-[min(25rem,calc(100vw-2rem))] md:right-6"
        >
          <header className="shrink-0 border-b border-line bg-paper px-3.5 py-2 text-ink">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-control bg-mint text-mint-ink">
                  <WorkspaceGlyph name="inteligencia" />
                </span>
                <div className="min-w-0">
                  <h2 id="vark-mini-chat-title" className="truncate text-sm font-semibold tracking-tight">
                    VARK AI
                  </h2>
                  <p className="flex items-center gap-1.5 truncate text-xs text-muted">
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
                  className="ui-button ui-button-ghost size-11 p-0"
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
                  className="ui-button ui-button-ghost size-11 p-0"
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
                className="ui-button ui-button-ghost min-h-11 shrink-0 px-2 text-xs"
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
            className="vark-thread-log vark-thread-log-compact"
          >
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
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
                          className="vark-suggestion"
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
                <article key={message.id} className="vark-thread-turn vark-motion-enter">
                  <p className="vark-thread-user">
                    {message.instruction}
                  </p>
                  {message.source === "voice" && (
                    <p className="flex flex-wrap items-center justify-end gap-x-2 text-[0.72rem] text-muted">
                      <span>Dictado</span>
                      {index === messages.length - 1 && !working && !reviewOpen && (
                        <button type="button" onClick={() => correctDictation(message.instruction)}
                          className="ui-button ui-button-ghost min-h-8 px-2 py-1 text-xs">Corregir texto</button>
                      )}
                    </p>
                  )}
                  {!message.reply && (
                    <div className="flex flex-wrap items-center gap-2">
                      <p role="status" className="inline-flex items-center gap-2 rounded-control bg-subtle px-3 py-2 text-xs font-medium text-muted">
                        <MotionSpinner /> {turnPhaseLabel || "Consultando información…"}
                      </p>
                      {working && (
                        <button type="button" onClick={cancelPendingTurn} className="ui-button ui-button-ghost min-h-8 px-2 py-1 text-xs">
                          Cancelar
                        </button>
                      )}
                    </div>
                  )}
                  {renderReply(message, index === messages.length - 1, () => setOpen(false))}
                </article>
              ))
            )}
          </div>

          <footer className="shrink-0 space-y-2.5 border-t border-line bg-paper p-3">
            {voiceEnabled && composer}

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
                  className="ui-input vark-thread-input max-h-28 min-h-12 resize-none py-2.5 text-base"
                />
              </div>
              <button
                type="submit"
                disabled={!text.trim() || working || !canSend}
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
          {connectionError && <p role="status" className="text-xs text-muted">{connectionError}</p>}
          <DraftNotice available={Boolean(text.trim()) && !demo} saved={draftSaved} discard={() => setText("")} disabled={working} />
            <p className="text-[0.72rem] leading-tight text-muted">
              Las operaciones sensibles se autorizan en VARK Confirm.
            </p>
          </footer>
        </section>
      )}

      {Boolean(reviewing?.reply?.offer) && (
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
          onCorrect={() => {
            correctTurn();
            if (!open && voicePanel === "result") setVoicePanel("draft");
          }}
          onCancel={() => cancelTurn()}
          onClose={closeReview}
        />
      )}
    </>
  );
}
