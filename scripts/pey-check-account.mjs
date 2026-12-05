// Uso: node --env-file=.env.local scripts/pey-check-account.mjs
import { checkPeyAuthentication, getBankAccount, PeyInputError, peyOfficialBaseUrl, peyUlid } from "../lib/integrations/pey/client.ts";

const apiKey = process.env.PEY_API_KEY?.trim() ?? "";
const bankAccountId = process.env.PEY_BANK_ACCOUNT_ID?.trim() ?? "";
const baseUrl = (process.env.PEY_API_BASE_URL?.trim() || peyOfficialBaseUrl).replace(/\/+$/, "");
const config = { apiKey, baseUrl, timeoutMs: 10_000 };

async function main() {
  let auth;
  try {
    auth = await checkPeyAuthentication(config);
  } catch (error) {
    const reason = error instanceof PeyInputError ? error.message : "client_error";
    console.error(JSON.stringify({ authentication: "not_attempted", reason }));
    return 2;
  }

  console.log(JSON.stringify({ endpoint: "GET /transaction/api-key", ...auth }));
  if (auth.kind !== "authenticated") return 3;
  if (!bankAccountId) {
    console.log(JSON.stringify({ account: "not_checked", reason: "bank_account_id_unset" }));
    return 0;
  }
  if (!peyUlid.test(bankAccountId)) {
    console.error(JSON.stringify({ account: "not_checked", reason: "bank_account_id_invalid" }));
    return 2;
  }

  const { kind, httpStatus, requestId, elapsedMs, ...result } = await getBankAccount(config, bankAccountId);
  const endpoint = "GET /bank-account/{id}";
  const details = "codiStatus" in result ? { codiStatus: result.codiStatus } : result;
  console.log(JSON.stringify({ endpoint, kind, httpStatus, requestId, elapsedMs, ...details }));
  if (kind === "not_found") return 4;
  if (kind === "error") return 5;
  return details.codiStatus === "ACTIVE" ? 0 : 6;
}

process.exitCode = await main();
