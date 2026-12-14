// Cliente HTTP de Pey sin dependencias de Next.js, para poder probarlo con mocks.
// Contrato: https://docs.pey.mx/openapi.json.
// No reintenta: una creación con resultado incierto se devuelve como "ambiguous" para revisión.
import { decimalAmount } from "./decimal-amount.ts";

export const peyOfficialBaseUrl = "https://api.pey.mx";
export const peyUlid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
export const peyBearerToken = /^[A-Za-z0-9._~+/-]+=*$/;
const maxResponseChars = 1_000_000;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export type PeyClientConfig = { apiKey: string; baseUrl: string; timeoutMs: number; fetch?: Fetch };

export type CreateQrInput = {
  amount: string;
  concept?: string;
  expiration: number;
  numRef: string;
  bankAccountId?: string;
  metadata: Record<string, string>;
};

export type CreateQrResult =
  | { kind: "created"; codiQrId: string; qrString: string; qrImage: string | null; httpStatus: number }
  | { kind: "rejected"; httpStatus: number | null; errorType: string; requestId: string | null }
  | { kind: "ambiguous"; httpStatus: number | null; errorType: string; requestId: string | null };

type ReadMetadata = { httpStatus: number | null; requestId: string | null; elapsedMs: number };
type ReadError = { kind: "error"; errorType: string };

export type AuthenticationResult = ReadMetadata & ({ kind: "authenticated" } | ReadError);

export type BankAccountResult = ReadMetadata & (
  | { kind: "ok"; codiStatus: "PENDING" | "PROCESSING" | "ACTIVE" | "ERROR"; alias: string | null; clabeLast4: string | null }
  | { kind: "not_found" }
  | ReadError
);

export class PeyInputError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Importe en pesos con hasta dos decimales, mayor que cero. Pey recibe un número JSON.
export function peyAmount(amount: string) {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents / 100 : null;
}

// Concepto conservador para la app bancaria del pagador: sin acentos ni símbolos poco comunes, 40 caracteres.
export function peyConcept(text: string) {
  const clean = text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 .,#-]+/g, " ")
    .replace(/\s+/g, " ").trim();
  return clean.slice(0, 40).trim();
}

export function validateCreateQr(input: CreateQrInput) {
  const amount = peyAmount(input.amount);
  if (amount === null) throw new PeyInputError("amount");
  if (input.concept !== undefined && input.concept !== peyConcept(input.concept)) throw new PeyInputError("concept");
  if (!Number.isInteger(input.expiration) || input.expiration < 360 || input.expiration > 3600) throw new PeyInputError("expiration");
  if (!/^[0-9]{1,7}$/.test(input.numRef)) throw new PeyInputError("numRef");
  if (input.bankAccountId !== undefined && !peyUlid.test(input.bankAccountId)) throw new PeyInputError("bankAccountId");
  const entries = Object.entries(input.metadata);
  if (entries.length > 50 || entries.some(([key, value]) => !key || key.length > 40 || typeof value !== "string" || value.length > 500)) {
    throw new PeyInputError("metadata");
  }
  return {
    amount, ...(input.concept ? { concept: input.concept } : {}), expiration: input.expiration, numRef: input.numRef,
    generateImage: true, ...(input.bankAccountId === undefined ? {} : { bankAccountId: input.bankAccountId }),
    metadata: Object.fromEntries(entries),
  };
}

function assertConfig(config: PeyClientConfig) {
  if (config.baseUrl !== peyOfficialBaseUrl) throw new PeyInputError("baseUrl");
  if (!peyBearerToken.test(config.apiKey)) throw new PeyInputError("apiKey");
  if (!Number.isInteger(config.timeoutMs) || config.timeoutMs < 1000 || config.timeoutMs > 30_000) throw new PeyInputError("timeout");
}

async function readJson(response: Response, amounts?: WeakMap<object, string>): Promise<unknown> {
  const text = await response.text();
  if (text.length > maxResponseChars) return undefined;
  try {
    return JSON.parse(text, amounts && function (this: object, key: string, value: unknown, context?: { source?: string }) {
      if (key === "amount" && typeof value === "number" && context?.source) amounts.set(this, context.source);
      return value;
    });
  } catch { return undefined; }
}

