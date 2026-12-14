import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/auth-frame";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { signOutAction } from "@/lib/auth/actions";
import { readMemberships, requireWorkspaceUser } from "@/lib/businesses/server";
import BusinessForm from "./BusinessForm";

export const metadata = {
  title: "Configurar negocio - VARK AI",
  robots: { index: false },
};

export default async function ConfigureBusinessPage() {
  const { supabase, user } = await requireWorkspaceUser("/configurar-negocio");
  const { data: memberships, error } = await readMemberships(supabase, user.id);

  if (error) return <WorkspaceUnavailable />;
  if (memberships.length > 0) redirect("/app");

  return (
    <AuthFrame
      title="Configura tu negocio"
      description="Elige el nombre que verás en el panel. Tu cuenta quedará como propietaria."
      context="business"
      headerAction={
        <form action={signOutAction}>
          <button type="submit" className="ui-button ui-button-secondary">Cerrar sesión</button>
        </form>
      }
    >
      <BusinessForm />
      <Link className="ui-button ui-button-ghost" href="/invitaciones">Ver mis invitaciones</Link>
    </AuthFrame>
  );
}
