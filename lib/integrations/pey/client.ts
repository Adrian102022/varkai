// Cliente HTTP de Pey sin dependencias de Next.js, para poder probarlo con mocks.
// Contrato: https://docs.pey.mx/openapi.json (POST /codi/qr, GET /bank-account/{id}, GET /transaction/{id}).
// No reintenta: una creación con resultado incierto se devuelve como "ambiguous" para revisión.

export const peyOfficialBaseUrl = "https://api.pey.mx";
export const peyUlid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const maxResponseChars = 1_000_000;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export type PeyClientConfig = { apiKey: string; baseUrl: string; timeoutMs: number; fetch?: Fetch };

export type CreateQrInput = {
  amount: string;
  concept: string;
  expiration: number;
  numRef: string;
  bankAccountId: string;
  metadata: Record<string, string>;
};

export type CreateQrResult =
  | { kind: "created"; codiQrId: string; qrString: string; qrImage: string | null; httpStatus: number }
  | { kind: "rejected"; httpStatus: number | null; errorType: string; requestId: string | null }
  | { kind: "ambiguous"; httpStatus: number | null; errorType: string; requestId: string | null };

export type BankAccountResult =
  | { kind: "ok"; codiStatus: "PENDING" | "PROCESSING" | "ACTIVE" | "ERROR"; alias: string | null; clabeLast4: string | null }
  | { kind: "not_found" }
  | { kind: "error"; httpStatus: number | null; errorType: string };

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
  if (!input.concept || input.concept !== peyConcept(input.concept)) throw new PeyInputError("concept");
  if (!Number.isInteger(input.expiration) || input.expiration < 360 || input.expiration > 3600) throw new PeyInputError("expiration");
  if (!/^[0-9]{1,7}$/.test(input.numRef)) throw new PeyInputError("numRef");
  if (!peyUlid.test(input.bankAccountId)) throw new PeyInputError("bankAccountId");
  const entries = Object.entries(input.metadata);
  if (entries.length > 50 || entries.some(([key, value]) => !key || key.length > 40 || typeof value !== "string" || value.length > 500)) {
    throw new PeyInputError("metadata");
  }
  return {
    amount, concept: input.concept, expiration: input.expiration, numRef: input.numRef,
    generateImage: true, bankAccountId: input.bankAccountId, metadata: Object.fromEntries(entries),
  };
}

function assertConfig(config: PeyClientConfig) {
  if (config.baseUrl !== peyOfficialBaseUrl) throw new PeyInputError("baseUrl");
  if (!config.apiKey || /\s/.test(config.apiKey)) throw new PeyInputError("apiKey");
  if (!Number.isInteger(config.timeoutMs) || config.timeoutMs < 1000 || config.timeoutMs > 30_000) throw new PeyInputError("timeout");
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text.length > maxResponseChars) return undefined;
  try { return JSON.parse(text); } catch { return undefined; }
}

function errorInfo(body: unknown) {
  const error = isRecord(body) && isRecord(body.error) ? body.error : null;
  const type = error && typeof error.type === "string" && /^[A-Z_]{1,64}$/.test(error.type) ? error.type : null;
  const requestId = error && typeof error.requestId === "string" && error.requestId.length <= 200 ? error.requestId : null;
  return { type, requestId };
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
  const { type, requestId } = errorInfo(payload);
  // 400 y 429 indican que Pey no creó el QR. 503 solo con su error documentado.
  if (status === 400 || status === 429 || (status >= 401 && status <= 404)
    || (status === 503 && (type === "SERVICE_UNAVAILABLE" || type === "FLAGS_UNAVAILABLE"))) {
    return { kind: "rejected", httpStatus: status, errorType: type ?? "http_" + status, requestId };
  }
  return { kind: "ambiguous", httpStatus: status, errorType: type ?? "http_" + status, requestId };
}

// Consulta de solo lectura del estado CoDi de una cuenta receptora ya registrada.
export async function getBankAccount(config: PeyClientConfig, id: string): Promise<BankAccountResult> {
  assertConfig(config);
  if (!peyUlid.test(id)) throw new PeyInputError("bankAccountId");
  let response: Response;
  try {
    response = await request(config, "/bank-account/" + id, { method: "GET" });
  } catch (error) {
    const timeout = isRecord(error) && (error.name === "TimeoutError" || error.name === "AbortError");
    return { kind: "error", httpStatus: null, errorType: timeout ? "timeout" : "network" };
  }
  const payload = await readJson(response).catch(() => undefined);
  if (response.status === 404) return { kind: "not_found" };
  if (response.status !== 200 || !isRecord(payload)) {
    return { kind: "error", httpStatus: response.status, errorType: errorInfo(payload).type ?? "http_" + response.status };
  }
  const status = payload.codiStatus;
  if (status !== "PENDING" && status !== "PROCESSING" && status !== "ACTIVE" && status !== "ERROR") {
    return { kind: "error", httpStatus: 200, errorType: "invalid_response" };
  }
  const clabe = typeof payload.clabe === "string" && /^\d{18}$/.test(payload.clabe) ? payload.clabe.slice(-4) : null;
  return { kind: "ok", codiStatus: status, alias: typeof payload.alias === "string" ? payload.alias.slice(0, 80) : null, clabeLast4: clabe };
}
