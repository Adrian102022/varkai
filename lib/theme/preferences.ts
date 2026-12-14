import { cache } from "react";
import { createClient } from "@/lib/db/supabase/server";

export const readUserPreferences = cache(async (userId: string) => {
  const supabase = await createClient();
  return supabase.from("user_preferences").select("voice_autoplay, theme_id, color_mode")
    .eq("user_id", userId).maybeSingle();
});
