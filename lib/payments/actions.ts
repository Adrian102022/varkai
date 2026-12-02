"use server";

import { createHmac } from "node:crypto";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { parseVerifyForm } from "./form";
import { parsePayPresentation } from "./presentation";
import { localProvider, localSimulationAvailable } from "./providers";

export async function createLocalRequest(business: string, _state: { error?: string; href?: string }, form: FormData) {
  // La simulación solo responde en desarrollo, con Supabase Local y desde loopback (nunca a través de ngrok).
  if (!await localSimulationAvailable()) return { error: "La simulación está deshabilitada." };
  const { supabase, user } = await requireWorkspaceUser("/app/cobros");
  const memberships = await readMemberships(supabase, user.id);
  if (!memberships.data || !isCustomerId(business) || !resolveActiveMembership(memberships.data, business)) {
    return { error: "No pudimos confirmar el acceso al negocio." };
  }
  const presentation = parsePayPresentation(form);
  if ("error" in presentation) return { error: presentation.error };
  const parsed = parseVerifyForm(form);
  if ("error" in parsed) return { error: parsed.error };
  const { request, items, client, debt, debtAmount, notes } = parsed.data;
  const admin = createSupabaseAdmin();
  const signingKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!admin || !signingKey) return { error: "La configuración de prueba local está incompleta." };
  const { channel, concept, phone } = presentation.data;
  const fingerprint = phone ? createHmac("sha256", signingKey).update(business + "/" + request + "/" + phone).digest("hex") : null;
  const provider = await localProvider.prepare(request);
  const { data, error } = await admin.rpc("create_local_pay_request", {
    p_business: business, p_actor: user.id, p_key: request, p_items: items, p_client: client || null,
    p_debt: debt || null, p_debt_amount: debtAmount, p_notes: notes || null,
    p_reference: provider.reference, p_provider_key: provider.key, p_external: provider.external,
    p_recipient: provider.recipient, p_expires: provider.expiresAt,
    p_channel: channel, p_concept: concept, p_phone_last_four: phone?.slice(-4) ?? null, p_phone_fingerprint: fingerprint,
  });
  if (error?.code === "PT409") return { error: "Revisa el saldo o la solicitud anterior en el historial." };
  if (error || !isCustomerId(data)) return { error: "No pudimos crear la solicitud. Verifica los datos e intenta de nuevo." };
  return { href: checkoutUrl(business, { pago: data }) };
}