function safeRequestId(value: unknown, apiKey: string) {
  return typeof value === "string" && value.length <= 200 && /^[A-Za-z0-9._+/-]+={0,2}$/.test(value)
    && !value.includes(apiKey) ? value : null;
}

function errorInfo(body: unknown, apiKey: string) {
  const error = isRecord(body) && isRecord(body.error) ? body.error : null;
  const type = typeof error?.type === "string" && /^[A-Z_]{1,64}$/.test(error.type)
    && !error.type.includes(apiKey) ? error.type : null;
  return { type, requestId: safeRequestId(error?.requestId, apiKey) };
}

// Errores de red anteriores al envío: la solicitud no llegó a Pey.
const notSentCodes = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNREFUSED", "UND_ERR_CONNECT_TIMEOUT", "CERT_HAS_EXPIRED",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "ERR_TLS_CERT_ALTNAME_INVALID", "DEPTH_ZERO_SELF_SIGNED_CERT"]);
function networkCode(error: unknown) {
  const cause = isRecord(error) ? error.cause : undefined;
  const code = isRecord(cause) && typeof cause.code === "string" ? cause.code : null;
  return code;
}

function request(config: PeyClientConfig, path: string, init: RequestInit) {
  const fetcher = config.fetch ?? fetch;
  return fetcher(config.baseUrl + path, {
    ...init,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(config.timeoutMs),
    headers: { ...init.headers, Authorization: "Bearer " + config.apiKey, Accept: "application/json" },
  });
}

export async function createCodiQr(config: PeyClientConfig, input: CreateQrInput): Promise<CreateQrResult> {
  assertConfig(config);
  const body = JSON.stringify(validateCreateQr(input));
  let response: Response;
  try {
    response = await request(config, "/codi/qr", { method: "POST", body, headers: { "Content-Type": "application/json" } });
  } catch (error) {
    const code = networkCode(error);
    if (code && notSentCodes.has(code)) return { kind: "rejected", httpStatus: null, errorType: "network_not_sent", requestId: null };
    const timeout = isRecord(error) && (error.name === "TimeoutError" || error.name === "AbortError");
    return { kind: "ambiguous", httpStatus: null, errorType: timeout ? "timeout" : "network", requestId: null };
  }

  let payload: unknown;
  try { payload = await readJson(response); } catch { payload = undefined; }
  const status = response.status;
  if (status === 201) {
    const valid = isRecord(payload) && typeof payload.id === "string" && /^[\x21-\x7e]{1,64}$/.test(payload.id)
      && typeof payload.qrString === "string" && payload.qrString.length > 0 && payload.qrString.length <= 4096
      && (payload.qrImage === undefined || payload.qrImage === null
        || (typeof payload.qrImage === "string" && payload.qrImage.length <= 400_000 && /^[A-Za-z0-9+/=]+$/.test(payload.qrImage)));
    if (!valid || !isRecord(payload)) return { kind: "ambiguous", httpStatus: status, errorType: "invalid_response", requestId: null };
    return {
      kind: "created", httpStatus: status, codiQrId: payload.id as string, qrString: payload.qrString as string,
      qrImage: typeof payload.qrImage === "string" ? payload.qrImage : null,
    };
  }
  const { type, requestId } = errorInfo(payload, config.apiKey);
  // 400 y 429 indican que Pey no creó el QR. 503 solo con su error documentado.
  if (status === 400 || status === 429 || (status >= 401 && status <= 404)
    || (status === 503 && (type === "SERVICE_UNAVAILABLE" || type === "FLAGS_UNAVAILABLE"))) {
    return { kind: "rejected", httpStatus: status, errorType: type ?? "http_" + status, requestId };
  }
  return { kind: "ambiguous", httpStatus: status, errorType: type ?? "http_" + status, requestId };
}

