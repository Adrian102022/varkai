"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { MotionSpinner } from "@/components/motion/feedback";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { CriticalBlock, VarkConfirm } from "@/components/confirm/vark-confirm";
import { prepareConfirmationCue } from "@/components/confirm/confirmation-cue";
import { VarkVoice, type VoiceHandle } from "@/components/voice/vark-voice";
import { ResponseAudio, useVoicePlayback } from "@/components/voice/playback";
import { cancelOffer, confirmOffer, interpretTurn, openConversation } from "@/lib/ai/actions";
import { authorizeWithSpeech, cancelWithSpeech, interpretVoiceDemo, interpretVoiceTurn, type VoiceAvailability, type VoiceReply } from "@/lib/voice/actions";
import { operationLabel } from "@/lib/ai/confirm";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { mxn } from "@/lib/domain/debts/rules";

type Message = { id: number; instruction: string; reply?: Reply; confirmation?: Reply; closed?: "cancelled" | "correcting"; audio?: VoiceReply; confirmationAudio?: VoiceReply };
const suggestions = [
  ["Cuentas por cobrar", "¿Cuánto me deben en total?"],
  ["Vencimientos", "¿Quién tiene adeudos vencidos?"],
  ["Actividad", "Muéstrame la actividad reciente"],
  ["Corte de hoy", "Hazme un corte de cómo vamos hoy"],
];
const noDraft = () => "";
const subscribeDraft = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};

