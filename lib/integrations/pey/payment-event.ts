import "server-only";
import { decimalAmount } from "./decimal-amount.ts";

const eventTypes = ["codi.qr.payment_received", "codi.pn.payment_received"] as const;
const ulid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type EventType = (typeof eventTypes)[number];

type PaymentEvent = {
  transaction_id: string;
  event_type: EventType;
  amount: string;
  paid_at: string;
  bank_reference: string;
  concept: string;
  provider_key: string;
  external_request: string | null;
  vark_request: string | null;
  recipient: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0
    && [...value].length <= max && !value.includes("\0");
}

function isEventType(value: string): value is EventType {
  return eventTypes.some((type) => type === value);
}

export function parsePaymentEvent(body: Uint8Array):
  { kind: "invalid"; field: string } | { kind: "ignored" } | { kind: "payment"; event: PaymentEvent } {
  const amounts = new WeakMap<object, string>();
  let payload: unknown;
  try {
    // El léxico del número conserva la precisión que se perdería al convertirlo a Number.
    payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body),
      function (this: object, key: string, value: unknown, context?: { source?: string }) {
        if (key === "amount" && typeof value === "number" && context?.source) amounts.set(this, context.source);
        return value;
      });
  } catch {
    return { kind: "invalid", field: "body" };
  }

  if (!isRecord(payload) || !hasText(payload.type, 128)) return { kind: "invalid", field: "type" };
  if (!isEventType(payload.type)) return { kind: "ignored" };

  const { type, transactionId, datePaid, numRef, apiKeyId, bankAccountId, concept, metadata, codiQrId } = payload;
  const amount = decimalAmount(amounts.get(payload));
  if (typeof transactionId !== "string" || !ulid.test(transactionId)) return { kind: "invalid", field: "transactionId" };
  if (!amount) return { kind: "invalid", field: "amount" };
  if (typeof datePaid !== "number" || !Number.isSafeInteger(datePaid) || datePaid <= 0 || datePaid > 253402300799) {
    return { kind: "invalid", field: "datePaid" };
  }
  if (!hasText(numRef, 128)) return { kind: "invalid", field: "numRef" };
  if (typeof apiKeyId !== "string" || !ulid.test(apiKeyId)) return { kind: "invalid", field: "apiKeyId" };
  const description = type === "codi.qr.payment_received" ? concept ?? "" : concept;
  if (typeof description !== "string") return { kind: "invalid", field: "concept" };
  if (!isRecord(metadata)) return { kind: "invalid", field: "metadata" };
  // Pey envía null cuando el QR usa la cuenta CoDi asociada a la clave.
  const implicitQrAccount = type === "codi.qr.payment_received" && bankAccountId === null;
  if (bankAccountId !== undefined && !implicitQrAccount && (typeof bankAccountId !== "string" || !ulid.test(bankAccountId))) {
    return { kind: "invalid", field: "bankAccountId" };
  }
  if (type === "codi.qr.payment_received" && !hasText(codiQrId, 200)) {
    return { kind: "invalid", field: "codiQrId" };
  }
  const varkRequest = type === "codi.qr.payment_received" && isRecord(metadata.externalMetadata)
    ? metadata.externalMetadata.varkRequest : undefined;
  if (varkRequest !== undefined && (typeof varkRequest !== "string" || !uuid.test(varkRequest))) {
    return { kind: "invalid", field: "varkRequest" };
  }

  return {
    kind: "payment",
    event: {
      transaction_id: transactionId,
      event_type: type,
      amount,
      paid_at: new Date(datePaid * 1000).toISOString(),
      bank_reference: numRef,
      concept: description,
      provider_key: apiKeyId,
      external_request: type === "codi.qr.payment_received" && typeof codiQrId === "string" ? codiQrId : null,
      vark_request: typeof varkRequest === "string" ? varkRequest.toLowerCase() : null,
      recipient: typeof bankAccountId === "string" ? bankAccountId : null,
    },
  };
}
