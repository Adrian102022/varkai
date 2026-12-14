"use server";

import { revalidatePath } from "next/cache";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { textValue } from "@/lib/domain/debts/rules";
import { redirect } from "next/navigation";
import { requireWorkspaceUser } from "./server";

export type BusinessFormState = {
  fieldError?: string;
  message?: string;
};

export async function createFirstBusiness(
  _previous: BusinessFormState,
  formData: FormData,
): Promise<BusinessFormState> {
  const { supabase } = await requireWorkspaceUser("/configurar-negocio");
  const value = formData.get("name");
  const name = typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";

  if (!name) return { fieldError: "Escribe el nombre de tu negocio." };
  if ([...name].length > 120) return { fieldError: "Usa un nombre de hasta 120 caracteres." };

  const { error } = await supabase
    .rpc("create_business", { p_name: name })
    .setHeader("x-vark-onboarding", "first-business");

  if (!error || error.code === "PT409") redirect("/app");
  if (error.code === "22023") return { fieldError: "Usa un nombre de 1 a 120 caracteres." };

  return { message: "No pudimos crear tu negocio. Intenta de nuevo." };
}

export type BusinessOperationState = { error?: string; message?: string; href?: string };

export async function saveBusinessSettings(
  business: string, _previous: BusinessOperationState, form: FormData,
): Promise<BusinessOperationState> {
  const { supabase } = await requireWorkspaceUser("/app/negocio");
  const name = textValue(form, "name").replace(/\s+/gu, " ");
  const zone = textValue(form, "zone");
  const days = textValue(form, "reminder_days");
  if (!isCustomerId(business) || !name || [...name].length > 120 || !zone || (days && !/^(?:\d|1[0-4])$/.test(days))) {
    return { error: "Revisa el nombre, la zona horaria y los días de aviso." };
  }
  const { error } = await supabase.rpc("update_business_settings", {
    p_business: business, p_name: name, p_zone: zone, p_reminder_days: days ? Number(days) : null,
  });
  if (error) return { error: error.code === "42501" ? "Tu cuenta ya no puede cambiar la configuración." : "Revisa los datos del negocio e inténtalo de nuevo." };

  revalidatePath("/app", "layout");
  for (const path of ["/app", "/app/negocio", "/app/acuerdos"]) revalidatePath(path);
  return { message: "Configuración guardada." };
}

export async function manageBusinessTeam(
  business: string, operation: "invite" | "cancel" | "role" | "remove", target: string | null,
  _previous: BusinessOperationState, form: FormData,
): Promise<BusinessOperationState> {
  const { supabase } = await requireWorkspaceUser("/app/negocio");
  const role = textValue(form, "role");
  const email = textValue(form, "email").toLowerCase();
  if (!isCustomerId(business) || (operation !== "invite" && !isCustomerId(target))) {
    return { error: "La invitación o persona ya no está disponible." };
  }
  if ((operation === "invite" || operation === "role") && role !== "admin" && role !== "staff") {
    return { error: "Elige un permiso disponible." };
  }
  if (operation === "invite" && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || email.length > 254)) {
    return { error: "Escribe un correo válido." };
  }
  const { error } = await supabase.rpc("manage_business_team", {
    p_business: business, p_action: operation, p_target: target, p_email: email || null, p_role: role || null,
  });
  if (error) {
    if (error.code === "PT409") return { error: "Esta cuenta ya pertenece al negocio." };
    return { error: "No se pudo actualizar el equipo. Revisa tus permisos e inténtalo de nuevo." };
  }
  revalidatePath("/app", "layout");
  revalidatePath("/app/negocio");
  const messages = { invite: "Invitación disponible en VARK AI.", cancel: "Invitación cancelada.",
    role: "Permiso actualizado.", remove: "Acceso retirado." };
  return { message: messages[operation] };
}

export async function acceptBusinessInvitation(
  invitation: string,
): Promise<BusinessOperationState> {
  const { supabase } = await requireWorkspaceUser("/invitaciones");
  if (!isCustomerId(invitation)) return { error: "La invitación no está disponible." };
  const { data, error } = await supabase.rpc("accept_business_invitation", { p_invitation: invitation });
  if (error || !isCustomerId(data)) return { error: "Revisa que la invitación siga vigente y que hayas confirmado este correo." };
  revalidatePath("/app", "layout");
  revalidatePath("/app");
  redirect("/app?" + new URLSearchParams({ negocio: data }));
}