function Readouts({ values }: { values: { label: string; value: string }[] }) {
  return (
    <dl className="grid gap-2 min-[22rem]:grid-cols-2">
      {values.map(({ label, value }) => (
        <div key={label} className="min-w-0 rounded-control bg-mist p-3">
          <dt className="text-xs font-medium text-muted">{label}</dt>
          <dd className="mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ReviewCard({ offer, onReview, state }: { offer: Proposal; onReview?: () => void; state?: string }) {
  return (
    <section aria-label={operationLabel(offer)} className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-paper p-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">{operationLabel(offer)}</p>
        <p className="mt-0.5 break-words text-sm">{offer.customer ? offer.customer + " · " : ""}{offer.concept}</p>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        {offer.amount && <p className="text-lg font-semibold tabular-nums text-action [overflow-wrap:anywhere]">{mxn(offer.amount)}</p>}
        {onReview ? <button type="button" onClick={onReview} className="ui-button ui-button-primary">Revisar y autorizar</button>
          : state && <StatusBadge>{state}</StatusBadge>}
      </div>
    </section>
  );
}

function Response({ reply, choose, pending }: { reply: Reply; choose?: (n: number) => void; pending: boolean }) {
  return (
    <div className="space-y-3">
      <p className={reply.error ? "ui-alert ui-alert-error" : "text-sm leading-relaxed text-ink"}>{reply.message}</p>
      {reply.metrics?.length ? <Readouts values={reply.metrics} /> : null}
      {reply.rows?.length ? (
        <ul className="divide-y divide-line rounded-control border border-line px-3">
          {reply.rows.map((row, index) => (
            <li className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-2" key={index}>
              <div className="min-w-0 [overflow-wrap:anywhere]">
                {row.href ? <Link className="inline-flex min-h-10 items-center text-sm font-semibold text-action underline underline-offset-4" href={row.href}>{row.label}</Link>
                  : <p className="text-sm font-semibold">{row.label}</p>}
                {row.detail && <p className="text-xs text-muted">{row.detail}</p>}
              </div>
              {reply.choose && choose && <button type="button" disabled={pending} className="ui-button ui-button-secondary"
                aria-label={"Elegir opción " + (index + 1) + " · " + row.label} onClick={() => choose(index)}>Elegir {index + 1}</button>}
            </li>
          ))}
        </ul>
      ) : null}
      {reply.link && <Link href={reply.link.href} className="ui-button ui-button-secondary">{reply.link.label}</Link>}
    </div>
  );
}

export function IntelligencePanel({ business, businessName, draftKey, simulation = false, voice }: {
  business: string; businessName: string; draftKey: string; simulation?: boolean; voice?: VoiceAvailability;
}) {
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const demoStage = useRef("initial");
  const playback = useVoicePlayback();
  const [reviewText, setReviewText] = useState(false);
  const voiceControl = useRef<VoiceHandle>(null);
  const stopCapture = () => voiceControl.current?.suspend();
  const [review, setReview] = useState<{ id: number; result?: Reply }>();
  const [conversations, setConversations] = useState({
    business: { text: undefined as string | undefined, messages: [] as Message[] },
    demo: { text: "", messages: [] as Message[] },
  });
  const storedDraft = useSyncExternalStore(subscribeDraft, useCallback(() => {
    try { return sessionStorage.getItem(draftKey)?.slice(0, 500) ?? ""; }
    catch { return ""; }
  }, [draftKey]), noDraft);
  const mode = demo ? "demo" : "business";
  const { messages } = conversations[mode];
  const text = conversations[mode].text ?? storedDraft;
  function setText(value: string) {
    if (!demo) {
      try {
        if (value) sessionStorage.setItem(draftKey, value);
        else sessionStorage.removeItem(draftKey);
      } catch { /* The active draft still lives in memory. */ }
    }
    setConversations(previous => ({ ...previous, [mode]: { ...previous[mode], text: value } }));
  }
  const setMessages = (update: (previous: Message[]) => Message[]) => setConversations(previous => ({
    ...previous, [mode]: { ...previous[mode], messages: update(previous[mode].messages) },
  }));
  const [scope, setScope] = useState<string>();
  const [busy, start] = useTransition();
  const locking = useRef(false);
  const serial = useRef(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const reviewWasOpen = useRef(false);
  const reviewOpen = Boolean(review);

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
    if (!instruction.trim() || locking.current) return;
    if (!demo) prepareConfirmationCue();
    if (voice?.speaks) playback.arm();
    playback.stop();
    stopCapture();
    const id = ++serial.current;
    setMessages(previous => [...previous.slice(-7), { id, instruction }]);
    locking.current = true;
    setVoiceBusy(true);
    try {
      let result: VoiceReply;
      if (demo) {
        const demoResult = await interpretVoiceDemo(business, instruction, demoStage.current);
        demoStage.current = demoResult.stage;
        result = demoResult;
      } else {
        const session = scope ? { scope } : await openConversation(business);
        if (!session.scope) {
          update(id, { reply: { error: true, message: session.error ?? "No se pudo abrir la conversación." } });
          return;
        }
        setScope(session.scope);
        result = voice?.enabled
          ? await interpretVoiceTurn(business, session.scope, instruction)
          : { reply: await interpretTurn(business, session.scope, instruction), speech: "" };
      }
      if (result.reply.reopen) setScope(undefined);
      if (consumeDraft && !result.reply.error) setText("");
      update(id, { reply: result.reply, audio: result });
      if (result.reply.offer) setReview({ id });
      if (result.spoken && voice?.autoplay !== false) void playback.play(String(id), result.spoken);
    } catch {
      update(id, { reply: { error: true, message: "Se interrumpió la consulta. Vuelve a intentar." } });
    } finally {
      locking.current = false;
      setVoiceBusy(false);
    }
  }

  async function voiceRequest(transcript: string) {
    if (reviewText) {
      setText(transcript);
      window.setTimeout(() => input.current?.focus(), 0);
      return;
    }
    await request(transcript);
  }

  const working = busy || voiceBusy;
  const reviewing = review ? messages.find(item => item.id === review.id) : undefined;
  const update = (id: number, patch: Partial<Message>) => setMessages(previous => previous.map(item => item.id === id ? { ...item, ...patch } : item));

  // La autorización solo sale del botón de VARK Confirm, con la huella de la versión mostrada.
  function authorize() {
    const offer = reviewing?.reply?.offer;
    if (!scope || !offer || !review || locking.current) return;
    const id = review.id;
    playback.arm();
    playback.stop();
    locking.current = true;
    start(async () => {
      let confirmation: Reply;
      try {
        if (voice?.enabled) {
          const spoken = await authorizeWithSpeech(business, scope, offer.id, offer.digest);
          confirmation = spoken.reply;
          update(id, { confirmationAudio: spoken });
          if (spoken.spoken && voice?.autoplay !== false) void playback.play(id + ":confirm", spoken.spoken);
        } else {
          confirmation = await confirmOffer(business, scope, offer.id, offer.digest);
        }
      } catch {
        confirmation = { error: true, message: "Se interrumpió la autorización. Puedes reintentar: no se ejecuta dos veces." };
      } finally {
        locking.current = false;
      }
      update(id, { confirmation });
      setReview({ id, result: confirmation });
    });
  }

  function cancel() {
    const offer = reviewing?.reply?.offer;
    if (!scope || !offer || !review || locking.current) return;
    const id = review.id;
    if (voice?.speaks) playback.arm();
    playback.stop();
    locking.current = true;
    start(async () => {
      let confirmation: Reply;
      try {
        if (voice?.enabled) {
          const spoken = await cancelWithSpeech(business, scope, offer.id);
          confirmation = spoken.reply;
          update(id, { confirmationAudio: spoken });
          if (spoken.spoken && voice?.autoplay !== false) void playback.play(id + ":confirm", spoken.spoken);
        } else confirmation = await cancelOffer(business, scope, offer.id);
      } catch {
        confirmation = { message: "La propuesta vence sola en cinco minutos. No se registró nada." };
      } finally {
        locking.current = false;
      }
      update(id, { confirmation, closed: "cancelled" });
      setReview(undefined);
    });
  }

  // Corregir cierra la revisión y devuelve la instrucción. El siguiente turno invalida la propuesta en el servidor.
  function correct() {
    if (!reviewing) return;
    update(reviewing.id, { closed: "correcting" });
    setText(reviewing.instruction);
    setReview(undefined);
    playback.stop();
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
              <span className="rounded-control bg-mist p-2 text-action"><WorkspaceGlyph name="inteligencia" /></span>
              {demo ? "Negocio ficticio" : "Asistente del negocio"}
            </h2>
            {voice?.demo && <button type="button" className="ui-button ui-button-secondary" aria-pressed={demo}
              disabled={working || Boolean(review)} onClick={() => {
                if (locking.current) return;
                voiceControl.current?.suspend();
                playback.stop();
                setDemo(previous => !previous);
              }}>{demo ? "Salir de la demo" : "Probar demo de voz"}</button>}
          </header>
          <div>
            <label htmlFor="ai-instruction" className="block text-sm font-semibold">Tu instrucción</label>
            <textarea ref={input} id="ai-instruction" value={text} onChange={event => setText(event.target.value)}
              rows={3} maxLength={500} readOnly={working} className="ui-input mt-1.5 block w-full resize-y" placeholder="Ej. ¿Cuánto me debe María?" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <button type="submit" className="ui-button ui-button-primary" disabled={!text.trim() || working}>
                {working ? <><MotionSpinner /> Consultando…</> : "Enviar instrucción"}
              </button>
              {messages.length > 0 && <a href="#vark-conversation" className="ui-button ui-button-ghost">Ver conversación</a>}
            </div>
            {!voice?.enabled && <p role="status" className="sr-only">{working ? "Consultando el negocio…" : ""}</p>}
            <p className="text-xs text-muted">Las operaciones se autorizan en VARK Confirm.</p>
          </div>
          {voice?.enabled && (
            <div>
              <VarkVoice business={business} speaks={voice.speaks} busy={working}
                reviewOpen={Boolean(reviewing?.reply?.offer)} onFinal={voiceRequest} ref={voiceControl}
                playing={Boolean(playback.playing)} playbackError={Boolean(voice.speaks &&
                  (playback.failure || messages.at(-1)?.audio?.spokenError || messages.at(-1)?.confirmationAudio?.spokenError))}
                onInterrupt={() => { if (!demo) prepareConfirmationCue(); playback.arm(); playback.stop(); }} onStop={playback.stop} />
              <label className="flex min-h-11 w-fit items-center gap-2 text-sm">
                <input type="checkbox" checked={reviewText} onChange={event => setReviewText(event.target.checked)} className="size-4" />
                Revisar el texto dictado antes de enviarlo
              </label>
            </div>
          )}
        </form>
      </SectionCard>
      <SectionCard className="space-y-3 bg-subtle p-4 sm:px-5">
        <h2 className="font-semibold">Consultas rápidas</h2>
        <ul className="grid grid-cols-2 gap-2 xl:grid-cols-1">
          {(demo ? ["Hola", "¿Cuánto me debe?", "Alma Demostración", "¿Y su saldo?"].map(phrase => [phrase, phrase]) : suggestions).map(([label, instruction]) => (
            <li key={label}><button type="button" disabled={working || Boolean(review)} className="ui-button ui-button-secondary h-full w-full justify-start px-2.5 text-left sm:px-4"
              onClick={() => void request(instruction)}>{label}</button></li>
          ))}
        </ul>
      </SectionCard>
      <SectionCard className="min-w-0 xl:col-start-1">
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 sm:px-6">
          <h2 className="font-semibold">Conversación</h2>
          {messages.length > 0 && <button type="button" className="ui-button ui-button-ghost" disabled={working || Boolean(review)} onClick={() => {
            if (demo) {
              demoStage.current = "initial";
              playback.stop();
              setMessages(() => []);
            } else {
              void request("Empieza de nuevo");
              setMessages(previous => previous.slice(-1));
            }
            input.current?.focus();
          }}>Limpiar conversación</button>}
        </header>
        <div ref={log} id="vark-conversation" role="log" tabIndex={messages.length ? 0 : undefined} aria-label="Conversación del asistente" aria-live="polite" aria-relevant="additions text"
          className="relative max-h-[min(33rem,68dvh)] space-y-5 overflow-y-auto px-4 pt-2 pb-4 sm:px-6">
          {messages.length === 0 && (
            <p className="text-sm text-muted">{demo ? "Puedes saludar o preguntar cuánto te debe Alma Demostración." : "Aquí verás tus consultas y las respuestas del asistente."}</p>
          )}
          {messages.map((message, index) => (
            <article key={message.id} className="vark-motion-enter space-y-3">
              <p className="ml-auto max-w-[90%] whitespace-pre-wrap rounded-control bg-ink px-3 py-2.5 text-sm leading-relaxed text-paper [overflow-wrap:anywhere]">{message.instruction}</p>
              {message.reply && (
                <div className="space-y-3">
                  {!message.reply.blocked && <Response reply={message.reply} pending={busy} choose={index === messages.length - 1 ? number => request("Opción " + (number + 1)) : undefined} />}
                  {message.reply.blocked && <CriticalBlock message={message.reply.message} />}
                  <ResponseAudio id={String(message.id)} spoken={message.audio?.spoken} error={voice?.speaks ? message.audio?.spokenError : undefined}
                    playback={playback} onPlay={stopCapture} />
                  {message.reply.offer && <ReviewCard offer={message.reply.offer}
                    state={message.closed === "cancelled" ? "Cancelada" : message.closed === "correcting" ? "En corrección"
                      : message.confirmation && !message.confirmation.error ? "Autorizada" : "Sin autorizar"}
                    onReview={index === messages.length - 1 && !message.closed && (!message.confirmation || Boolean(message.confirmation.error))
                      ? () => { prepareConfirmationCue(); setReview({ id: message.id }); } : undefined} />}
                  {message.confirmation && <Response reply={message.confirmation} pending={busy} />}
                  <ResponseAudio id={message.id + ":confirm"} spoken={message.confirmationAudio?.spoken}
                    error={voice?.speaks ? message.confirmationAudio?.spokenError : undefined} playback={playback} onPlay={stopCapture} />
                </div>
              )}
            </article>
          ))}
        </div>
      </SectionCard>
      <VarkConfirm offer={reviewing?.reply?.offer ?? null} business={businessName} simulation={simulation} pending={busy}
        audio={reviewing && <ResponseAudio id={review?.result ? reviewing.id + ":confirm" : String(reviewing.id)}
          spoken={(review?.result ? reviewing.confirmationAudio : reviewing.audio)?.spoken}
          error={voice?.speaks ? (review?.result ? reviewing.confirmationAudio : reviewing.audio)?.spokenError : undefined}
          playback={playback} onPlay={stopCapture} />}
        result={review?.result} onAuthorize={authorize} onCorrect={correct} onCancel={cancel} onClose={() => { setReview(undefined); playback.stop(); }} />
    </div>
  );
}
