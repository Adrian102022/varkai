import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import { BusinessOperationForm } from "@/components/businesses/business-operation-form";
import { acceptBusinessInvitation } from "@/lib/businesses/actions";
import { requireWorkspaceUser } from "@/lib/businesses/server";

export const metadata = { title: "Invitaciones a negocios - VARK AI" };

export default async function InvitationsPage() {
  const { supabase } = await requireWorkspaceUser("/invitaciones");
  const { data, error } = await supabase.rpc("list_my_business_invitations");
  const invitations = data as { id: string; business_name: string; role: "admin" | "staff" }[] | null;
  return <AuthFrame title="Invitaciones a negocios" context="business"
    description="Consulta las invitaciones para el correo confirmado de esta cuenta.">
    {error ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar tus invitaciones.</p>
      : invitations?.length ? <ul className="divide-y divide-line border-y border-line">
        {invitations.map(item => <li key={item.id} className="space-y-2 py-3">
          <p className="font-semibold [overflow-wrap:anywhere]">{item.business_name}</p>
          <p className="text-sm text-muted">{item.role === "admin" ? "Administrador" : "Personal"}</p>
          <BusinessOperationForm action={acceptBusinessInvitation.bind(null, item.id)} label="Aceptar invitación" />
        </li>)}
      </ul> : <p className="text-sm text-muted">No tienes invitaciones pendientes.</p>}
    <Link href="/app" className="ui-button ui-button-ghost">Continuar a VARK AI</Link>
  </AuthFrame>;
}
