import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { BusinessSelector } from "@/components/business-selector";
import { BusinessOperationForm } from "@/components/businesses/business-operation-form";
import { PageHeader } from "@/components/ui/page-header";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceShell } from "@/components/workspace-shell";
import { manageBusinessTeam, saveBusinessSettings } from "@/lib/businesses/actions";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership, type BusinessMembership } from "@/lib/businesses/server";

export const metadata = { title: "Configuración del negocio - VARK AI" };

const zoneOptions = [
  ["Mexico_City", "Ciudad de México"], ["Cancun", "Cancún"], ["Merida", "Mérida"],
  ["Monterrey", "Monterrey"], ["Matamoros", "Matamoros"], ["Ojinaga", "Ojinaga"], ["Chihuahua", "Chihuahua"],
  ["Ciudad_Juarez", "Ciudad Juárez"], ["Mazatlan", "Mazatlán"], ["Hermosillo", "Hermosillo"],
  ["Bahia_Banderas", "Bahía de Banderas"], ["Tijuana", "Tijuana"],
];
const roles = { owner: "Propietario", admin: "Administrador", staff: "Personal" };
type TeamMember = { id: string; name: string | null; email: string | null; role: BusinessMembership["role"] };
type Invitation = { id: string; email: string; role: "admin" | "staff" };
const input = "ui-input mt-1 w-full";

function RoleInput({ value = "staff" }: { value?: "staff" | "admin" }) {
  return <label className="block text-sm font-semibold">Permiso
    <select name="role" defaultValue={value} className={input}>
      <option value="staff">Personal</option><option value="admin">Administrador</option>
    </select>
  </label>;
}

