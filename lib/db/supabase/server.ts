import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabaseConfig } from "./env";
import { requestDeadline } from "@/lib/resilience/connection";

export async function createClient(signal?: AbortSignal) {
  const { url, key } = requireSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    global: {
      fetch(input, init) {
        const signals = [signal, init?.signal, AbortSignal.timeout(requestDeadline)].filter(
          (item): item is AbortSignal => Boolean(item),
        );
        return fetch(input, { ...init, signal: AbortSignal.any(signals) });
      },
    },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // En un Server Component, el proxy se encarga de escribir las cookies de sesión.
        }
      },
    },
  });
}
