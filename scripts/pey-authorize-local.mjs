// Vincula la cuenta receptora de Pey con UN negocio en Supabase Local, tras confirmar codiStatus ACTIVE (solo lectura).
// Uso: node --env-file=.env.local scripts/pey-authorize-local.mjs <negocio-uuid> <propietario-uuid> [--live]
// Sin --live la cuenta queda vinculada pero sin cobros reales. No registra cuentas en Pey.
import { createClient } from "@supabase/supabase-js";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ulid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const [business, owner, flag] = process.argv.slice(2);
const live = flag === "--live";
const env = process.env;
if (env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" || !env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Solo se permite contra Supabase Local (http://127.0.0.1:54321)."); process.exit(1);
}
if (!uuid.test(business ?? "") || !uuid.test(owner ?? "") || (flag && !live)) {
  console.error("Indica el UUID del negocio, el UUID del propietario y, opcionalmente, --live."); process.exit(1);
}
if (live && business.toLowerCase() !== env.PEY_PILOT_BUSINESS_ID?.trim().toLowerCase()) {
  console.error("--live solo se permite para PEY_PILOT_BUSINESS_ID."); process.exit(1);
}
const apiKey = env.PEY_API_KEY?.trim();
const apiKeyId = env.PEY_API_KEY_ID?.trim();
const account = env.PEY_BANK_ACCOUNT_ID?.trim();
if (!apiKey || !ulid.test(apiKeyId ?? "") || !ulid.test(account ?? "")) {
  console.error("Faltan PEY_API_KEY, PEY_API_KEY_ID o PEY_BANK_ACCOUNT_ID."); process.exit(2);
}
const response = await fetch("https://api.pey.mx/bank-account/" + account, {
  method: "GET", redirect: "error", signal: AbortSignal.timeout(10_000),
  headers: { Authorization: "Bearer " + apiKey, Accept: "application/json" },
}).catch(() => null);
const body = response ? await response.json().catch(() => null) : null;
if (!response || response.status !== 200 || !["PENDING", "PROCESSING", "ACTIVE", "ERROR"].includes(body?.codiStatus)) {
  console.error("No se pudo confirmar la cuenta en Pey", response?.status ?? "sin respuesta"); process.exit(3);
}
if (live && body.codiStatus !== "ACTIVE") { console.error("La cuenta está", body.codiStatus, "y no puede recibir CoDi."); process.exit(4); }
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(10_000) }) },
});
const { error } = await admin.rpc("authorize_pey_account", {
  p_business: business, p_actor: owner, p_api_key: apiKeyId, p_bank_account: account, p_codi_status: body.codiStatus, p_live: live,
});
if (error) {
  console.error(error.code === "PT409" ? "La cuenta ya pertenece a otro negocio." : error.code === "23505" ? "Otro negocio ya tiene cobros reales activos."
    : error.code === "42501" ? "El usuario no es propietario del negocio." : "No se pudo vincular la cuenta (" + (error.code ?? "?") + ").");
  process.exit(5);
}
console.log(JSON.stringify({ negocio: business, cuenta: "…" + account.slice(-6), codiStatus: body.codiStatus, cobrosReales: live }));
