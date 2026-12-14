import type { ReactNode } from "react";

export function WorkspaceContent({ children, compact = false }: {
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <main id="workspace-content" tabIndex={-1}
      className={[
        "vark-workspace-width vark-workspace-content vark-content-enter",
        compact && "vark-workspace-content-compact",
      ].filter(Boolean).join(" ")}>
      {children}
    </main>
  );
}
