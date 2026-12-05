import type { TechProviderItem, VarkModuleId } from "@/lib/ecosystem/catalog";

const modulePaths: Record<VarkModuleId, string> = {
  "vark-ai": "M12 3c0 5.5-2.5 8-8 8 5.5 0 8 2.5 8 8 0-5.5 2.5-8 8-8-5.5 0-8-2.5-8-8Zm6 14v4m-2-2h4M5 4v4M3 6h4",
  "vark-pay": "M4 6h16v12H4zM4 10h16M8 14h3m3 0h2",
  "vark-verify": "m12 3 7 3v5c0 4.8-3 7.6-7 10-4-2.4-7-5.2-7-10V6l7-3Zm-2.5 9 2 2 4-4",
  "vark-voice": "M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0V5Zm-3 6a6 6 0 0 0 12 0m-6 6v4m-3 0h6",
  "vark-confirm": "M4 12a4 4 0 0 1 4-4h8a4 4 0 0 1 0 8H8a4 4 0 0 1-4-4Zm4-1.5L10.5 12 8 13.5m6.5-1.5h2",
  "vark-resilient": "M4 14a8 8 0 0 1 16 0M7.5 16.5a4.5 4.5 0 0 1 9 0M12 19h.01M3 10.5a11.5 11.5 0 0 1 18 0",
  "vark-acuerdos": "M4 6h16v15H4zM4 10h16M8 3v5m8-5v5m-7 7 2 2 4-4",
  "vark-reports": "M4 3v17h17M8 16v-4m5 4V8m5 8V5",
};

export function ModuleIcon({ id, className = "size-5" }: { id: VarkModuleId; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={"shrink-0 " + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={modulePaths[id]} />
    </svg>
  );
}

/**
 * Marcas vectoriales limpias y adaptables a modo claro y oscuro para cada tecnología real del stack.
 */
export function TechBrandMark({ id }: { id: TechProviderItem["id"] }) {
  switch (id) {
    case "nextjs":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M9 16V8l7.8 10.2M15 8v5" />
        </svg>
      );
    case "react":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
          <ellipse cx="12" cy="12" rx="9" ry="3.6" />
          <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)" />
        </svg>
      );
    case "typescript":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M7.5 11.5h5M10 11.5V17m7.5-4.3c-.4-.7-1.1-1.2-2.1-1.2-1.2 0-2 .6-2 1.5s.7 1.3 1.9 1.6l.7.2c1.1.3 1.7.7 1.7 1.6 0 1-.9 1.6-2.2 1.6-1.1 0-2-.5-2.4-1.3" />
        </svg>
      );
    case "supabase":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 3 5.5 13h6.5l-1 8 7.5-10H12l1-8Z" />
        </svg>
      );
    case "postgresql":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="6.5" rx="7.5" ry="3" />
          <path d="M4.5 6.5v11c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-11" />
          <path d="M4.5 12c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3" />
        </svg>
      );
    case "glm":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3 4.5 7.5v9L12 21l7.5-4.5v-9L12 3Z" />
          <path d="M12 12 4.5 7.5M12 12l7.5-4.5M12 12v9" />
        </svg>
      );
    case "openrouter":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="5.5" cy="12" r="2.2" />
          <circle cx="18.5" cy="6.5" r="2.2" />
          <circle cx="18.5" cy="17.5" r="2.2" />
          <path d="M7.7 11.2 16.3 7.3M7.7 12.8l8.6 3.9" />
        </svg>
      );
    case "cartesia":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 12v0M8 8v8M12 5v14M16 8v8M20 12v0" />
        </svg>
      );
    case "elevenlabs":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M9 5v14M15 5v14" />
        </svg>
      );
    case "pey-codi":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="6" height="6" rx="1" />
          <rect x="14" y="4" width="6" height="6" rx="1" />
          <rect x="4" y="14" width="6" height="6" rx="1" />
          <path d="M14 14h2.5v2.5H14zM18.5 14H20v6h-6v-1.5" />
        </svg>
      );
    case "pwa":
      return (
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="3" width="12" height="18" rx="2.5" />
          <path d="M10.5 17.5h3M9.5 10.5 11.5 12.5 15 9" />
        </svg>
      );
  }
}

/**
 * Diagrama geométrico limpio que muestra la conexión real entre los módulos de VARK.
 */
export function EcosystemFlowVisual() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 220"
      className="h-auto w-full max-w-sm text-mint"
      fill="none"
    >
      <g stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.25">
        <path d="M180 110 72 48" />
        <path d="M180 110 288 48" />
        <path d="M180 110 62 110" />
        <path d="M180 110 298 110" />
        <path d="M180 110 88 176" />
        <path d="M180 110 272 176" />
        <circle cx="180" cy="110" r="66" strokeDasharray="3 5" />
      </g>

      <g>
        <rect x="140" y="84" width="80" height="52" rx="12" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.5" />
        <text x="180" y="107" textAnchor="middle" fill="#f3f7f5" fontSize="11.5" fontWeight="700" fontFamily="system-ui, sans-serif">VARK AI</text>
        <text x="180" y="122" textAnchor="middle" fill="#cde0d9" fontSize="9" fontFamily="system-ui, sans-serif">Núcleo</text>
      </g>

      {[
        { x: 32, y: 32, w: 80, label: "Voice" },
        { x: 248, y: 32, w: 80, label: "Confirm" },
        { x: 16, y: 95, w: 74, label: "Acuerdos" },
        { x: 270, y: 95, w: 74, label: "Pay · CoDi" },
        { x: 46, y: 160, w: 84, label: "Resilient" },
        { x: 230, y: 160, w: 84, label: "Verify" },
      ].map(node => (
        <g key={node.label}>
          <rect
            x={node.x}
            y={node.y}
            width={node.w}
            height="30"
            rx="8"
            fill="#17372f"
            stroke="currentColor"
            strokeOpacity="0.45"
            strokeWidth="1.15"
          />
          <text
            x={node.x + node.w / 2}
            y={node.y + 18.5}
            textAnchor="middle"
            fill="#f3f7f5"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="system-ui, sans-serif"
          >
            {node.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
