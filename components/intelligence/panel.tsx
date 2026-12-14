"use client";

import { type FormEvent, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { MotionSpinner } from "@/components/motion/feedback";
import { SectionCard } from "@/components/ui/section-card";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { CriticalBlock } from "@/components/confirm/vark-confirm";
import { VarkVoice, type VoiceHandle } from "@/components/voice/vark-voice";
import { ResponseAudio } from "@/components/voice/playback";
import type { VoiceAvailability } from "@/lib/voice/actions";
import { appendDictation } from "@/lib/voice/session";
import { useVarkAssistant } from "./assistant-provider";
import { DraftNotice } from "@/components/resilience/draft";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { Response, ReviewCard } from "./message-view";

const VarkConfirm = dynamic(() => import("@/components/confirm/vark-confirm").then(mod => mod.VarkConfirm), {
  ssr: false,
});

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
  voice: voiceProp,
}: {
  business: string;
  businessName: string;
  draftKey?: string;
  simulation?: boolean;
  voice?: VoiceAvailability;
}) {
  const {
    voice: providerVoice,
    demo,
    toggleDemo,
    text,
    setText,
    connectionError,
    draftSaved,
    messages,
    working,
    turnPhase,
    turnPhaseLabel,
    busy,
    review,
    reviewing,
    openReview,
    closeReview,
    playback,
    registerVoiceHandle,
    sendTurn,
    cancelPendingTurn,
    confirmTurn,
    cancelTurn,
    correctTurn,
    resetConversation,
  } = useVarkAssistant();
  const voice = voiceProp ?? providerVoice;
  const { canSend } = useWorkspaceConnection();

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

  // Revisión: el dictado queda editable en el compositor.
  function receiveDictation(transcript: string) {
    setText(appendDictation(text, transcript));
    input.current?.focus();
  }

  // Envío automático de la transcripción final. El texto escrito en el compositor se conserva.
  function submitDictation(transcript: string) {
    // Único camino de envío del dictado. El fin real del audio vuelve a VARK Voice para decidir la siguiente escucha.
    void sendTurn(transcript, { source: "voice", autoplay: voice?.autoplay !== false,
      onAudioFinished: naturalEnd => voiceControl.current?.audioFinished?.(naturalEnd) });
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
    <div className="vark-thread-layout">
      <SectionCard className="vark-thread">
        <header className="vark-thread-header">
          <h2 className="flex min-w-0 items-center gap-2.5 font-semibold">
            <span className="vark-assistant-icon"><WorkspaceGlyph name="inteligencia" /></span>
            {demo ? "Negocio ficticio" : "Conversación"}
          </h2>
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
              Limpiar historial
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
          className="vark-thread-log"
        >
          {messages.length === 0 && (
            <div className="vark-thread-empty">
              <h3 className="font-semibold tracking-tight">¿Qué necesitas resolver?</h3>
              <p className="mt-1 max-w-[38ch] text-sm leading-relaxed text-muted">
                {demo ? "Prueba una consulta sobre Alma Demostración." : "Pregunta por un saldo, revisa vencimientos o prepara un movimiento."}
              </p>
            </div>
          )}
          {messages.map((message, index) => (
            <article key={message.id} className="vark-thread-turn vark-motion-enter">
              <p className="vark-thread-user">
                {message.instruction}
              </p>
              {message.source === "voice" && (
                <p className="flex flex-wrap items-center justify-end gap-x-2 text-xs text-muted">
                  <span>Dictado</span>
                  {index === messages.length - 1 && !working && !review && (
                    <button type="button" className="ui-button ui-button-ghost min-h-8 px-2 py-1 text-xs"
                      onClick={() => { setText(message.instruction); input.current?.focus(); }}>Corregir texto</button>
                  )}
                </p>
              )}
              {!message.reply && (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="vark-thread-pending" role="status">
                    <MotionSpinner /> {turnPhaseLabel || "Consultando información…"}
                  </p>
                  {working && (
                    <button type="button" onClick={cancelPendingTurn} className="ui-button ui-button-ghost min-h-8 px-2 py-1 text-xs">
                      Cancelar
                    </button>
                  )}
                </div>
              )}
              {message.reply && (
                <div className="vark-thread-reply">
                  <p className="vark-thread-author">VARK AI</p>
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
        <form onSubmit={submit} className="vark-thread-composer">
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor="ai-instruction" className="sr-only">
                Tu instrucción
              </label>
              <textarea
                ref={input}
                id="ai-instruction"
                value={text}
                onChange={event => setText(event.target.value)}
                rows={2}
                maxLength={500}
                readOnly={working}
                className="ui-input vark-thread-input"
                placeholder="Escribe tu consulta o instrucción…"
              />
            </div>
            <button type="submit" className="ui-button ui-button-primary shrink-0" disabled={!text.trim() || working || !canSend}>
              {working ? <span className="inline-flex items-center gap-2"><MotionSpinner /> <span className="sr-only">Consultando…</span></span>
                : <>Enviar <WorkspaceGlyph name="flecha" /></>}
            </button>
          </div>
          {voice?.enabled && voice?.listen !== false && (
            <div>
              <VarkVoice
                key={business}
                compact
                business={business}
                speaks={voice.speaks}
                cartesia={voice.cartesia}
                busy={working}
                reviewOpen={Boolean(reviewing?.reply?.offer)}
                onSubmit={submitDictation}
                onFinal={receiveDictation}
                audioPending={Boolean(playback.loading)}
                ref={voiceControl}
                playing={Boolean(playback.playing || playback.paused)}
                isPlaybackActive={playback.isActive}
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
            </div>
          )}
          {turnPhase !== "idle" && !working && turnPhaseLabel && (
            <p role="status" aria-live="polite" className="sr-only">{turnPhaseLabel}</p>
          )}
          {connectionError && <p role="status" className="text-xs text-muted">{connectionError}</p>}
          <DraftNotice available={Boolean(text.trim()) && !demo} saved={draftSaved} discard={() => setText("")} disabled={working} />
        </form>
      </SectionCard>
      <aside className="vark-thread-suggestions" aria-labelledby="assistant-suggestions">
        <h2 id="assistant-suggestions" className="font-semibold">Consultas rápidas</h2>
        <ul className="vark-suggestion-list">
          {(demo ? ["Hola", "¿Cuánto me debe?", "Alma Demostración", "¿Y su saldo?"].map(phrase => [phrase, phrase]) : suggestions).map(
            ([label, instruction]) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={working || Boolean(review)}
                  className="vark-suggestion"
                  onClick={() => void request(instruction)}
                >
                  {label}<WorkspaceGlyph name="flecha" />
                </button>
              </li>
            ),
          )}
        </ul>
        <p className="text-xs leading-relaxed text-muted">Tú decides qué se guarda en VARK Confirm.</p>
        {voice?.demo && (
          <button type="button" className="ui-button ui-button-secondary" aria-pressed={demo}
            disabled={working || Boolean(review)} onClick={toggleDemo}>
            {demo ? "Salir de la demo" : "Probar demo de voz"}
          </button>
        )}
      </aside>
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
      )}
    </div>
  );
}
