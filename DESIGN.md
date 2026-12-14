---
name: VARK AI
description: Espacio de cobranza y operación para pequeños comercios mexicanos
colors:
  canvas: "#f7f5ee"
  paper: "#ffffff"
  ink: "#102f2b"
  nav: "#234940"
  action: "#0b6046"
  mint: "#bdebd0"
  mist: "#e4f2e8"
  subtle: "#edf2ed"
  receipt: "#f5eee0"
  muted: "#49605a"
  line: "#dce4dd"
  field: "#718278"
  focus: "#1d705f"
typography:
  body:
    fontFamily: 'system-ui, "Segoe UI", sans-serif'
    fontSize: "1rem"
  launcher-caption:
    fontSize: "0.7rem"
  caption:
    fontSize: "0.75rem"
  compact-control:
    fontSize: "0.8rem"
  control:
    fontSize: "0.875rem"
  conversation-heading:
    fontSize: "1.1rem"
  metric-small:
    fontSize: "1.2rem"
  report-amount:
    fontSize: "1.4rem"
  metric:
    fontSize: "2rem"
  workspace-heading-small:
    fontSize: "1.75rem"
  workspace-heading:
    fontSize: "2.65rem"
  display-small:
    fontFamily: 'Georgia, "Times New Roman", serif'
    fontSize: "2.75rem"
  display-large:
    fontFamily: 'Georgia, "Times New Roman", serif'
    fontSize: "5.5rem"
rounded:
  compact: "0.45rem"
  control: "0.5625rem"
  panel: "0.875rem"
  message-tail: "0.25rem"
  indicator: "2px"
---

# VARK AI

La portada pone una consulta de ejemplo junto al eslogan. VARK Classic combina crema, petróleo y verde en el panel de trabajo. Cada cuenta puede cambiar la paleta o el modo desde Preferencias. Las tres barras siguen identificando la marca. Georgia aporta carácter al espacio público y la tipografía del sistema mantiene legibles los datos de trabajo. [Paletas y tokens](docs/DESIGN_SYSTEM.md#apariencia-por-cuenta).

## Layout

- La barra superior identifica el negocio y reúne el selector. La navegación lateral agrupa las tareas y la administración. En móvil, la barra inferior acerca Resumen, Cobros, Clientes y VARK AI. El resto queda en Más.
- Resumen reúne indicadores en una banda. Después aparecen el acceso a VARK AI, las acciones frecuentes, los cobros activos cuando los hay, los vencimientos y la actividad.
- Intelligence da prioridad al historial visual y deja el compositor junto al último turno. Mini chat e Intelligence comparten los mismos estilos para solicitudes, respuestas, lecturas y propuestas.
- Cobros presenta los conceptos a todo el ancho, seguidos por los datos del cobro, la modalidad y un resumen en el flujo de la página. El seguimiento y el historial conservan sus vistas. Una solicitud con QR permite comparar importe y estado antes de escanear. Verify identifica el comprobante, su trazabilidad y la evidencia.

## Componentes y movimiento

Los controles usan foco visible, rótulos explícitos y objetivos táctiles de al menos 44 px para las acciones principales. Los importes se alinean con cifras tabulares. Los estados conservan etiquetas. El movimiento indica apertura, progreso y resultado. [Sistema de diseño](docs/DESIGN_SYSTEM.md) y [VARK Motion System](docs/VARK_MOTION_SYSTEM.md).

## Evolución

La documentación visual describe el sistema vigente, pero no prohíbe futuras mejoras. Puedes reorganizar layouts, cambiar jerarquías, evolucionar la identidad y sustituir componentes si la tarea lo necesita. Registra el motivo y valida el resultado. La autorización, el aislamiento y la evidencia de pago siguen sujetos a los contratos técnicos del proyecto. [Historial de decisiones](docs/DESIGN_ENGINEERING.md).
