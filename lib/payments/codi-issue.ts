import "server-only";

import type { CheckoutDraft } from "@/lib/ai/contracts";
import { createLocalRequest } from "./actions";
import { buildCoDiFormDataFromDraft } from "./codi-draft";
import { createPeyRequest } from "./pey-actions";
import { localSimulationAvailable } from "./providers";

export { buildCoDiFormDataFromDraft };

export async function issueCodiQrForConfirmedDraft(
  business: string,
  offerId: string,
  draft: CheckoutDraft,
): Promise<{ href?: string; error?: string; qrStatus?: string }> {
  const form = buildCoDiFormDataFromDraft(offerId, draft);
  if (await localSimulationAvailable()) {
    return createLocalRequest(business, {}, form);
  }
  return createPeyRequest(business, {}, form);
}
