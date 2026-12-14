import { SwitchBusinessButton } from "@/components/motion/navigation-progress";
import { switchWorkspaceBusiness } from "@/lib/ai/actions";
import type { BusinessMembership, WorkspacePath } from "@/lib/businesses/server";

export function BusinessSelector({
  memberships,
  activeId,
  pathname,
}: {
  memberships: BusinessMembership[];
  activeId: string;
  pathname: WorkspacePath;
}) {
  if (memberships.length < 2) return null;

  return (
    <form action={switchWorkspaceBusiness.bind(null, pathname, activeId)} className="w-full min-w-0 space-y-2">
      <label htmlFor="active-business" className="block text-xs font-semibold text-muted">Negocio activo</label>
      <div className="grid min-w-0 gap-2">
        <select
          id="active-business"
          name="negocio"
          defaultValue={activeId}
          key={activeId}
          className="ui-input cursor-pointer"
        >
          {memberships.map(({ business }) => <option key={business.id} value={business.id}>{business.name}</option>)}
        </select>
        <SwitchBusinessButton />
      </div>
    </form>
  );
}
