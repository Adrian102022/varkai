"use client";

export function PrintReport() {
  return <button type="button" onClick={() => window.print()} className="ui-button ui-button-secondary print:hidden">
    Imprimir o guardar PDF
  </button>;
}
