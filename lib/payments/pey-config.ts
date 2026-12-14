// Configuración del cobro real. Solo se importa desde código de servidor.
import { createHash } from "node:crypto";
import { Webhook } from "standardwebhooks";
import { peyAmount, peyBearerToken, peyOfficialBaseUrl, peyUlid, type PeyClientConfig } from "../integrations/pey/client.ts";

type Env = Record<string, string | undefined>;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type PeyLiveConfig = {
  apiKey: string;
  fingerprint: string;
  baseUrl: string;
  pilotBusinessId: string;
  expirationSeconds: number;
  maxAmount: string;
  timeoutMs: number;
} & ({ receivingMode: "explicit"; bankAccountId: string }
  | { receivingMode: "api_key_default"; bankAccountId: null });

export function readPeyCredentials(env: Env): { client: PeyClientConfig; fingerprint: string }
  | { reason: "api_key" | "base_url" | "webhook_secret" } {
  const apiKey = env.PEY_API_KEY?.trim();
  if (!apiKey || !peyBearerToken.test(apiKey)) return { reason: "api_key" };
  const baseUrl = (env.PEY_API_BASE_URL?.trim() || peyOfficialBaseUrl).replace(/\/+$/, "");
  if (baseUrl !== peyOfficialBaseUrl) return { reason: "base_url" };
  const secret = env.PEY_WEBHOOK_SECRET?.trim();
  if (!secret) return { reason: "webhook_secret" };
  try { new Webhook(secret); } catch { return { reason: "webhook_secret" }; }
  const fingerprint = createHash("sha256").update(JSON.stringify([apiKey, secret])).digest("hex");
  return { client: { apiKey, baseUrl, timeoutMs: 10_000 }, fingerprint };
}

type PeyConfigIssue = "provider" | "live_disabled" | "simulation_active" | "api_key" | "base_url"
  | "receiving_mode" | "bank_account" | "pilot_business" | "webhook_secret" | "expiration" | "max_amount";

export type PeyConfigState = { enabled: true; config: PeyLiveConfig } | { enabled: false; reason: PeyConfigIssue };

// Los pagos reales quedan apagados salvo activación explícita y configuración completa.
export function readPeyLiveConfig(env: Env): PeyConfigState {
  if (env.PAYMENT_PROVIDER !== "pey") return { enabled: false, reason: "provider" };
  if (env.PEY_LIVE_PAYMENTS_ENABLED !== "1") return { enabled: false, reason: "live_disabled" };
  // Una sesión de simulación nunca comparte proceso con pagos reales.
  if (env.VARK_VERIFY_LOCAL === "1") return { enabled: false, reason: "simulation_active" };
  const credentials = readPeyCredentials(env);
  if ("reason" in credentials) return { enabled: false, reason: credentials.reason };
  const bankAccountId = env.PEY_BANK_ACCOUNT_ID?.trim() ?? "";
  const receivingMode = env.PEY_RECEIVING_ACCOUNT_MODE?.trim() || "explicit";
  const pilotBusinessId = env.PEY_PILOT_BUSINESS_ID?.trim() ?? "";
  if (receivingMode !== "explicit" && receivingMode !== "api_key_default") return { enabled: false, reason: "receiving_mode" };
  if (receivingMode === "explicit" ? !peyUlid.test(bankAccountId) : Boolean(bankAccountId)) {
    return { enabled: false, reason: "bank_account" };
  }
  if (!uuid.test(pilotBusinessId)) return { enabled: false, reason: "pilot_business" };
  const expirationSeconds = Number(env.PEY_QR_EXPIRATION_SECONDS?.trim() || "360");
  if (expirationSeconds !== 360) {
    return { enabled: false, reason: "expiration" };
  }
  const configuredMax = peyAmount((env.PEY_PILOT_MAX_AMOUNT ?? "0.01").trim());
  // Mantener esta barrera alineada con la reserva SQL del piloto.
  if (configuredMax === null || configuredMax > 1000) return { enabled: false, reason: "max_amount" };
  const maxAmount = configuredMax.toFixed(2);
  return {
    enabled: true,
    config: {
      ...credentials.client, fingerprint: credentials.fingerprint, pilotBusinessId: pilotBusinessId.toLowerCase(), expirationSeconds,
      ...(receivingMode === "explicit" ? { receivingMode, bankAccountId } : { receivingMode, bankAccountId: null }),
      maxAmount,
    },
  };
}