export default async function BusinessSettingsPage({ searchParams }: {
  searchParams: Promise<{ negocio?: string | string[] }>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/negocio");
  const [memberships, { negocio }] = await Promise.all([readMemberships(supabase, user.id), searchParams]);
  if (memberships.error) return <WorkspaceUnavailable />;
  const active = resolveActiveMembership(memberships.data, negocio);
  if (!active) {
    if (negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const { id, name } = active.business;
  const owner = active.role === "owner";
  const canEdit = active.role !== "staff";
  const [settings, team, invitations] = await Promise.all([
    supabase.from("businesses").select("agreement_time_zone,reminder_days").eq("id", id).single()
      .overrideTypes<{ agreement_time_zone: string; reminder_days: number | null }, { merge: false }>(),
    owner ? supabase.rpc("list_business_team", { p_business: id }) : null,
    owner ? supabase.from("business_invitations").select("id,email,role").eq("business_id", id)
      .gt("expires_at", new Date().toISOString()).order("email").overrideTypes<Invitation[], { merge: false }>() : null,
  ]);
  const members = team?.data as TeamMember[] | null | undefined;
  const zone = zoneOptions.find(([value]) => "America/" + value === settings.data?.agreement_time_zone)?.[1];
  return <WorkspaceShell businessId={id} businessName={name}>
    <PageHeader title="Configuración del negocio" actions={<div className="flex flex-wrap gap-2">
      {memberships.data.length > 1 && <BusinessSelector memberships={memberships.data} activeId={id} pathname="/app/negocio" />}
      <Link className="ui-button ui-button-ghost" href="/invitaciones">Mis invitaciones</Link>
    </div>} />
    {settings.error ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar la configuración del negocio.</p>
      : <SectionCard className="max-w-3xl space-y-4 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Datos y recordatorios</h2>
        {canEdit ? <BusinessOperationForm action={saveBusinessSettings.bind(null, id)} label="Guardar configuración">
          <label className="block text-sm font-semibold">Nombre del negocio
            <input className={input} name="name" defaultValue={name} autoComplete="organization" required maxLength={120} />
          </label>
          <label className="block text-sm font-semibold">Zona horaria de Acuerdos
            <select className={input} name="zone" defaultValue={settings.data.agreement_time_zone}>
              {zoneOptions.map(([value, label]) => <option key={value} value={"America/" + value}>{label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Recordatorios en Acuerdos
            <select className={input} name="reminder_days" defaultValue={settings.data.reminder_days ?? ""} aria-describedby="reminder-help">
              <option value="">Desactivados</option><option value="0">El día del vencimiento</option>
              {Array.from({ length: 14 }, (_, index) => index + 1).map(days =>
                <option key={days} value={days}>{days === 1 ? "1 día antes" : days + " días antes"}</option>)}
            </select>
          </label>
          <p id="reminder-help" className="text-sm text-muted">Los avisos aparecen en Acuerdos. Desde ahí puedes revisar el borrador y decidir cuándo enviarlo.</p>
        </BusinessOperationForm> : <dl className="space-y-2 text-sm">
          <dt className="font-semibold">Zona horaria de Acuerdos</dt><dd>{zone}</dd>
          <dt className="font-semibold">Recordatorios</dt><dd>{settings.data.reminder_days === null ? "Desactivados"
            : settings.data.reminder_days === 0 ? "El día del vencimiento"
            : settings.data.reminder_days === 1 ? "1 día antes" : settings.data.reminder_days + " días antes"}</dd>
        </dl>}
      </SectionCard>}
    {owner && <SectionCard className="max-w-3xl space-y-5 p-4 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Equipo y permisos</h2>
        <p className="text-sm text-muted">Personal registra operaciones. Administrador también cambia la configuración y puede revertir abonos manuales. Solo la persona propietaria administra el equipo.</p>
      </div>
      {team?.error || invitations?.error ? <p role="alert" className="ui-alert ui-alert-error">No pudimos cargar el equipo.</p> : <>
        <ul className="divide-y divide-line border-y border-line">
          {members?.map(member => <li key={member.id} className="space-y-2 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold [overflow-wrap:anywhere]">{member.name ?? member.email ?? "Cuenta del equipo"}</p>
              <StatusBadge>{roles[member.role]}</StatusBadge>
            </div>
            {member.name && member.email && <p className="text-sm text-muted [overflow-wrap:anywhere]">{member.email}</p>}
            {member.role !== "owner" && <details className="vark-disclosure">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-action">Administrar acceso</summary>
              <div className="space-y-4 pl-3">
                <BusinessOperationForm action={manageBusinessTeam.bind(null, id, "role", member.id)} label="Guardar permiso">
                  <RoleInput value={member.role} />
                </BusinessOperationForm>
                <BusinessOperationForm action={manageBusinessTeam.bind(null, id, "remove", member.id)} label="Retirar acceso" />
              </div>
            </details>}
          </li>)}
        </ul>
        <div className="space-y-3">
          <h3 className="font-semibold">Invitar a una persona</h3>
          <p className="text-sm text-muted">Comparte el enlace de invitaciones. La persona debe entrar a VARK AI con ese correo confirmado en los próximos siete días.</p>
          <BusinessOperationForm action={manageBusinessTeam.bind(null, id, "invite", null)} label="Crear invitación">
            <label className="block text-sm font-semibold">Correo
              <input className={input} name="email" type="email" required maxLength={254} />
            </label>
            <RoleInput />
          </BusinessOperationForm>
        </div>
        {Boolean(invitations?.data?.length) && <div className="space-y-2">
          <h3 className="font-semibold">Invitaciones pendientes</h3>
          <ul className="divide-y divide-line border-t border-line">
            {invitations?.data?.map(invitation => <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <p className="text-sm [overflow-wrap:anywhere]">{invitation.email} · {roles[invitation.role]}</p>
              <BusinessOperationForm action={manageBusinessTeam.bind(null, id, "cancel", invitation.id)} label="Cancelar invitación" />
            </li>)}
          </ul>
        </div>}
      </>}
    </SectionCard>}
  </WorkspaceShell>;
}
