"use server";

import { revalidatePath } from "next/cache";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { serviceUnavailable } from "@/lib/resilience/connection";
import { isCustomerId } from "./rules";
import { normalizeNote, type NoteFormState } from "./profile-rules";

// El negocio llega del navegador, pero solo sirve para elegirlo entre las membresías del usuario.
// RLS vuelve a comprobar negocio, autor y rol. El contenido de las notas nunca se registra en logs.
async function authorize(businessId: string, customerId: string) {
  const { supabase, user } = await requireWorkspaceUser("/app/clientes");
  if (!isCustomerId(businessId) || !isCustomerId(customerId)) return { supabase, user, active: undefined, error: null };
  const { data, error } = await readMemberships(supabase, user.id);
  return { supabase, user, active: data ? resolveActiveMembership(data, businessId) : undefined, error };
}

const unavailable = "La nota o el cliente ya no están disponibles para tu cuenta.";
const offline = "No pudimos guardar la nota. Revisa tu conexión e intenta de nuevo.";

export async function createCustomerNote(businessId: string, customerId: string, _previous: NoteFormState, form: FormData): Promise<NoteFormState> {
  const { content, error: invalid } = normalizeNote(form.get("content"));
  if (invalid) return { field: invalid };
  const { supabase, active, error: access } = await authorize(businessId, customerId);
  if (access) return { error: offline };
  if (!active) return { error: unavailable };
  const { data, error } = await supabase.from("customer_notes")
    .insert({ business_id: active.business.id, client_id: customerId, content }).select("id").maybeSingle();
  if (error?.code === "42501" || error?.code === "23503" || (!error && !data)) return { error: unavailable };
  if (error) return { error: serviceUnavailable(error) ? offline : "No pudimos guardar la nota. Intenta de nuevo." };
  revalidatePath("/app/clientes");
  return { saved: Date.now() };
}

export async function updateCustomerNote(businessId: string, customerId: string, noteId: string, _previous: NoteFormState, form: FormData): Promise<NoteFormState> {
  const { content, error: invalid } = normalizeNote(form.get("content"));
  if (invalid) return { field: invalid };
  const { supabase, active, error: access } = await authorize(businessId, customerId);
  if (access) return { error: offline };
  if (!active || !isCustomerId(noteId)) return { error: unavailable };
  const { data, error } = await supabase.from("customer_notes").update({ content })
    .eq("business_id", active.business.id).eq("client_id", customerId).eq("id", noteId).select("id").maybeSingle();
  if (error?.code === "42501" || (!error && !data)) return { error: "Tu cuenta no puede editar esta nota." };
  if (error) return { error: serviceUnavailable(error) ? offline : "No pudimos guardar la nota. Intenta de nuevo." };
  revalidatePath("/app/clientes");
  return { saved: Date.now() };
}

export async function deleteCustomerNote(businessId: string, customerId: string, noteId: string): Promise<NoteFormState> {
  const { supabase, active, error: access } = await authorize(businessId, customerId);
  if (access) return { error: "No pudimos eliminar la nota. Revisa tu conexión e intenta de nuevo." };
  if (!active || !isCustomerId(noteId)) return { error: unavailable };
  const { data, error } = await supabase.from("customer_notes").delete()
    .eq("business_id", active.business.id).eq("client_id", customerId).eq("id", noteId).select("id").maybeSingle();
  if (error?.code === "42501" || (!error && !data)) return { error: "Tu cuenta no puede eliminar esta nota." };
  if (error) return { error: "No pudimos eliminar la nota. Intenta de nuevo." };
  revalidatePath("/app/clientes");
  return { saved: Date.now() };
}
