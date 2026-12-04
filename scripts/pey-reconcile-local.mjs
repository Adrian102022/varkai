import { setTimeout } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { readCodiQrReconciliation } from "../lib/integrations/pey/client.ts";
import { readPeyCredentials } from "../lib/payments/pey-config.ts";

const [sinceFlag, sinceInput, modeFlag, requestInput, ...extra] = process.argv.slice(2);
const since = new Date(sinceInput ?? "");
const watch = modeFlag === "--watch";
const request = modeFlag === "--request" ? requestInput : undefined;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
if (sinceFlag !== "--since" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(sinceInput ?? "")
  || !Number.isFinite(since.getTime()) || (modeFlag === "--request" ? !uuid.test(request ?? "")
    : (modeFlag !== undefined && !watch) || requestInput !== undefined) || extra.length) {
  console.error("Uso: node --env-file=.env.local scripts/pey-reconcile-local.mjs --since <fecha-ISO-con-zona> [--watch | --request <uuid>]");
  process.exit(1);
}

const env = process.env;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const business = env.PEY_PILOT_BUSINESS_ID?.trim();
const credentials = readPeyCredentials(env);
if (env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" || !serviceKey
  || env.PAYMENT_PROVIDER !== "pey" || env.VARK_VERIFY_LOCAL === "1"
  || !business || !uuid.test(business)
  || "reason" in credentials) {
  console.error("Configura Supabase Local, Pey y el negocio piloto con la simulación apagada.");
  process.exit(1);
}

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(8000) }) },
});
const scope = { p_business: business, p_fingerprint: credentials.fingerprint };
const signal = new AbortController();
process.once("SIGINT", () => signal.abort());
process.once("SIGTERM", () => signal.abort());

async function runBatch() {
  for (let index = 0; index < (request ? 1 : 10); index++) {
    if (signal.signal.aborted) break;
    const claim = await admin.rpc("claim_pey_qr_reconciliation", {
      ...scope, p_since: since.toISOString(), p_request: request ?? null,
    }).maybeSingle();
    if (claim.error) throw new Error("claim_failed");
    const candidate = claim.data;
    if (!candidate) {
      if (request) console.log(JSON.stringify({ time: new Date().toISOString(), request, outcome: "no_eligible_request" }));
      break;
    }
    const result = await readCodiQrReconciliation(credentials.client, candidate.qr_id);
    const reason = result.p_error;
    const finished = await admin.rpc("complete_pey_qr_reconciliation", {
      ...scope,
      p_lease: candidate.lease_id,
      p_request: candidate.request_id, p_qr: candidate.qr_id, p_reference: candidate.reference,
      ...result,
    });
    console.log(JSON.stringify({
      time: new Date().toISOString(), request: candidate.request_id,
      outcome: finished.error ? "database_error" : finished.data, reason: finished.error?.code ?? reason,
    }));
    if (finished.error || finished.data === "lease_expired") throw new Error("finish_failed");
    if (reason === "http_429" || reason === "http_401" || reason === "http_403") break;
  }
}

do {
  try {
    await runBatch();
  } catch {
    console.error(JSON.stringify({ time: new Date().toISOString(), outcome: "batch_failed" }));
    if (!watch) process.exitCode = 1;
  }
  if (!watch || signal.signal.aborted) break;
  await setTimeout(60_000, undefined, { signal: signal.signal }).catch(() => {});
} while (!signal.signal.aborted);
