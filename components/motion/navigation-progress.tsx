"use client";

import { useLinkStatus } from "next/link";

export function NavigationProgress() {
  const { pending } = useLinkStatus();
  return <span role="status" className={pending ? "vark-nav-pending" : "sr-only"}>{pending && <span className="sr-only">Abriendo sección…</span>}</span>;
}
