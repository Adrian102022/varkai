import { ImageResponse } from "next/og";

export const alt = "VARK AI, la cobranza de tu negocio al día";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ponytail: colores de app/globals.css copiados aquí porque ImageResponse no lee CSS
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: 80, background: "#10272c", color: "#fcfcfb" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 40 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, width: 64, height: 64, padding: "0 14px", borderRadius: 4, background: "#c6d9cf" }}>
            <div style={{ width: 8, height: 18, borderRadius: 4, background: "#10272c" }} />
            <div style={{ width: 8, height: 32, borderRadius: 4, background: "#10272c" }} />
            <div style={{ width: 8, height: 24, borderRadius: 4, background: "#10272c" }} />
          </div>
          VARK AI
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, lineHeight: 1.05, maxWidth: 900 }}>La cobranza de tu negocio, al día</div>
          <div style={{ fontSize: 32, color: "#d8e5e1", maxWidth: 940 }}>Adeudos, saldos y cobros CoDi para pequeños comercios en México</div>
        </div>
      </div>
    ),
    size,
  );
}
