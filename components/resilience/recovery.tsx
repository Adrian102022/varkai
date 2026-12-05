"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { canSendNow } from "@/lib/resilience/connection";
import { readOperationOutcome, type RecoveryKind } from "@/lib/resilience/operation";
import { readDraft, writeDraft } from "@/lib/resilience/drafts";
import { useWorkspaceDraft } from "./draft";
import { useWorkspaceConnection } from "./workspace-resilience";

type Attempt = { id: string; waiting: boolean };
function decodeAttempt(value: unknown): Attempt | undefined {
  if (!value || typeof value !== "object") return;
  const { id, waiting } = value as Attempt;
  if (isCustomerId(id) && typeof waiting === "boolean") return { id, waiting };
}

const subscribe = () => () => {};
const empty = () => "";

export function useOperationRecovery(scope: string, business: string, kind: RecoveryKind, initial: string, legacyKey = "") {
  const saved = useWorkspaceDraft("request-" + scope, decodeAttempt);
  const legacy = useSyncExternalStore(subscribe, () => readDraft(legacyKey), empty);
  const checking = useRef(false);
  const [message, setMessage] = useState("");
  const [looking, setLooking] = useState(false);
  const { canSend } = useWorkspaceConnection();
  const legacyId = isCustomerId(legacy) ? legacy : undefined;
  const id = saved.value?.id ?? legacyId ?? initial;
  const waiting = saved.value?.waiting ?? Boolean(legacyId);

  async function verify(onFound: (outcome: { id: string; state?: string; debt?: string }) => void) {
    if (checking.current || !canSendNow(canSend)) return;
    checking.current = true;
    setLooking(true);
    try {
      const outcome = await readOperationOutcome(business, kind, id);
      if (isCustomerId(outcome.id)) onFound({ ...outcome, id: outcome.id });
      else {
        saved.save({ id, waiting: false });
        writeDraft(legacyKey, "");
        setMessage("La consulta no encontró un registro. Revisa los datos antes de enviar la misma solicitud.");
      }
    } catch {
      setMessage("No pudimos consultar el resultado. Vuelve a intentar cuando haya conexión.");
    } finally {
      checking.current = false;
      setLooking(false);
    }
  }
  return { id, waiting, looking, message, verify, start: () => saved.save({ id, waiting: true }),
    ready: () => saved.save({ id, waiting: false }), clear: () => { writeDraft(legacyKey, ""); saved.clear(); } };
}

export function RecoveryNotice({ waiting, looking, message, verify }: {
  waiting: boolean; looking: boolean; message: string; verify: () => void;
}) {
  const { canSend } = useWorkspaceConnection();
  if (!waiting && !message) return null;
  return <div className="space-y-2 rounded-control bg-subtle p-3 text-sm">
    <p role="status">{message || "Falta confirmar qué pasó con la solicitud. Consulta el resultado antes de enviarla de nuevo."}</p>
    {waiting && <button type="button" className="ui-button ui-button-secondary" disabled={looking || !canSend} onClick={verify}>
      {looking ? "Consultando…" : "Consultar resultado"}
    </button>}
  </div>;
}
