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
    <form action={switchWorkspaceBusiness.bind(null, pathname, activeId)} className="w-full min-w-0 space-y-1.5 sm:w-[21rem]">
      <label htmlFor="active-business" className="block text-xs font-semibold text-muted">Negocio activo</label>
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <select
          id="active-business"
          name="negocio"
          defaultValue={activeId}
          key={activeId}
          className="ui-input flex-1 cursor-pointer"
        >
          {memberships.map(({ business }) => <option key={business.id} value={business.id}>{business.name}</option>)}
        </select>
        <button type="submit" className="ui-button ui-button-secondary shrink-0">
          Cambiar negocio
        </button>
      </div>
    </form>
  );
}
