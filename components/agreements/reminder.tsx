"use client";

import { useRef, useState } from "react";
import { reminderText, reminderTones, type ReminderTone } from "@/lib/domain/agreements/rules";

export function AgreementReminder({ name, amount, due, number }: { name: string; amount: string; due: string; number?: string }) {
  const [tone, setTone] = useState<ReminderTone>("friendly");
  const [text, setText] = useState(() => reminderText(name, amount, due, "friendly"));
  const [status, setStatus] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Mensaje copiado.");
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus("Seleccioné el mensaje para que puedas copiarlo.");
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Revisa el mensaje. Puedes editarlo antes de enviarlo tú desde WhatsApp.</p>
      <label className="block max-w-sm text-sm font-medium">Tono
        <select className="ui-input mt-1" value={tone} onChange={event => setTone(event.target.value as ReminderTone)}>
          {Object.entries(reminderTones).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button type="button" className="ui-button ui-button-secondary" onClick={() => { setText(reminderText(name, amount, due, tone)); setStatus("Plantilla aplicada."); }}>Aplicar tono al mensaje</button>
      <label className="block text-sm font-medium">Mensaje
        <textarea className="ui-input mt-1 resize-y" ref={input} value={text} onChange={event => { setText(event.target.value); setStatus(""); }} rows={4} maxLength={600} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="ui-button ui-button-secondary" disabled={!text.trim()}>Copiar mensaje</button>
        {number && text.trim() && <a className="ui-button ui-button-primary" href={"https://wa.me/" + number + "?" + new URLSearchParams({ text })}
          target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a>}
      </div>
      {!number && <p className="text-sm text-muted">Agrega un teléfono válido en la ficha para abrir WhatsApp con este cliente.</p>}
      <p role="status" className="text-sm text-muted">{status}</p>
    </div>
  );
}
