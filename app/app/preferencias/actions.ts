"use server";

import { revalidatePath } from "next/cache";
import { requireWorkspaceUser } from "@/lib/businesses/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import type { BusinessOperationState } from "@/lib/businesses/actions";

export async function saveVoicePreference(_previous: BusinessOperationState, form: FormData): Promise<BusinessOperationState> {
  const { supabase } = await requireWorkspaceUser("/app/preferencias");
  const business = form.get("negocio");
  const resultUrl = (estado: string) => "/app/preferencias?" + new URLSearchParams(
    isCustomerId(business) ? { estado, negocio: business } : { estado },
  );
  const choice = form.get("autoplay");
  if (choice !== "manual" && choice !== "auto") return { error: "Elige una opción de reproducción." };
  const { error } = await supabase.rpc("save_voice_preference", { p_autoplay: choice === "auto" });
  if (error) return { error: "No pudimos guardar la preferencia." };
  revalidatePath("/app", "layout");
  revalidatePath("/app/inteligencia");
  return { href: resultUrl("guardado") };
}
