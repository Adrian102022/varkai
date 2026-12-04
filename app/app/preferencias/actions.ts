"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireWorkspaceUser } from "@/lib/businesses/server";
import { isCustomerId } from "@/lib/domain/customers/rules";

export async function saveVoicePreference(form: FormData) {
  const { supabase } = await requireWorkspaceUser("/app/preferencias");
  const business = form.get("negocio");
  const resultUrl = (estado: string) => "/app/preferencias?" + new URLSearchParams(
    isCustomerId(business) ? { estado, negocio: business } : { estado },
  );
  const choice = form.get("autoplay");
  if (choice !== "manual" && choice !== "auto") redirect(resultUrl("error"));
  const { error } = await supabase.rpc("save_voice_preference", { p_autoplay: choice === "auto" });
  if (error) redirect(resultUrl("error"));
  revalidatePath("/app", "layout");
  revalidatePath("/app/inteligencia");
  redirect(resultUrl("guardado"));
}
