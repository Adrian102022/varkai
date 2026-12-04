"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { FinancialMotionStatus, MotionSpinner } from "@/components/motion/feedback";
import { SectionCard } from "@/components/ui/section-card";
import { mxn } from "@/lib/domain/debts/rules";
import { localPaymentLink, payChannels } from "@/lib/payments/presentation";
import { paymentDisplayState, remainingLabel } from "@/lib/payments/refresh";
import type { PayPresentation, PaymentRequest, QrAttempt } from "@/lib/payments/requests";
import { CopyReference } from "./verify-records";

function subscribe(callback: () => void) {
  const timer = window.setInterval(callback, 1000);
  return () => window.clearInterval(timer);
}
const clock = () => Math.floor(Date.now() / 1000) * 1000;
const serverClock = () => null;

function QrImage({ source, simulated, imageRef }: { source: string; simulated: boolean; imageRef?: React.Ref<HTMLImageElement> }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- QR de proveedor o fixture generado en el servidor
    <img ref={imageRef} src={source} alt={simulated ? "QR de simulación sin validez bancaria" : "Código QR para pagar con CoDi"}
      width={384} height={384} className="block h-auto w-full [image-rendering:pixelated]" />
  );
}

function QrControls({ source, simulated, amount, concept }: { source: string; simulated: boolean; amount: string; concept: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [feedback, setFeedback] = useState("");
  const [sharing, setSharing] = useState(false);
  const heading = simulated ? "Simulación · No pagable" : "Escanea desde la app de tu banco";
  const fileName = simulated ? "vark-pay-simulacion.png" : "vark-pay-codi.png";

  async function share(useShareSheet: boolean) {
    if (useShareSheet) setSharing(true);
    setFeedback("");
    try {
      const qr = image.current;
      if (!qr) throw new Error();
      if (!qr.complete || !qr.naturalWidth) await qr.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 576;
      canvas.height = 620;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qr, 32, 20, 512, 512);
      ctx.fillStyle = "#152b25";
      ctx.textAlign = "center";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(amount, 288, 560);
      ctx.font = "18px sans-serif";
      ctx.fillText(simulated ? "SIMULACIÓN · NO PAGABLE" : concept, 288, 594, 520);
      const png = canvas.toDataURL("image/png");
      if (useShareSheet && typeof navigator.share === "function") {
        const bytes = Uint8Array.from(atob(png.split(",")[1]), character => character.charCodeAt(0));
        const file = new File([bytes], fileName, { type: "image/png" });
        try {
          if (navigator.canShare?.({ files: [file] })) {
            await navigator.share({ files: [file], title: simulated ? "VARK Pay · Simulación" : "VARK Pay · QR CoDi" });
            setFeedback("Imagen compartida.");
            return;
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
        }
      }
      const download = document.createElement("a");
      download.href = png;
      download.download = fileName;
      download.click();
      setFeedback("Imagen descargada.");
    } catch {
      setFeedback("No se pudo preparar la imagen. Intenta de nuevo.");
    } finally {
      if (useShareSheet) setSharing(false);
    }
  }

  return (
    <>
      <figure className="min-w-0 space-y-2 md:col-start-1 md:row-span-2 md:row-start-1">
        <div className="mx-auto w-full max-w-72 rounded-panel border border-line bg-white p-3">
          <QrImage imageRef={image} source={source} simulated={simulated} />
        </div>
        <figcaption className="text-center text-xs font-semibold text-muted">{heading}</figcaption>
      </figure>
      <div className="flex flex-wrap gap-2 md:col-start-2">
        <button type="button" className="ui-button ui-button-primary" onClick={() => dialog.current?.showModal()}>Pantalla completa</button>
        <button type="button" className="ui-button ui-button-secondary" disabled={sharing} onClick={() => share(true)}>{sharing ? "Compartiendo…" : "Compartir QR"}</button>
        <button type="button" className="ui-button ui-button-ghost" onClick={() => share(false)}>Descargar PNG</button>
        {feedback && <p role="status" className="w-full text-sm text-muted">{feedback}</p>}
      </div>
      <dialog ref={dialog} aria-labelledby="vark-counter-amount" className="vark-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-white text-ink backdrop:bg-black/50">
        <form method="dialog" className="flex justify-end px-4 pt-4">
          <button className="ui-button ui-button-secondary">Salir de pantalla completa</button>
        </form>
        <div className="mx-auto flex max-w-xl flex-col items-center gap-3 px-5 pb-8 text-center">
          {simulated && <span className="rounded-control bg-warning-bg px-3 py-1 text-sm font-semibold text-warning-ink">Simulación · No pagable</span>}
          <h2 id="vark-counter-amount" className="text-5xl font-semibold tracking-tight tabular-nums sm:text-6xl">{amount}</h2>
          <p className="max-w-full break-words text-lg font-medium">{concept}</p>
          <div className="w-full max-w-[min(24rem,52dvh)] bg-white">
            <QrImage source={source} simulated={simulated} />
          </div>
          <p className="max-w-xs text-sm font-medium">{simulated ? "En un cobro habilitado, escanea desde la opción CoDi de tu app bancaria." : "Abre CoDi en tu app bancaria, escanea el código y confirma el importe."}</p>
        </div>
      </dialog>
    </>
  );
}

function LinkControls({ requestId }: { requestId: string }) {
  const [feedback, setFeedback] = useState("");
  const link = localPaymentLink(requestId);
  const message = "VARK Pay · Simulación sin validez bancaria\n" + link;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback("Enlace de prueba copiado.");
    } catch {
      setFeedback("Selecciona y copia el enlace de prueba manualmente.");
    }
  }

  return (
    <div className="space-y-3 rounded-control bg-mist p-4">
      <label className="block text-sm font-semibold">Enlace de prueba
        <input className="ui-input mt-1" readOnly value={link} onFocus={event => event.target.select()} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="ui-button ui-button-primary" onClick={copy}>Copiar enlace</button>
        <a className="ui-button ui-button-secondary" href={"https://wa.me/?text=" + encodeURIComponent(message)}
          target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
      </div>
      {feedback && <p role="status" className="text-sm">{feedback}</p>}
    </div>
  );
}

