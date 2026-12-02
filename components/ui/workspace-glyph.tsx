export type WorkspaceGlyphName = "resumen" | "clientes" | "adeudos" | "acuerdos" | "cobros" | "inteligencia";

const paths: Record<WorkspaceGlyphName, string> = {
  resumen: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  clientes: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-7.8a4 4 0 0 1 0 7.6",
  adeudos: "M5 3h14v18l-3-2-4 2-4-2-3 2V3Zm4 5h6m-6 4h6m-6 4h3",
  acuerdos: "M4 6h16v15H4zM4 10h16M8 3v5m8-5v5m-7 7 2 2 4-4",
  cobros: "M4 6h16v12H4zM4 10h16M8 14h3m3 0h2",
  inteligencia: "M20 11a7 7 0 0 1-7 7H8l-4 3V11a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7Zm-12 0h8m-8 3h5",
};

export function WorkspaceGlyph({ name }: { name: WorkspaceGlyphName }) {
  return (
    <svg aria-hidden="true" className="shrink-0" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
