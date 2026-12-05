import { notFound, redirect } from "next/navigation";
import { IntelligencePanel } from "@/components/intelligence/panel";
import { PageHeader } from "@/components/ui/page-header";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceContent } from "@/components/workspace-content";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { voiceDemoEnabled } from "@/lib/voice/demo";
import { voiceState } from "@/lib/voice/server";

export const metadata = { title: "VARK Intelligence" };

export default async function IntelligencePage({ searchParams }: { searchParams: Promise<{ negocio?: string | string[] }> }) {
  const { supabase, user } = await requireWorkspaceUser("/app/inteligencia");
  const { data: memberships, error } = await readMemberships(supabase, user.id);
  if (error || !memberships) return <WorkspaceUnavailable />;
  const { negocio } = await searchParams;
  const active = resolveActiveMembership(memberships, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const { id, name } = active.business;
  const config = voiceState();
  const [demo, preference] = config.enabled ? await Promise.all([
    voiceDemoEnabled(), supabase.from("user_preferences").select("voice_autoplay").eq("user_id", user.id).maybeSingle(),
  ]) : [false, null];
  const voice = config.enabled ? { enabled: true, speaks: Boolean(config.config.voice), demo,
    autoplay: preference?.data?.voice_autoplay !== false } : { enabled: false, speaks: false };
  return (
    <WorkspaceContent compact>
      <PageHeader title="VARK Intelligence" description="Consulta saldos y vencimientos, o prepara una operación para revisarla." />
      <IntelligencePanel key={user.id + ":" + id} business={id} businessName={name} draftKey={"vark-intelligence:" + user.id + ":" + id} simulation={localVerifyEnabled()}
        voice={voice} />
    </WorkspaceContent>
  );
}
