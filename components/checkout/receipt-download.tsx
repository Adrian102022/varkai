"use client";

import { useEffect, useRef, useState } from "react";
import { shareReceipt, whatsappReceiptText } from "@/lib/payments/receipt-share";

export function ReceiptDownload({ business, payment }: { business: string; payment: string }) {
  const href = "/api/pay/receipt?" + new URLSearchParams({ negocio: business, pago: payment }).toString();
  const filename = "recibo-vark-" + payment + ".pdf";
  const [file, setFile] = useState<File>();
  const [preparing, setPreparing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [message, setMessage] = useState("");
  const abort = useRef<AbortController>(null);
  const shareLock = useRef(false);

  useEffect(() => () => abort.current?.abort(), [href]);

  async function prepare() {
    if (abort.current) return;
    setMessage("");
    if (typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
      setMessage("Tu navegador no puede compartir el PDF desde aquí.");
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setPreparing(true);
    try {
      const response = await fetch(href, { signal: controller.signal, cache: "no-store" });
      if (!response.ok || response.headers.get("content-type") !== "application/pdf") throw new Error("unavailable");
      const pdf = new File([await response.blob()], filename, { type: "application/pdf" });
      if (controller.signal.aborted) return;
      if (navigator.canShare({ files: [pdf] })) setFile(pdf);
      else setMessage("Tu navegador no puede compartir el PDF desde aquí.");
    } catch {
      if (!controller.signal.aborted) setMessage("No se pudo preparar el PDF. Vuelve a intentarlo.");
    } finally {
      abort.current = null;
      if (!controller.signal.aborted) setPreparing(false);
    }
  }

  async function share() {
    if (!file || shareLock.current) return;
    shareLock.current = true;
    setSharing(true);
    setMessage("");
    try {
      const outcome = await shareReceipt(navigator, file);
      if (outcome === "fallback") setMessage("No se pudo abrir el menú para compartir el PDF.");
    } finally {
      shareLock.current = false;
      setSharing(false);
    }
  }

  return (
    <div className="space-y-2 border-t border-line pt-4">
      <div className="flex flex-wrap gap-2">
        <a href={href} download={filename} className="ui-button ui-button-secondary">Descargar recibo PDF</a>
        {file
          ? <button type="button" onClick={() => void share()} disabled={sharing} className="ui-button ui-button-secondary">Elegir WhatsApp u otra app</button>
          : <button type="button" onClick={() => void prepare()} disabled={preparing} className="ui-button ui-button-secondary">
              {preparing ? "Preparando PDF…" : "Compartir recibo"}
            </button>}
        <a href={"https://wa.me/?text=" + encodeURIComponent(whatsappReceiptText)} target="_blank" rel="noopener noreferrer"
          className="ui-button ui-button-secondary">Abrir WhatsApp</a>
      </div>
      <p className="text-xs text-muted">En WhatsApp puedes adjuntar el PDF que descargaste.</p>
      {message && <p role="status" className="text-sm text-muted">{message}</p>}
    </div>
  );
}