// El reloj indica la ventana visible. Solo VARK Verify puede confirmar, expirar o conciliar el pago.
export function PayPanel({ request, attempt, presentation, source, deadline, observedAt }: {
  request: PaymentRequest; attempt: QrAttempt | null; presentation: PayPresentation | null; source: string | null;
  deadline: number; observedAt: number;
}) {
  const now = useSyncExternalStore(subscribe, clock, serverClock);
  const open = request.state === "pending" || request.state === "processing";
  if (!open || (!attempt && !presentation)) return null;
  const simulated = request.provider === "local";
  const channel = presentation?.channel ?? "qr";
  const concept = presentation?.concept ?? attempt?.concept ?? "";
  const amount = mxn(request.amount);
  const expired = (now ?? observedAt) >= deadline;
  const stuck = attempt?.status === "started" && now !== null && now - Date.parse(attempt.started_at) > 60_000;

  if (attempt && attempt.status !== "created") {
    return (
      <SectionCard className="space-y-2 p-4 sm:p-6">
        {attempt.status === "started" && !stuck ? (
          <p role="status" className="flex items-center gap-2 text-sm font-semibold"><MotionSpinner /> Preparando solicitud…</p>
        ) : attempt.status === "failed" ? (
          <><FinancialMotionStatus state="failed" announce /><p className="text-sm">Pey rechazó la creación del QR.</p></>
        ) : (
          <><FinancialMotionStatus state="review" announce /><p className="text-sm">Revisa en el portal de Pey si se creó el QR antes de iniciar otro cobro.</p></>
        )}
      </SectionCard>
    );
  }

  const state = paymentDisplayState(request.state, expired);
  const awaiting = state === "pending";
  const showQr = channel === "qr" && Boolean(source) && awaiting;
  return (
    <SectionCard className="vark-motion-enter ui-elevated p-4 sm:p-6">
      <div className={"grid gap-5 " + (showQr ? "md:grid-cols-[minmax(12rem,16rem)_minmax(0,1fr)] md:items-start" : "")}>
        <div className={"min-w-0 space-y-4 " + (showQr ? "md:col-start-2 md:row-start-1" : "")}>
          <header className="rounded-panel bg-ink p-4 text-paper sm:p-5">
            <h2 className="text-base font-semibold">VARK Pay <span className="ml-1 text-sm font-medium text-on-dark">· {payChannels[channel]}</span></h2>
            <p className="mt-2 text-4xl font-semibold tracking-tight text-mint tabular-nums [overflow-wrap:anywhere]">{amount}</p>
            <p className="mt-1 text-sm text-on-dark [overflow-wrap:anywhere]">{concept}</p>
          </header>
          {simulated && <p className="ui-alert bg-warning-bg text-warning-ink">Simulación · Sin validez bancaria</p>}
          <FinancialMotionStatus state={state === "processing" ? "processing" : awaiting ? "pending" : "expired"}
            label={state === "processing" ? "Pago recibido" : awaiting ? "Esperando pago" : "Pago vencido"} />
          <dl className="grid gap-3 rounded-control bg-mist p-3 text-sm sm:grid-cols-[auto_1fr]">
            <div><dt className="text-muted">Tiempo restante</dt>
              <dd className="font-semibold tabular-nums" aria-live="off">{now === null ? "—" : expired ? "Vencido" : remainingLabel(deadline, now)}</dd></div>
            <div className="min-w-0"><dt className="text-muted">Referencia</dt><dd><CopyReference reference={request.reference} /></dd></div>
          </dl>
          {state === "processing" ? <p className="text-sm">Pey notificó la recepción. El pago se mostrará como verificado cuando VARK Verify lo confirme.</p> :
            expired ? <p className="text-sm">Si el cliente ya pagó, consulta la evidencia antes de iniciar otro cobro.</p> :
            channel === "push" ? <p className="text-sm">Destinatario terminado en <strong>{presentation?.phone_last_four}</strong>. La notificación se simula localmente.</p> :
            channel === "link" ? <LinkControls requestId={request.id} /> :
            !source ? <><FinancialMotionStatus state="review" /><p className="text-sm">Revisa el QR en el portal de Pey antes de volver a cobrar.</p></> : null}
        </div>
        {showQr && source && <QrControls source={source} simulated={simulated} amount={amount} concept={concept} />}
      </div>
    </SectionCard>
  );
}
