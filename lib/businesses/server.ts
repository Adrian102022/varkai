import { redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/db/supabase/env";
import { createClient } from "@/lib/db/supabase/server";
import { serviceUnavailable } from "@/lib/resilience/connection";

export type BusinessMembership = {
  role: "owner" | "admin" | "staff";
  business: { id: string; name: string };
};

export type WorkspacePath = "/app" | "/app/clientes" | "/app/adeudos" | "/app/acuerdos" | "/app/cobros" | "/app/inteligencia"
  | "/app/negocio" | "/app/reportes" | "/app/preferencias" | "/app/notificaciones" | "/app/acerca-de";

export async function requireWorkspaceUser(returnTo: WorkspacePath | "/configurar-negocio" | "/invitaciones", signal?: AbortSignal) {
  const signIn = "/iniciar-sesion?next=" + encodeURIComponent(returnTo);
  if (!supabaseConfig) redirect(signIn);

  const supabase = await createClient(signal);
  const { data: { user }, error } = await supabase.auth.getUser();
  if (serviceUnavailable(error)) throw new Error("workspace_unavailable");
  if (error || !user || user.is_anonymous) redirect(signIn);

  return { supabase, user };
}

export function resolveActiveMembership(memberships: BusinessMembership[], requested: string | string[] | undefined) {
  return requested === undefined
    ? memberships[0]
    : memberships.find(({ business }) => business.id === requested);
}

export function readMemberships(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  return supabase
    .from("business_members")
    .select("role, business:businesses!business_members_business_id_fkey!inner(id, name)")
    .eq("user_id", userId)
    .order("created_at")
    .order("id")
    .overrideTypes<BusinessMembership[], { merge: false }>();
}
