// Vincula una cuenta receptora con un negocio en Supabase Local.
// Uso: node --env-file=.env.local scripts/pey-authorize-local.mjs <negocio-uuid> <propietario-uuid> --confirm-portal-binding [--live]
// Sin --live la cuenta queda vinculada pero sin cobros reales. No registra cuentas en Pey.
import { createClient } from "@supabase/supabase-js";
import { checkPeyAuthentication, getBankAccount } from "../lib/integrations/pey/client.ts";
import { readPeyLiveConfig } from "../lib/payments/pey-config.ts";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const [business, owner, ...flags] = process.argv.slice(2);
const live = flags.includes("--live");
const portalConfirmed = flags.includes("--confirm-portal-binding");
const env = process.env;
if (env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Solo se permite contra Supabase Local (http://127.0.0.1:54321)."); process.exit(1);
}
if (!uuid.test(business ?? "") || !uuid.test(owner ?? "")
  || new Set(flags).size !== flags.length || flags.some(flag => flag !== "--live" && flag !== "--confirm-portal-binding")
  || !portalConfirmed) {
  console.error("Indica los UUID del negocio y su propietario. Coteja la cuenta CoDi activa y el webhook de la misma clave en Pey antes de usar --confirm-portal-binding.");
  process.exit(1);
}
const state = readPeyLiveConfig({ ...env, PEY_LIVE_PAYMENTS_ENABLED: "1" });
if (!state.enabled) {
  console.error("Configuración de CoDi incompleta (" + state.reason + ")."); process.exit(2);
}
const config = state.config;
if (business.toLowerCase() !== config.pilotBusinessId) {
  console.error("La vinculación se limita a PEY_PILOT_BUSINESS_ID."); process.exit(1);
}
const mode = config.receivingMode;
const account = config.bankAccountId;
let codiStatus = null;
if (mode === "explicit") {
  const result = await getBankAccount(config, config.bankAccountId);
  if (result.kind !== "ok") {
    console.error("No se pudo confirmar la cuenta en Pey", result.httpStatus ?? "sin respuesta"); process.exit(3);
  }
  codiStatus = result.codiStatus;
  if (codiStatus !== "ACTIVE") {
    console.error("La cuenta está", codiStatus, "y no puede recibir CoDi."); process.exit(4);
  }
} else {
  const result = await checkPeyAuthentication(config);
  if (result.kind !== "authenticated") {
    console.error("Pey no autenticó la API key", result.httpStatus ?? "sin respuesta"); process.exit(3);
  }
}
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(10_000) }) },
});
const { error } = await admin.rpc("authorize_pey_credentials", {
  p_business: business, p_actor: owner, p_mode: mode, p_bank_account: account, p_codi_status: codiStatus,
  p_fingerprint: config.fingerprint, p_confirmed_in_portal: portalConfirmed, p_live: live,
});
if (error) {
  console.error(error.code === "PT409" ? "La cuenta ya pertenece a otro negocio." : error.code === "23505" ? "La clave ya está vinculada a otro negocio o hay otro piloto activo."
    : error.code === "42501" ? "El usuario no es propietario del negocio." : "No se pudo vincular la cuenta (" + (error.code ?? "?") + ").");
  process.exit(5);
}
console.log(JSON.stringify({ negocio: business, modalidad: mode, cobrosReales: live,
  ...(mode === "explicit" ? { cuenta: "…" + account.slice(-6), codiStatus } : { asociacion: "confirmada_en_portal" }),
}));
