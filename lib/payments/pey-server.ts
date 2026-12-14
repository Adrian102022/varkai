import "server-only";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readPeyLiveConfig, type PeyConfigState } from "./pey-config";

type ConfigIssue = Extract<PeyConfigState, { enabled: false }>["reason"];
type ReceivingAccount = {
  credential_binding_id: string | null;
  receiving_mode: string;
  bank_account_id: string | null;
  credential_fingerprint: string | null;
  codi_status: string | null;
  live_enabled: boolean;
};

const configNotice: Record<ConfigIssue, string> = {
  provider: "Configura Pey como proveedor de cobros (PAYMENT_PROVIDER).",
  live_disabled: "Los cobros reales están apagados.",
  simulation_active: "Desactiva la simulación para usar cobros reales.",
  api_key: "Revisa la credencial del servidor PEY_API_KEY.",
  base_url: "Revisa la dirección del proveedor en PEY_API_BASE_URL.",
  receiving_mode: "Revisa la modalidad de cuenta en PEY_RECEIVING_ACCOUNT_MODE.",
  bank_account: "Revisa PEY_BANK_ACCOUNT_ID según la modalidad de cuenta.",
  pilot_business: "Configura el identificador del negocio piloto en PEY_PILOT_BUSINESS_ID.",
  webhook_secret: "Configura el secreto del webhook de Pey en el servidor.",
  expiration: "Revisa la vigencia del QR en PEY_QR_EXPIRATION_SECONDS.",
  max_amount: "Revisa el límite del piloto en PEY_PILOT_MAX_AMOUNT.",
};

type PeyCheckoutStatus = { available: true } | { available: false; notice: string };

const unavailable = "No se pudo consultar la autorización de CoDi. Vuelve a abrir Cobros.";

// Configuración secreta: solo servidor. Nunca usar NEXT_PUBLIC_ para estos valores.
export function peyLiveState() {
  return readPeyLiveConfig(process.env);
}

// La reserva SQL vuelve a validar la vinculación al generar el QR.
export async function readPeyCheckoutStatus(business: string): Promise<PeyCheckoutStatus> {
  const state = peyLiveState();
  if (!state.enabled) return { available: false, notice: configNotice[state.reason] };

  const { config } = state;
  const deploymentId = process.env.NEXT_DEPLOYMENT_ID;
  // Diagnóstico temporal de SSR. Solo admite el formato corto del ID de Amplify.
  console.info(JSON.stringify({
    event: "codi_pilot_ssr_diagnostic",
    pilotDefined: process.env.PEY_PILOT_BUSINESS_ID !== undefined,
    businessIdMatchesPilot: config.pilotBusinessId === business.toLowerCase(),
    businessIdFormatValid: isCustomerId(config.pilotBusinessId) && isCustomerId(business),
    ...(/^[a-z0-9]{10}$/.test(deploymentId ?? "") ? { deploymentId } : {}),
  }));
  if (config.pilotBusinessId !== business.toLowerCase()) {
    return { available: false, notice: "Este negocio queda fuera del piloto de CoDi." };
  }

  try {
    const admin = createSupabaseAdmin();
    if (!admin) return { available: false, notice: unavailable };
    const { data: account, error } = await admin.from("payment_receiving_accounts")
      .select("credential_binding_id, receiving_mode, bank_account_id, credential_fingerprint, codi_status, live_enabled")
      .eq("provider", "pey").eq("business_id", business).maybeSingle<ReceivingAccount>();
    if (error) return { available: false, notice: unavailable };
    if (!account?.live_enabled || !account.credential_binding_id) {
      return { available: false, notice: "Pide al propietario que autorice la cuenta receptora de este negocio para CoDi." };
    }
    if (account.receiving_mode !== config.receivingMode
      || account.bank_account_id !== config.bankAccountId) {
      return { available: false, notice: "La cuenta autorizada difiere de la configuración de Pey. Pide al propietario que revise la vinculación." };
    }
    const authorized = account.credential_fingerprint === config.fingerprint
      && (config.receivingMode !== "explicit" || account.codi_status === "ACTIVE");
    return authorized
      ? { available: true }
      : { available: false, notice: "Pide al propietario que vuelva a autorizar la cuenta receptora en VARK." };
  } catch {
    return { available: false, notice: unavailable };
  }
}
