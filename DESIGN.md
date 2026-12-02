---
name: VARK AI
description: Libreta de cobranza digital para pequeños comercios mexicanos
colors:
  canvas: "#f4f1e9"
  paper: "#fffdf7"
  ink: "#143238"
  nav: "#234249"
  action: "#075941"
  mint: "#b9e8cb"
  mist: "#e4efe3"
  subtle: "#eef1e9"
  receipt: "#f4e9d6"
  muted: "#4c615f"
  line: "#d6ded4"
  field: "#73857c"
  focus: "#1d705f"
typography:
  body:
    fontFamily: 'system-ui, "Segoe UI", sans-serif'
    fontSize: "1rem"
  compact-control:
    fontSize: "0.75rem"
  control:
    fontSize: "0.875rem"
  display-small:
    fontFamily: 'Georgia, "Times New Roman", serif'
    fontSize: "2.75rem"
  display-large:
    fontFamily: 'Georgia, "Times New Roman", serif'
    fontSize: "5.5rem"
  wordmark:
    fontSize: "1.1rem"
  metric:
    fontSize: "1.35rem"
  metric-emphasis:
    fontSize: "1.8rem"
  workspace-heading-small:
    fontSize: "1.75rem"
  workspace-heading-large:
    fontSize: "2.65rem"
  auth-heading:
    fontSize: "2rem"
rounded:
  control: "0.625rem"
  panel: "1rem"
  navigation-indicator: "2px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
---

# VARK AI

## Overview

La portada combina una escena de mostrador con una vista de cobranza de ejemplo. En el panel, cada pantalla se compone alrededor de una tarea del comercio. El petróleo distingue el saldo pendiente y el importe en revisión. Las listas y la navegación lateral usan papel cálido, divisiones finas y una alineación estable de cifras. [Tokens en CSS](app/globals.css) · [Sistema visual](docs/DESIGN_SYSTEM.md)

## Colors

Usa `action` para la acción primaria y `mint` para selección y cifras sobre petróleo. Usa `receipt` para un ejemplo o una revisión de captura. Cada estado financiero conserva una etiqueta. El foco es verde en papel y menta sobre petróleo.

## Typography

Georgia se usa en el titular público y en el panel de contexto de acceso. La pila del sistema cubre el trabajo cotidiano. Los títulos de página se ajustan entre 28 y 42 px, las entradas conservan 16 px y los importes usan cifras tabulares. Las dos familias son locales.

## Layout

El nombre del negocio va en la cabecera del espacio de trabajo. La navegación tiene dos filas por debajo de 24 rem, una fila con iconos en tamaños intermedios y una barra lateral desde 64 rem. En móvil, las acciones de Resumen siguen al saldo y preceden a la gráfica. La gráfica queda junto al saldo desde 48 rem y muestra un recuento para cada estado. Los listados se apilan según su ancho. En Intelligence, el editor precede a los atajos y a la conversación.

## Elevation & Depth

Separa grupos por espacio y borde. Reserva la sombra suave de `ui-elevated` para formularios, composición y revisión.

## Shapes

Los controles tienen 10 px de radio y los paneles 16 px. Las acciones principales conservan 48 px de alto y muestran un contorno al recibir foco por teclado.

## Components

Reutiliza `WorkspaceShell`, `PageHeader`, `SectionCard`, `EmptyState` y los controles `ui-*`. Para cambiar entre capturas e historiales usa enlaces con `aria-current`. VARK Confirm usa el petróleo para presentar la operación a pantalla completa. Las advertencias y cifras se agrupan en papel. El pie ofrece deslizamiento y alternativa con botón. [VARK Motion System](docs/VARK_MOTION_SYSTEM.md)

## Do's and Don'ts

- Da prioridad al siguiente paso del comerciante y deja visibles los estados financieros.
- Reserva la decoración para superficies donde aporte información. Mantén el panel enfocado en las tareas del negocio.
