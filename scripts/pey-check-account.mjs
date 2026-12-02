// Consulta de solo lectura: estado CoDi de la cuenta receptora registrada en Pey.
// Uso: node --env-file=.env.local scripts/pey-check-account.mjs
// No registra cuentas, no crea QR y no imprime credenciales.
const ulid = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const apiKey = process.env.PEY_API_KEY?.trim();
const account = process.env.PEY_BANK_ACCOUNT_ID?.trim();
const base = (process.env.PEY_API_BASE_URL?.trim() || "https://api.pey.mx").replace(/\/+$/, "");
if (base !== "https://api.pey.mx") { console.error("PEY_API_BASE_URL debe ser https://api.pey.mx"); process.exit(1); }
if (!apiKey || !account || !ulid.test(account)) {
  console.error("Faltan PEY_API_KEY o PEY_BANK_ACCOUNT_ID (ULID). No se hizo ninguna consulta.");
  process.exit(2);
}
let response;
try {
  response = await fetch(base + "/bank-account/" + account, {
    method: "GET", redirect: "error", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: "Bearer " + apiKey, Accept: "application/json" },
  });
} catch (error) {
  console.error("Pey no respondió:", error?.name === "TimeoutError" ? "timeout" : "error de red");
  process.exit(3);
}
const body = await response.json().catch(() => null);
if (response.status === 404) { console.error("Pey no encontró la cuenta para esta API key (BANK_ACCOUNT_NOT_FOUND)."); process.exit(4); }
if (response.status !== 200 || !body) { console.error("Pey respondió", response.status, body?.error?.type ?? ""); process.exit(5); }
const clabe = typeof body.clabe === "string" ? "…" + body.clabe.slice(-4) : "—";
console.log(JSON.stringify({ cuenta: "…" + account.slice(-6), codiStatus: body.codiStatus, clabe, entidad: body.entity ?? null,
  error: body.codiStatus === "ERROR" ? body.errorMessage ?? null : null }));
process.exit(body.codiStatus === "ACTIVE" ? 0 : 6);
