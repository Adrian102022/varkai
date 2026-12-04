import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { requireWorkspaceUser } from "@/lib/businesses/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { saveVoicePreference } from "./actions";

export const metadata = { title: "Mis preferencias - VARK AI" };

export default async function PreferencesPage({ searchParams }: {
  searchParams: Promise<{ estado?: string; negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/preferencias");
  const [preference, { estado, negocio }] = await Promise.all([
    supabase.from("user_preferences").select("voice_autoplay").eq("user_id", user.id).maybeSingle(),
    searchParams,
  ]);
  const business = isCustomerId(negocio) ? negocio : undefined;
  return <main className="mx-auto max-w-3xl space-y-5 p-4 pb-24 sm:p-8 sm:pb-24">
    <Link className="ui-button ui-button-ghost" href={{ pathname: "/app", query: business ? { negocio: business } : {} }}>Volver a Resumen</Link>
    <PageHeader title="Mis preferencias" />
    {estado === "guardado" && <p role="status" className="ui-alert ui-alert-success">Preferencia guardada.</p>}
    {estado === "error" && <p role="alert" className="ui-alert ui-alert-error">No pudimos guardar la preferencia.</p>}
    {preference.error ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar la preferencia.</p>
      : <SectionCard className="p-4 sm:p-6">
        <form action={saveVoicePreference} className="space-y-4">
          {business && <input type="hidden" name="negocio" value={business} />}
          <label className="block text-sm font-semibold">Reproducción de respuestas de VARK Voice
            <select className="ui-input mt-1" name="autoplay" defaultValue={preference.data?.voice_autoplay === false ? "manual" : "auto"}>
              <option value="auto">Reproducir automáticamente</option><option value="manual">Reproducir cuando pulse Escuchar</option>
            </select>
          </label>
          <button className="ui-button ui-button-primary" type="submit">Guardar preferencia</button>
        </form>
      </SectionCard>}
  </main>;
}
