"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

export function NavigationProgress() {
  const { pending } = useLinkStatus();
  return (
    <span role="status" className={pending ? "vark-nav-pending" : "sr-only"}>
      {pending && <span className="sr-only">Abriendo sección…</span>}
    </span>
  );
}

export function WorkspaceTab({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<NavigationProgress /></Link>;
}

export function SwitchBusinessButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} data-workspace-switch-pending={pending || undefined}
      className="ui-button ui-button-primary w-full">
      {pending ? "Cambiando negocio…" : "Cambiar negocio"}
    </button>
  );
}
