import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const endpoint = "http://127.0.0.1:54321";
const request = process.argv[2];
const transaction = process.argv[3] ?? randomUUID();
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
if (process.env.NODE_ENV !== "development" || process.env.VARK_VERIFY_LOCAL !== "1"
  || process.env.PAYMENT_PROVIDER === "pey" || process.env.PEY_LIVE_PAYMENTS_ENABLED === "1"
  || process.env.VARK_DEV_TUNNEL_HOST?.trim()
  || process.env.NEXT_PUBLIC_SUPABASE_URL !== endpoint || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.error("La simulación requiere Supabase Local y configuración exclusiva de desarrollo.");
  process.exit(1);
}
if (!uuid.test(request ?? "") || !uuid.test(transaction)) {
  console.error("Indica el folio local y, opcionalmente, un UUID de transacción para repetir la entrega.");
  process.exit(1);
}
const admin = createClient(endpoint, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(10_000) }) },
});
const { data, error } = await admin.rpc("ingest_verify_local", {
  p_request: request, p_delivery: "local-" + randomUUID(), p_transaction: "local-" + transaction,
});
if (error || !["confirmed", "duplicate", "review"].includes(data)) {
  console.error("No se pudo procesar el folio de simulación local.");
  process.exit(1);
}
console.log("Simulación local", data, "transacción", transaction);
