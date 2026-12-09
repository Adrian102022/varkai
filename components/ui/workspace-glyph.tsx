export type WorkspaceGlyphName =
  | "resumen" | "clientes" | "adeudos" | "acuerdos" | "cobros" | "inteligencia"
  | "reportes" | "notificaciones" | "negocio" | "preferencias" | "acerca"
  | "mas" | "nuevo" | "buscar" | "flecha" | "salir" | "voz" | "reversion";

const paths: Record<WorkspaceGlyphName, string> = {
  resumen: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  clientes: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7.8a4 4 0 0 1 0 7.6",
  adeudos: "M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6m-6 4h3",
  acuerdos: "M4 6h16v15H4zM4 10h16M8 3v5m8-5v5m-7 7 2 2 4-4",
  cobros: "M4 6h16v12H4zM4 10h16M8 14h3m3 0h2",
  inteligencia: "M12 3c0 5.5-2.5 8-8 8 5.5 0 8 2.5 8 8 0-5.5 2.5-8 8-8-5.5 0-8-2.5-8-8Zm6 14v4m-2-2h4M5 4v4M3 6h4",
  reportes: "M4 3v17h17M8 16v-4m5 4V8m5 8V5",
  notificaciones: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0",
  negocio: "M4 10v10h16V10M3 10h18l-2-6H5zM9 20v-6h6v6",
  preferencias: "M4 6h6m4 0h6M4 12h12m4 0h1M4 18h3m4 0h9M10 4h4v4h-4zM16 10h4v4h-4zM7 16h4v4H7z",
  acerca: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-12.5h.01M11 12h1v4h1",
  nuevo: "M12 5v14M5 12h14",
  mas: "M4 11h.01m8 0h.01m8 0h.01",
  buscar: "M16 16l4 4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  flecha: "M4 12h15m-6-6 6 6-6 6",
  salir: "M11 4H5v16h6m3-12 4 4-4 4m-4-4h10",
  reversion: "M9 7H4v-5m0 5 3-3a8 8 0 1 1-2 10",
  voz: "M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0V5Zm-3 6a6 6 0 0 0 12 0m-6 6v4m-3 0h6",
};

export function WorkspaceGlyph({ name, size = 20 }: { name: WorkspaceGlyphName; size?: number }) {
  return (
    <svg aria-hidden="true" className="shrink-0" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={name === "mas" ? 3 : 1.65} strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