async function readPey(config: PeyClientConfig, path: string, amounts?: WeakMap<object, string>): Promise<ReadMetadata &
  ({ kind: "response"; payload: unknown; errorType: string | null } | ReadError)> {
  assertConfig(config);
  const started = performance.now();
  let response: Response;
  try {
    response = await request(config, path, { method: "GET" });
  } catch (error) {
    const timeout = isRecord(error) && (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      kind: "error", httpStatus: null, requestId: null, elapsedMs: Math.round(performance.now() - started),
      errorType: timeout ? "timeout" : "network",
    };
  }
  const payload = await readJson(response, amounts).catch(() => undefined);
  const { type, requestId } = errorInfo(payload, config.apiKey);
  return {
    kind: "response", httpStatus: response.status, payload, errorType: type,
    requestId: requestId ?? safeRequestId(response.headers.get("apigw-requestid"), config.apiKey),
    elapsedMs: Math.round(performance.now() - started),
  };
}

// Consulta la primera página de la propia API key y descarta su contenido.
export async function checkPeyAuthentication(config: PeyClientConfig): Promise<AuthenticationResult> {
  const result = await readPey(config, "/transaction/api-key");
  if (result.kind === "error") return result;
  const { payload, httpStatus, errorType, requestId, elapsedMs } = result;
  const metadata = { httpStatus, requestId, elapsedMs };
  if (httpStatus === 200 && isRecord(payload) && Array.isArray(payload.items)) {
    return { kind: "authenticated", ...metadata };
  }
  return { kind: "error", ...metadata, errorType: errorType ?? (httpStatus === 200 ? "invalid_response" : "http_" + httpStatus) };
}

// Pey limita esta consulta a los QR creados con la clave Bearer autenticada.
export async function verifyCodiQrPayment(config: PeyClientConfig, payment: {
  qrId: string; transactionId: string; amount: string; paidAt: string; concept: string;
}): Promise<boolean> {
  const amount = decimalAmount(payment.amount);
  const paidAt = Date.parse(payment.paidAt) / 1000;
  if (!/^[\x21-\x7e]{1,64}$/.test(payment.qrId) || /^\.{1,2}$/.test(payment.qrId)
    || !peyUlid.test(payment.transactionId) || amount === null || !Number.isSafeInteger(paidAt)) return false;
  const path = "/transaction/codi/qr/" + encodeURIComponent(payment.qrId);
  let nextToken = "";
  for (let page = 0; page < 3; page++) {
    const query = nextToken ? "?" + new URLSearchParams({ nextToken }).toString() : "";
    const amounts = new WeakMap<object, string>();
    const result = await readPey({ ...config, timeoutMs: Math.min(config.timeoutMs, 3000) }, path + query, amounts);
    if (result.kind === "error" || result.httpStatus !== 200 || !isRecord(result.payload)
      || !Array.isArray(result.payload.items)) return false;
    const item = result.payload.items.find((value: unknown) => isRecord(value) && value.id === payment.transactionId);
    if (isRecord(item)) {
      return item.status === "PAID" && item.currency === "MXN" && item.paymentMethod === "CODI"
        && decimalAmount(amounts.get(item)) === amount && item.datePaid === paidAt
        && (item.description ?? "") === payment.concept;
    }
    const cursor = result.payload.nextToken;
    if (typeof cursor !== "string" || !cursor || cursor === nextToken || cursor.length > 2048) return false;
    nextToken = cursor;
  }
  return false;
}

type PolledCodiPayment = { transactionId: string; amount: string; paidAt: string; concept: string };

// El respaldo exige una lista completa para evitar elegir un pago si hay varios candidatos.
export async function readCodiQrPaidTransactions(config: PeyClientConfig, qrId: string): Promise<
  { kind: "ok"; payments: PolledCodiPayment[] } | { kind: "error"; reason: string }
