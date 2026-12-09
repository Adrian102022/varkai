import { notFound, redirect } from "next/navigation";
import { IntelligencePanel } from "@/components/intelligence/panel";
import { PageHeader } from "@/components/ui/page-header";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceContent } from "@/components/workspace-content";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";

export const metadata = { title: "VARK Intelligence" };

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<{ negocio?: string | string[] }> }) {
  // WorkspaceLayout ya entrega la configuración de voz y preferencias al proveedor compartido.
  // Evitamos repetir consultas redundantes en cada apertura de /app/inteligencia.
  const [{ supabase, user }, { negocio }] = await Promise.all([
    requireWorkspaceUser("/app/inteligencia"),
    searchParams,
  ]);
  const { data: memberships, error } = await readMemberships(supabase, user.id);
  if (error || !memberships) return <WorkspaceUnavailable />;
  const active = resolveActiveMembership(memberships, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const { id, name } = active.business;
  return (
    <WorkspaceContent compact>
      <PageHeader title="VARK Intelligence" description="Consulta saldos y vencimientos, o prepara una operación para revisarla." />
      <IntelligencePanel
        key={user.id + ":" + id}
        business={id}
        businessName={name}
        draftKey={"vark-intelligence:" + user.id + ":" + id}
        simulation={localVerifyEnabled()}
      />
    </WorkspaceContent>
  );
}
