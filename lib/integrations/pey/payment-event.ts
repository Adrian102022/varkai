import "server-only";

const eventTypes = ["codi.qr.payment_received", "codi.pn.payment_received"] as const;
const ulid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
type EventType = (typeof eventTypes)[number];

type PaymentEvent = {
  transaction_id: string;
  event_type: EventType;
  amount: string;
  paid_at: string;
  bank_reference: string;
  provider_key: string;
  external_request: string | null;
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

function decimalAmount(source: string | undefined) {
  const match = source?.match(/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i);
  if (!match) return null;

  const [, whole, fraction = "", exponent = "0"] = match;
  const significant = (whole + fraction).replace(/^0+/, "");
  const digits = significant.replace(/0+$/, "");
  const scale = fraction.length - Number(exponent) - (significant.length - digits.length);
  if (!digits || !Number.isSafeInteger(scale) || scale > 2 || digits.length - scale > 12) return null;

  if (scale <= 0) return digits + "0".repeat(-scale) + ".00";
  const padded = digits.padStart(scale + 1, "0");
  return padded.slice(0, -scale) + "." + padded.slice(-scale).padEnd(2, "0");
}

export function parsePaymentEvent(body: Uint8Array):
  { kind: "invalid" | "ignored" } | { kind: "payment"; event: PaymentEvent } {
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
    return { kind: "invalid" };
  }

  if (!isRecord(payload) || !hasText(payload.type, 128)) return { kind: "invalid" };
  if (!isEventType(payload.type)) return { kind: "ignored" };

  const { type, transactionId, datePaid, numRef, apiKeyId, bankAccountId, concept, metadata, codiQrId } = payload;
  const amount = decimalAmount(amounts.get(payload));
  if (typeof transactionId !== "string" || !ulid.test(transactionId) || !amount
    || typeof datePaid !== "number" || !Number.isSafeInteger(datePaid) || datePaid <= 0 || datePaid > 253402300799
    || !hasText(numRef, 128) || !hasText(apiKeyId, 200) || typeof concept !== "string" || !isRecord(metadata)
    || (bankAccountId !== undefined && (typeof bankAccountId !== "string" || !ulid.test(bankAccountId)))
    || (type === "codi.qr.payment_received" && !hasText(codiQrId, 200))) {
    return { kind: "invalid" };
  }

  return {
    kind: "payment",
    event: {
      transaction_id: transactionId,
      event_type: type,
      amount,
      paid_at: new Date(datePaid * 1000).toISOString(),
      bank_reference: numRef,
      provider_key: apiKeyId,
      external_request: type === "codi.qr.payment_received" && typeof codiQrId === "string" ? codiQrId : null,
      recipient: typeof bankAccountId === "string" ? bankAccountId : null,
    },
  };
}
