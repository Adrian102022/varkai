import { LegalLinks } from "@/components/legal/legal-links";
import { notFound, redirect } from "next/navigation";
import { EcosystemView } from "@/components/ecosystem/ecosystem-view";
import { WorkspaceContent } from "@/components/workspace-content";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { buildEcosystemSnapshot } from "@/lib/ecosystem/catalog";

export const metadata = {
  title: "Acerca de VARK - VARK AI",
};

export default async function AboutVarkPage({
  searchParams,
}: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/acerca-de");
  const { data: memberships, error } = await readMemberships(supabase, user.id);
  if (error) return <WorkspaceUnavailable />;

  const { negocio } = await searchParams;
  const active = resolveActiveMembership(memberships, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }

  const snapshot = buildEcosystemSnapshot(active.business.id, active.business.name);

  return (
    <WorkspaceContent>
      <EcosystemView snapshot={snapshot} />
      <LegalLinks />
    </WorkspaceContent>
  );
}
