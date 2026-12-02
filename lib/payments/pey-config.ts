// Lectura pura de la configuración del cobro real. Solo se importa desde código de servidor (pey-server.ts).
// Sin imports para poder probarlo con Node directamente. Mantener en sincronía con lib/integrations/pey/client.ts.
const peyOfficialBaseUrl = "https://api.pey.mx";
const peyUlid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;

type Env = Record<string, string | undefined>;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export type PeyLiveConfig = {
  apiKey: string;
  apiKeyId: string;
  bankAccountId: string;
  baseUrl: string;
  pilotBusinessId: string;
  expirationSeconds: number;
  maxAmount: string;
  timeoutMs: number;
};

export type PeyConfigState = { enabled: true; config: PeyLiveConfig } | { enabled: false; reason: string };

// Los pagos reales quedan apagados salvo activación explícita y configuración completa.
export function readPeyLiveConfig(env: Env): PeyConfigState {
  if (env.PAYMENT_PROVIDER !== "pey") return { enabled: false, reason: "provider" };
  if (env.PEY_LIVE_PAYMENTS_ENABLED !== "1") return { enabled: false, reason: "live_disabled" };
  // Una sesión de simulación nunca comparte proceso con pagos reales.
  if (env.VARK_VERIFY_LOCAL === "1") return { enabled: false, reason: "simulation_active" };
  const apiKey = env.PEY_API_KEY?.trim();
  const baseUrl = (env.PEY_API_BASE_URL?.trim() || peyOfficialBaseUrl).replace(/\/+$/, "");
  const apiKeyId = env.PEY_API_KEY_ID?.trim() ?? "";
  const bankAccountId = env.PEY_BANK_ACCOUNT_ID?.trim() ?? "";
  const pilotBusinessId = env.PEY_PILOT_BUSINESS_ID?.trim() ?? "";
  if (!apiKey || /\s/.test(apiKey)) return { enabled: false, reason: "api_key" };
  if (baseUrl !== peyOfficialBaseUrl) return { enabled: false, reason: "base_url" };
  if (!peyUlid.test(apiKeyId)) return { enabled: false, reason: "api_key_id" };
  if (!peyUlid.test(bankAccountId)) return { enabled: false, reason: "bank_account" };
  if (!uuid.test(pilotBusinessId)) return { enabled: false, reason: "pilot_business" };
  if (!env.PEY_WEBHOOK_SECRET?.trim()) return { enabled: false, reason: "webhook_secret" };
  const expirationSeconds = Number(env.PEY_QR_EXPIRATION_SECONDS ?? "900");
  if (!Number.isInteger(expirationSeconds) || expirationSeconds < 360 || expirationSeconds > 3600) {
    return { enabled: false, reason: "expiration" };
  }
  const maxAmount = env.PEY_PILOT_MAX_AMOUNT?.trim() || "50.00";
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(maxAmount) || Number(maxAmount) <= 0) return { enabled: false, reason: "max_amount" };
  return {
    enabled: true,
    config: {
      apiKey, apiKeyId, bankAccountId, baseUrl, pilotBusinessId: pilotBusinessId.toLowerCase(), expirationSeconds,
      maxAmount, timeoutMs: 10_000,
    },
  };
}
