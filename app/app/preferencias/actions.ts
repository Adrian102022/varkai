"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireWorkspaceUser } from "@/lib/businesses/server";

export async function saveVoicePreference(form: FormData) {
  const { supabase } = await requireWorkspaceUser("/app/preferencias");
  const choice = form.get("autoplay");
  if (choice !== "manual" && choice !== "auto") redirect("/app/preferencias?estado=error");
  const { error } = await supabase.rpc("save_voice_preference", { p_autoplay: choice === "auto" });
  if (error) redirect("/app/preferencias?estado=error");
  revalidatePath("/app/inteligencia");
  redirect("/app/preferencias?estado=guardado");
}
