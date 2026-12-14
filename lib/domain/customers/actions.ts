"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { canDeleteCustomer, customerUrl, isCustomerId, validateCustomer, type CustomerFormState } from "./rules";
import { removeCustomer, writeCustomer } from "./store";
import { serviceUnavailable } from "@/lib/resilience/connection";

async function authorize(businessId: string) {
  const { supabase, user } = await requireWorkspaceUser("/app/clientes");
  const { data, error } = await readMemberships(supabase, user.id);
  const active = data && isCustomerId(businessId) ? resolveActiveMembership(data, businessId) : undefined;
  return { supabase, active, error };
}

export async function saveCustomer(
  businessId: string,
  customerId: string | null,
  _previous: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  const { supabase, active, error: accessError } = await authorize(businessId);
  if (accessError) return { error: "No pudimos comprobar el acceso. Revisa tu conexión e intenta de nuevo." };
  if (!active || (customerId !== null && !isCustomerId(customerId))) {
    return { error: "El cliente o negocio ya no está disponible para tu cuenta." };
  }

  const { name, contact, fields } = validateCustomer(formData);
  if (fields.name || fields.contact) return { fields };

  const { data, error } = await writeCustomer(supabase, active.business.id, customerId, { name, contact });
  if (error?.code === "42501" || (!error && !data)) return { error: "El cliente o negocio ya no está disponible para tu cuenta." };
  if (error) return { error: "No pudimos comprobar si se guardó el cliente.", uncertain: serviceUnavailable(error) || !error.code };

  revalidatePath("/app/clientes");
  return { href: customerUrl(active.business.id, { resultado: customerId ? "editado" : "creado" }) };
}

export async function deleteCustomer(
  businessId: string,
  customerId: string,
): Promise<CustomerFormState> {
  const { supabase, active, error: accessError } = await authorize(businessId);
  if (accessError) return { error: "No pudimos comprobar el acceso. Revisa tu conexión e intenta de nuevo." };
  if (!active || !canDeleteCustomer(active.role) || !isCustomerId(customerId)) {
    return { error: "Tu cuenta no tiene permiso para eliminar este cliente." };
  }

  const { data, error } = await removeCustomer(supabase, active.business.id, customerId);
  if (error?.code === "23503") return { error: "Este cliente tiene registros vinculados. Conserva su ficha para proteger el historial." };
  if (error?.code === "42501" || (!error && !data)) return { error: "El cliente ya no está disponible para tu cuenta." };
  if (error) return { error: "No pudimos eliminar el cliente. Intenta de nuevo." };

  revalidatePath("/app/clientes");
  redirect(customerUrl(active.business.id, { resultado: "eliminado" }));
}
