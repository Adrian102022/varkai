"use server";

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
