import type { DraftIntent } from "./language";
import type { Installment } from "../domain/agreements/rules";
import type { AssistantContext } from "./context";
import type { VoicePhraseId } from "../voice/phrases";

export type { AssistantContext };

export type Choice = { label: string; detail?: string; href?: string };
export type OfferKind = "customer" | "debt" | "payment" | "checkout" | "agreement" | "reversal";
export type Card = {
  title: string;
  customer?: string;
  concept: string;
  amount?: string;
  method: string;
  current?: string;
  estimate?: string;
  details?: string;
  /** Partidas que forman el importe destacado, calculadas por el servidor. */
  breakdown?: { label: string; amount: string }[];
  schedule?: Installment[];
};
export type ConfirmRisk = "medium" | "high";
/** Propuesta persistida. `digest` ata la autorización a esta versión exacta. */
export type Proposal = Card & { id: string; expiresAt: string; digest: string; kind: OfferKind; risk: ConfirmRisk };
export type Reply = {
  message: string;
  metrics?: { label: string; value: string }[];
  rows?: Choice[];
  choose?: boolean;
  link?: { href: string; label: string };
  offer?: Proposal;
  redirectTo?: string;
  reopen?: boolean;
  error?: boolean;
  /** Operación crítica prohibida: no se ofrece ninguna forma de continuar. */
  blocked?: boolean;
  /** Identificador semántico de audio pregrabado en la biblioteca de VARK Voice. */
  audioPhraseId?: VoicePhraseId;
};
export type CheckoutDraft = {
  customer?: string;
  debt?: string;
  concept: string;
  amount: string;
  allocation?: string;
  method?: "codi" | "efectivo";
  debtOnly?: "true";
  manualItems?: string;
  manualNotes?: string;
  manualRequest?: string;
};
export type TurnMemory = { u: string; a: string; op?: string };
export type Slots = {
  customer?: string;
  debt?: string;
  recentDebts?: string[];
  payment?: string;
  pending?: DraftIntent;
  pendingQuestion?: string;
  missingFields?: string[];
  review?: DraftIntent;
  /** Operación que espera el alta de su cliente. Se retoma solo cuando el comerciante lo pide y pasa de nuevo por VARK Confirm. */
  resume?: DraftIntent;
  selection?: { type: "customer" | "debt" | "payment"; ids: string[] };
  sale?: Pick<CheckoutDraft, "amount" | "concept" | "customer"> & { day: string };
  turns?: TurnMemory[];
};
export type Prepared = { kind: OfferKind; payload: Record<string, string | Installment[]>; card: Card };
export type ToolResult = { reply: Reply; slots: Slots; prepared?: Prepared };

/** Transport-neutral input for a future voice entry point. Scope is resolved by the server. */
export type TranscriptTurnInput = { transcript: string; source: "text" | "voice" };
/** Only business tools and VARK Verify can supply confirmed financial facts. */
export type TranscriptTurnOutput = {
  reply: Reply;
  speech: { text: string; locale: "es-MX" };
  next: "inform" | "clarify" | "review" | "blocked";
};
