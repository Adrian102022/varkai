import "server-only";

import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { checkoutUrl, toCents } from "@/lib/domain/checkout/rules";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { createCodiQr, PeyInputError, peyConcept, type CreateQrResult } from "@/lib/integrations/pey/client";
import { parseVerifyForm } from "./form";
import { parsePayPresentation } from "./presentation";
import { peyLiveState } from "./pey-server";

type Reservation = {
  request_id: string; claimed: boolean; status: string; num_ref: string; amount: string; concept: string; expiration_seconds: number;
};

const unavailable = "Los cobros CoDi reales no están habilitados para este negocio.";

// Genera un QR CoDi real. Pey solo se contacta una vez por solicitud; PostgreSQL reserva la llamada antes.
export async function createPeyRequest(business: string, _state: { error?: string; href?: string }, form: FormData) {
  const live = peyLiveState();
  if (!live.enabled || !isCustomerId(business) || live.config.pilotBusinessId !== business.toLowerCase()) return { error: unavailable };
  const { config } = live;
  const { supabase, user } = await requireWorkspaceUser("/app/cobros");
  const memberships = await readMemberships(supabase, user.id);
  const active = memberships.data ? resolveActiveMembership(memberships.data, business) : undefined;
  if (!active) return { error: "No pudimos confirmar el acceso al negocio." };
  const presentation = parsePayPresentation(form);
  if ("error" in presentation || presentation.data.channel !== "qr") return { error: "Revisa la modalidad y el concepto del cobro CoDi." };
  const parsed = parseVerifyForm(form);
  if ("error" in parsed) return { error: parsed.error };
  const { request, items, client, debt, debtAmount, notes, totalCents } = parsed.data;
  const maxCents = toCents(config.maxAmount);
  if (maxCents === null || totalCents <= BigInt(0) || totalCents > maxCents) {
    return { error: "Durante el piloto, cada cobro CoDi admite hasta $" + config.maxAmount + " MXN." };
  }
  const admin = createSupabaseAdmin();
  if (!admin) return { error: unavailable };

  const concept = peyConcept(presentation.data.concept);
  if (presentation.data.concept && !concept) return { error: "Escribe un concepto con letras o números para el QR CoDi." };
  const reserved = await admin.rpc("begin_pey_qr_with_credentials", {
    p_business: business, p_actor: user.id, p_key: request, p_items: items, p_client: client || null,
    p_debt: debt || null, p_debt_amount: debtAmount, p_notes: notes || null,
    p_bank_account: config.bankAccountId, p_concept: concept, p_expiration: config.expirationSeconds,
    p_max_amount: config.maxAmount,
    p_mode: config.receivingMode,
    p_fingerprint: config.fingerprint,
  }).single<Reservation>();
  if (reserved.error?.code === "PT409") return { error: "Revisa el saldo o la solicitud anterior en el historial." };
  if (reserved.error?.code === "PT422") return { error: "Durante el piloto, cada cobro CoDi admite hasta $" + config.maxAmount + " MXN." };
  if (reserved.error?.code === "42501") return { error: "La cuenta receptora de este negocio no está autorizada para CoDi." };
  const reservation = reserved.data;
  if (reserved.error || !reservation || !isCustomerId(reservation.request_id)) {
    return { error: "No pudimos crear la solicitud. Verifica los datos e intenta de nuevo." };
  }
  const href = checkoutUrl(business, { pago: reservation.request_id });
  // Un reintento del mismo formulario nunca vuelve a llamar a Pey.
  if (!reservation.claimed) return { href, qrStatus: reservation.status };

  let result: CreateQrResult;
  try {
    result = await createCodiQr({ apiKey: config.apiKey, baseUrl: config.baseUrl, timeoutMs: config.timeoutMs }, {
      amount: reservation.amount, concept: reservation.concept, expiration: reservation.expiration_seconds,
      numRef: reservation.num_ref, bankAccountId: config.bankAccountId ?? undefined,
      metadata: { varkRequest: reservation.request_id },
    });
  } catch (error) {
    // Validación previa al envío: la solicitud no salió del servidor.
    result = { kind: "rejected", httpStatus: null, errorType: error instanceof PeyInputError ? "invalid_input" : "client_error", requestId: null };
  }

  const finish = {
    p_request: reservation.request_id,
    p_status: result.kind === "created" ? "created" : result.kind === "rejected" ? "failed" : "ambiguous",
    p_codi_qr_id: result.kind === "created" ? result.codiQrId : null,
    p_qr_string: result.kind === "created" ? result.qrString : null,
    p_qr_image: result.kind === "created" ? result.qrImage : null,
    p_http_status: result.httpStatus,
    p_error_type: result.kind === "created" ? null : result.errorType,
    p_provider_request: result.kind === "created" ? null : result.requestId,
  };
  // Reintentar el guardado es seguro: la función no sobrescribe un resultado previo.
  for (let attempt = 0; attempt < 2; attempt++) {
    const saved = await admin.rpc("finish_pey_qr", finish);
    if (!saved.error) return { href, qrStatus: finish.p_status };
  }
  // El intento queda en "started" y la pantalla lo presenta para revisión. Sin secretos en el log.
  console.error("[pey] No se guardó el resultado del QR", { request: reservation.request_id, outcome: result.kind });
  return { href, qrStatus: finish.p_status };
}
