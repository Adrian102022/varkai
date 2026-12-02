import "server-only";
import { headers } from "next/headers";
import { hasLocalPaymentOrigin } from "./presentation";

export interface PaymentCoordinate {
  provider: "local" | "pey";
  reference: string;
  key: string;
  external: string;
  recipient: string;
  expiresAt: string;
}

export interface PaymentProvider {
  prepare(requestId: string): Promise<PaymentCoordinate>;
}

// La simulación y los pagos reales nunca se activan en el mismo proceso.
export function localVerifyEnabled() {
  return process.env.NODE_ENV === "development" && process.env.VARK_VERIFY_LOCAL === "1"
    && process.env.PAYMENT_PROVIDER !== "pey" && process.env.PEY_LIVE_PAYMENTS_ENABLED !== "1"
    && !process.env.VARK_DEV_TUNNEL_HOST?.trim()
    && process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321";
}

export async function isLoopbackRequest() {
  return hasLocalPaymentOrigin(await headers());
}

export async function localSimulationAvailable() {
  return localVerifyEnabled() && await isLoopbackRequest();
}

export const localProvider: PaymentProvider = {
  async prepare(requestId) {
    if (!localVerifyEnabled()) throw new Error("Simulación deshabilitada");
    return {
      provider: "local", reference: "LOCAL-" + requestId, key: "local-fixture",
      external: requestId, recipient: "cuenta-ficticia-vark",
      expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    };
  },
};
