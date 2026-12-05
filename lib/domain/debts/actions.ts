"use server";

import { revalidatePath } from "next/cache";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { isCustomerId, normalizeCustomerText } from "@/lib/domain/customers/rules";
import { debtUrl, exactAmount, paymentMethods, textValue, validDueDate } from "./rules";
import { serviceUnavailable } from "@/lib/resilience/connection";

type ActionState = { error?: string; href?: string; uncertain?: boolean };

async function authorize(businessId: string) {
  const { supabase, user } = await requireWorkspaceUser("/app/adeudos");
  const { data, error } = await readMemberships(supabase, user.id);
  const active = data && isCustomerId(businessId) ? resolveActiveMembership(data, businessId) : undefined;
  return { supabase, active, error };
}

function refresh() {
  for (const path of ["/app", "/app/clientes", "/app/adeudos", "/app/acuerdos"]) revalidatePath(path);
}

export async function createDebt(businessId: string, _state: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, active, error } = await authorize(businessId);
  if (error || !active) return { error: "No pudimos confirmar el acceso a este negocio." };
  const clientId = textValue(form, "client");
  const concept = normalizeCustomerText(textValue(form, "concept"));
  const description = textValue(form, "description");
  const amount = exactAmount(textValue(form, "amount"));
  const dueDate = textValue(form, "due_date");
  if (!isCustomerId(clientId)) return { error: "Selecciona un cliente del negocio." };
  if (!concept || [...concept].length > 120 || [...description].length > 500) return { error: "Escribe un concepto de hasta 120 caracteres y una descripción de hasta 500." };
  if (!amount) return { error: "Captura un importe mayor a cero con hasta dos decimales." };
  if (!validDueDate(dueDate)) return { error: "Selecciona una fecha de vencimiento válida." };
  const customer = await supabase.from("customers").select("id").eq("business_id", active.business.id).eq("id", clientId).maybeSingle();
  if (customer.error || !customer.data) return { error: "El cliente ya no está disponible en este negocio." };
  const saved = await supabase.from("debts").insert({
    business_id: active.business.id, client_id: clientId, concept, description: description || null,
    original_amount: amount, due_date: dueDate,
  }).select("id").single();
  if (saved.error) return { error: "No pudimos comprobar si se guardó el adeudo.", uncertain: serviceUnavailable(saved.error) || !saved.error.code };
  refresh();
  return { href: debtUrl(active.business.id, { folio: saved.data.id, resultado: "creado" }) };
}

export async function addDebtPayment(
  businessId: string, debtId: string, _state: ActionState, form: FormData,
): Promise<ActionState> {
  const { supabase, active, error } = await authorize(businessId);
  const requestId = textValue(form, "request");
  if (error || !active || !isCustomerId(debtId) || !isCustomerId(requestId)) return { error: "El adeudo no está disponible para tu cuenta." };
  const amount = exactAmount(textValue(form, "amount"));
  const method = textValue(form, "method");
  const reference = textValue(form, "reference");
  const notes = textValue(form, "notes");
  if (!amount) return { error: "Captura un importe mayor a cero con hasta dos decimales." };
  if (!Object.hasOwn(paymentMethods, method)) return { error: "Selecciona un método de pago válido." };
  if ([...reference].length > 160 || [...notes].length > 500) return { error: "Usa hasta 160 caracteres en la referencia y 500 en las notas." };
  const { error: saveError } = await supabase.rpc("register_debt_payment", {
    p_business_id: active.business.id, p_debt_id: debtId, p_request_id: requestId,
    p_amount: amount, p_method: method, p_reference: reference || null, p_notes: notes || null,
  });
  if (saveError?.code === "PT409") return { error: "El importe supera el saldo disponible o el adeudo ya está liquidado. Actualiza la ficha." };
  if (saveError?.code === "42501") return { error: "El adeudo no está disponible para tu cuenta." };
  if (saveError?.code === "23505") return { error: "Esta solicitud ya se usó. Actualiza la ficha antes de capturar otro abono." };
  if (saveError) return { error: "No pudimos comprobar si se registró el abono.", uncertain: serviceUnavailable(saveError) || !saveError.code };
  refresh();
  return { href: debtUrl(active.business.id, { folio: debtId, resultado: "abono" }) };
}
