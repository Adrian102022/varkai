"use server";

import { revalidatePath } from "next/cache";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { isCustomerId } from "../customers/rules";
import { textValue } from "../debts/rules";
import { checkoutUrl, prepareCheckout } from "./rules";
import { recordCheckout } from "./store";
import { serviceUnavailable } from "@/lib/resilience/connection";

export async function submitCheckout(businessId: string, form: FormData) {
  const { supabase, user } = await requireWorkspaceUser("/app/cobros");
  const membership = await readMemberships(supabase, user.id);
  if (!membership.data || !isCustomerId(businessId) || !resolveActiveMembership(membership.data, businessId)) {
    return { error: "No pudimos confirmar el acceso a este negocio." };
  }

  const requestId = textValue(form, "request");
  const serialized = textValue(form, "items");
  if (!isCustomerId(requestId) || serialized.length > 24_000) return { error: "Revisa los conceptos y vuelve a confirmar." };
  let items: unknown;
  try {
    items = JSON.parse(serialized);
  } catch {
    return { error: "Revisa los conceptos y vuelve a confirmar." };
  }
  const { data, error } = prepareCheckout({
    modality: textValue(form, "modality"), items, clientId: textValue(form, "client"),
    dueDate: textValue(form, "due_date"), received: textValue(form, "received"), notes: textValue(form, "notes"),
  });
  if (!data) return { error };
  const result = await recordCheckout(supabase, businessId, requestId, data);
  if (result.error?.code === "PT409") {
    return { error: "Ya hay una operación con esta solicitud. Revisa el historial antes de registrar otro cobro.", conflict: true };
  }
  if (result.error?.code === "42501") return { error: "El negocio o el cliente ya no está disponible para tu cuenta." };
  if (result.error || !isCustomerId(result.data)) return {
    error: "No pudimos comprobar si se guardó la operación.",
    uncertain: !result.error || !result.error.code || serviceUnavailable(result.error),
  };

  for (const path of ["/app", "/app/cobros", "/app/clientes", "/app/adeudos"]) revalidatePath(path);
  return { href: checkoutUrl(businessId, { folio: result.data }) };
}
