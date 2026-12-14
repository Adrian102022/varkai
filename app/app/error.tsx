"use client";

import { WorkspaceContent } from "@/components/workspace-content";

export default function WorkspaceError({ retry, unstable_retry }: { retry?: () => void; unstable_retry?: () => void }) {
  return <WorkspaceContent>
    <h1 className="ui-page-title">No pudimos cargar esta sección</h1>
    <p className="text-muted">Revisa tu conexión y vuelve a intentar. Los borradores guardados siguen en esta pestaña.</p>
    <button type="button" className="ui-button ui-button-primary" onClick={retry ?? unstable_retry ?? (() => window.location.reload())}>Volver a intentar</button>
  </WorkspaceContent>;
}
