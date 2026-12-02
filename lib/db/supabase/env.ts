const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfig = url && key?.startsWith("sb_publishable_")
  ? { url, key }
  : null;

export function requireSupabaseConfig() {
  if (!supabaseConfig) {
    throw new Error("Configura la URL y la Publishable Key de Supabase en .env.local.");
  }

  return supabaseConfig;
}
