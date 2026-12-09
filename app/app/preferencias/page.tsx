import { AuthFrame } from "@/components/auth/auth-frame";
import { BusinessOperationForm } from "@/components/businesses/business-operation-form";
import { ThemeSelector } from "@/components/theme/theme-selector";
import { WorkspaceContent } from "@/components/workspace-content";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { readUserPreferences } from "@/lib/theme/preferences";
import { saveVoicePreference } from "./actions";

export const metadata = { title: "Mis preferencias - VARK AI" };

export default async function PreferencesPage({ searchParams }: {
  searchParams: Promise<{ estado?: string; negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/preferencias");
  const [preference, { estado, negocio }, memberships, profile] = await Promise.all([
    readUserPreferences(user.id),
    searchParams,
    readMemberships(supabase, user.id),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
  ]);
  const business = isCustomerId(negocio) ? negocio : undefined;
  const entries = memberships.data ?? [];
  const active = resolveActiveMembership(entries, business) ?? entries[0];
  const account = profile.data?.full_name || user.email;
  const settings = <>
    <SectionCard className="max-w-6xl space-y-5 p-4 sm:p-6" labelledBy="appearance-title">
      <div>
        <h2 id="appearance-title" className="text-lg font-semibold">Apariencia</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">Elige cómo se ve VARK AI en tus dispositivos.</p>
      </div>
      <ThemeSelector />
    </SectionCard>
    {estado === "guardado" && <p role="status" className="ui-alert ui-alert-success">Preferencia guardada.</p>}
    {estado === "error" && <p role="alert" className="ui-alert ui-alert-error">No pudimos guardar la preferencia.</p>}
    {preference.error ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar la preferencia.</p>
      : <SectionCard className="vark-settings-layout max-w-4xl p-4 sm:p-6">
        <div>
          <h2 className="font-semibold">VARK Voice</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">Elige cuándo quieres escuchar las respuestas del asistente.</p>
        </div>
        <BusinessOperationForm action={saveVoicePreference} label="Guardar preferencia" draftScope="preferences">
          {business && <input type="hidden" name="negocio" value={business} />}
          <label className="block text-sm font-semibold">Reproducción de audio
            <select className="ui-input mt-1" name="autoplay" defaultValue={preference.data?.voice_autoplay === false ? "manual" : "auto"}>
              <option value="auto">Reproducir automáticamente</option><option value="manual">Reproducir al pulsar Escuchar</option>
            </select>
          </label>
        </BusinessOperationForm>
      </SectionCard>}
  </>;
  return active ? (
    <WorkspaceContent>
      <PageHeader title="Mis preferencias" description="Estos ajustes se guardan en tu cuenta.">
        {account && <p className="mt-1 text-xs text-muted [overflow-wrap:anywhere]">{account}</p>}
      </PageHeader>
      {settings}
    </WorkspaceContent>
  ) : <AuthFrame title="Mis preferencias">{settings}</AuthFrame>;
}
