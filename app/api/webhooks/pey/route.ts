import { Webhook } from "standardwebhooks";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { parsePaymentEvent } from "@/lib/integrations/pey/payment-event";
import { reconcileAuthenticatedPey } from "@/lib/payments/pey";

export const runtime = "nodejs";

const maxBodyBytes = 64 * 1024;

async function readRawBody(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return null;
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel().catch(() => {});
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

function reject(status: number, error: string) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const id = request.headers.get("webhook-id");
  const timestamp = request.headers.get("webhook-timestamp");
  const signature = request.headers.get("webhook-signature");
  if (!id || !/^[\x21-\x2b\x2d-\x7e]{1,200}$/.test(id) || !timestamp || !/^\d{1,12}$/.test(timestamp) || !signature) {
    return reject(400, "invalid_headers");
  }

  const secret = process.env.PEY_WEBHOOK_SECRET?.trim();
  if (!secret) return reject(503, "webhook_unavailable");
  let verifier: Webhook;
  try {
    verifier = new Webhook(secret);
  } catch {
    return reject(503, "webhook_unavailable");
  }

  let body: Uint8Array | null;
  try {
    body = await readRawBody(request);
  } catch {
    return reject(400, "invalid_body");
  }
  if (!body) return reject(413, "body_too_large");

  try {
    verifier.verify(body, { "webhook-id": id, "webhook-timestamp": timestamp, "webhook-signature": signature }, { jsonParse: false });
  } catch {
    return reject(401, "invalid_signature");
  }

  const result = parsePaymentEvent(body);
  if (result.kind !== "payment") {
    if (result.kind === "ignored") return new Response(null, { status: 204 });
    console.warn(`[pey] Webhook firmado rechazado field=${result.field} delivery=${id}`);
    return reject(400, "invalid_payload");
  }

  try {
    const admin = createSupabaseAdmin();
    if (!admin) return reject(503, "webhook_unavailable");

    const { data, error } = await reconcileAuthenticatedPey(admin, id, result.event);
    if (!error && data === "identity_mismatch") return reject(400, "identity_mismatch");
    if (!error && data === "verification_unavailable") return reject(503, "verification_unavailable");
    if (error || (data !== "queued" && data !== "duplicate")) return reject(503, "persistence_unavailable");
    return Response.json({ status: data });
  } catch {
    return reject(503, "persistence_unavailable");
  }
}