> {
  if (!/^[\x21-\x7e]{1,64}$/.test(qrId) || /^\.{1,2}$/.test(qrId)) {
    return { kind: "error", reason: "invalid_qr_id" };
  }

  const path = "/transaction/codi/qr/" + encodeURIComponent(qrId);
  const payments: PolledCodiPayment[] = [];
  const cursors = new Set<string>();
  const seenIds = new Set<string>();
  let query = "";
  for (let page = 0; page < 3; page++) {
    const amounts = new WeakMap<object, string>();
    const result = await readPey({ ...config, timeoutMs: Math.min(config.timeoutMs, 3000) }, path + query, amounts);
    if (result.kind === "error") return { kind: "error", reason: result.errorType };
    if (result.httpStatus !== 200) return { kind: "error", reason: "http_" + result.httpStatus };
    if (!isRecord(result.payload) || !Array.isArray(result.payload.items)) {
      return { kind: "error", reason: "invalid_response" };
    }

    for (const item of result.payload.items) {
      if (!isRecord(item) || typeof item.id !== "string" || !peyUlid.test(item.id)
        || typeof item.status !== "string" || seenIds.has(item.id)) {
        return { kind: "error", reason: "invalid_response" };
      }
      seenIds.add(item.id);
      if (item.status !== "PAID") continue;
      const amount = decimalAmount(amounts.get(item));
      const concept = item.description ?? "";
      if (!amount || item.currency !== "MXN" || item.paymentMethod !== "CODI"
        || typeof item.datePaid !== "number" || !Number.isSafeInteger(item.datePaid)
        || item.datePaid <= 0 || item.datePaid > 253402300799
        || typeof concept !== "string") {
        return { kind: "error", reason: "invalid_paid_payment" };
      }
      payments.push({ transactionId: item.id, amount, paidAt: new Date(item.datePaid * 1000).toISOString(),
        concept });
    }

    const cursor = result.payload.nextToken;
    if (cursor === undefined || cursor === null) return { kind: "ok", payments };
    if (typeof cursor !== "string" || !cursor || cursor.length > 2048 || cursors.has(cursor)) {
      return { kind: "error", reason: "invalid_cursor" };
    }
    cursors.add(cursor);
    query = "?" + new URLSearchParams({ nextToken: cursor });
  }
  return { kind: "error", reason: "page_limit" };
}

export async function readCodiQrReconciliation(config: PeyClientConfig, qrId: string) {
  const result = await readCodiQrPaidTransactions(config, qrId);
  const payment = result.kind === "ok" && result.payments.length === 1 ? result.payments[0] : null;
  const status = result.kind === "error" ? "provider_error"
    : result.payments.length > 1 ? "conflict" : payment ? "paid" : "unpaid";
  const reason = result.kind === "error" ? result.reason : status === "conflict" ? "multiple_paid_transactions" : null;
  return {
    p_status: status, p_error: reason, p_transaction: payment?.transactionId ?? null,
    p_amount: payment?.amount ?? null, p_currency: payment ? "MXN" : null,
    p_paid: payment?.paidAt ?? null, p_concept: payment?.concept ?? null,
  };
}

// Consulta de solo lectura del estado CoDi de una cuenta receptora ya registrada.
export async function getBankAccount(config: PeyClientConfig, id: string): Promise<BankAccountResult> {
  if (!peyUlid.test(id)) throw new PeyInputError("bankAccountId");
  const result = await readPey(config, "/bank-account/" + id);
  if (result.kind === "error") return result;
  const { payload, httpStatus, errorType, requestId, elapsedMs } = result;
  const metadata = { httpStatus, requestId, elapsedMs };
  if (httpStatus === 404) return { kind: "not_found", ...metadata };
  if (httpStatus !== 200 || !isRecord(payload)) {
    return { kind: "error", ...metadata, errorType: errorType ?? (httpStatus === 200 ? "invalid_response" : "http_" + httpStatus) };
  }
  const status = payload.codiStatus;
  if (status !== "PENDING" && status !== "PROCESSING" && status !== "ACTIVE" && status !== "ERROR") {
    return { kind: "error", ...metadata, errorType: "invalid_response" };
  }
  const clabe = typeof payload.clabe === "string" && /^\d{18}$/.test(payload.clabe) ? payload.clabe.slice(-4) : null;
  return { kind: "ok", ...metadata, codiStatus: status, alias: typeof payload.alias === "string" ? payload.alias.slice(0, 80) : null, clabeLast4: clabe };
}
