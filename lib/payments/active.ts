import "server-only";
import type { createClient } from "@/lib/db/supabase/server";
import { queryActivePaymentSnapshot } from "./active-rules";
import { readPayQrImage } from "./qr-image";

type Client = Awaited<ReturnType<typeof createClient>>;

export function readActivePaymentSnapshot(supabase: Client, business: string, includeLocal: boolean, now = Date.now()) {
  return queryActivePaymentSnapshot(supabase, business, includeLocal, now, readPayQrImage);
}
