---
name: VARK AI
description: Libreta de cobranza digital para pequeños comercios mexicanos
colors:
  canvas: "#f2f3f1"
  paper: "#fcfcfb"
  ink: "#10272c"
  nav: "#1d3a40"
  action: "#075941"
  mint: "#c6d9cf"
  mist: "#e9eeeb"
  subtle: "#eef0ee"
  receipt: "#f3ede1"
  muted: "#4a5755"
  line: "#d9dddb"
  field: "#6d7976"
  focus: "#1d705f"
typography:
  body:
    fontFamily: '"IBM Plex Sans", system-ui, sans-serif'
    fontSize: "1rem"
  compact-control:
    fontSize: "0.75rem"
  control:
    fontSize: "0.875rem"
  display-small:
    fontFamily: '"Source Serif 4", Georgia, serif'
    fontSize: "2.75rem"
  display-large:
    fontFamily: '"Source Serif 4", Georgia, serif'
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
    fontSize: "2.5rem"
  auth-heading:
    fontSize: "2rem"
rounded:
  control: "0.25rem"
  panel: "0.375rem"
  navigation-indicator: "2px"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
  button-inverse:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  panel:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
---

# VARK AI

## Overview

VARK AI tiene el aspecto de un estado de cuenta. La serif va en los titulares y en lo que funciona como documento; la sans, en el trabajo diario. Los grupos se separan con reglas finas y las cifras tabulares se alinean a la derecha. El inicio presenta el recorrido de cobranza con un estado de cuenta de ejemplo. En el panel, cada pantalla se compone alrededor de una tarea del comercio. El petróleo identifica el negocio, el saldo o el importe en revisión. Las listas van sobre papel neutro. [Tokens en CSS](app/globals.css) · [Sistema visual](docs/DESIGN_SYSTEM.md)

## Colors

Usa `action` para la acción primaria y `mint` para selección y cifras sobre petróleo. Usa `receipt` para un ejemplo o una revisión de captura; en el inicio marca la instrucción de ejemplo de VARK Intelligence. Cada estado financiero conserva una etiqueta. El foco es verde en papel y menta sobre petróleo.

## Typography

Source Serif 4 lleva los titulares públicos, los títulos de página y de sección y el saldo principal, en peso 400 o 500. IBM Plex Sans cubre el trabajo cotidiano en 400 a 600. Next.js autoaloja ambas familias. Los títulos de página se ajustan entre 28 y 40 px, las entradas conservan 16 px con peso 400 y los importes usan cifras tabulares. Sin tracking negativo fuera de los titulares grandes.

## Layout

### Inicio

Orden fijo: hero dividido (titular, una frase y dos acciones a la izquierda, estado de cuenta a la derecha), «Del adeudo al pago», «Habla o escribe para avanzar», banda de cierre y pie. El titular, la frase y «Crear cuenta» caben sin desplazar a 1280 × 800. El contenedor es de `max-w-7xl` en todas las secciones. Desde `lg`, el título de «Del adeudo al pago» acompaña la lista con `position: sticky`. La instrucción y la revisión usan columnas de 1.15 y 1, así no se leen como dos tarjetas iguales. La banda de cierre ocupa todo el ancho en petróleo, sin caja redondeada.

### Panel

El nombre del negocio va en la cabecera del espacio de trabajo. La navegación tiene dos filas por debajo de 24 rem, una fila con iconos en tamaños intermedios y una barra lateral desde 64 rem. La gráfica de Resumen incluye un recuento legible para cada estado. Los listados usan renglones que se apilan según su ancho. En Intelligence, el editor precede a los atajos y a la conversación en el orden de lectura.

## Signature

Un total que cierra una cuenta lleva doble regla contable (`.ui-total`): el saldo total del Resumen y el «Por cobrar» del estado de cuenta en Inicio. No se usa en otras cifras.

## Elevation & Depth

Separa grupos por espacio y borde. Reserva la sombra suave de `ui-elevated` para formularios, composición y revisión.

## Shapes

Los controles tienen 4 px de radio, los paneles 6 px y las etiquetas de estado 2 px. El registro es el de un estado de cuenta: reglas finas, sin píldoras. Las acciones principales conservan 48 px de alto y muestran un contorno al recibir foco por teclado.

## Components

Hay un solo primario por superficie: `ui-button-primary` (verde de acción) sobre papel y lienzo, y `ui-button-inverse` (papel con texto de tinta) sobre petróleo, donde el verde no se distingue del fondo. Reutiliza `WorkspaceShell`, `PageHeader`, `SectionCard`, `EmptyState` y los controles `ui-*`. Para cambiar entre capturas e historiales usa enlaces con `aria-current`. VARK Confirm usa el petróleo para presentar la operación a pantalla completa. Las advertencias y cifras se agrupan en papel. El pie ofrece deslizamiento y alternativa con botón. [VARK Motion System](docs/VARK_MOTION_SYSTEM.md)

## Motion

Todo el movimiento usa una sola curva (`--motion-ease`, de salida fuerte) y anima únicamente `transform`, `opacity`, color y `filter`. El panel es una herramienta y usa tiempos cortos: de 80 a 300 ms. El inicio se ve una vez por visita y usa tiempos de presentación en `.vark-landing`: entradas de 720 ms con 90 ms de escalonado y la doble regla trazada en 900 ms. Con `prefers-reduced-motion: reduce` todos los tokens valen 0 y nada se mueve. El contenido que aparece al desplazar parte de 0.4 de opacidad para que se lea aunque no entre en vista. [VARK Motion System](docs/VARK_MOTION_SYSTEM.md)

## Do's and Don'ts

- Da prioridad al siguiente paso del comerciante y deja visibles los estados financieros.
- Reserva la decoración para superficies donde aporte información. Mantén el panel enfocado en las tareas del negocio.
- Las etiquetas, encabezados de tabla y metadatos van en IBM Plex Sans, un paso más pequeños, en minúscula inicial y sin tracking. No pongas rótulos sobre los titulares ni uses mayúsculas espaciadas, puntos medios entre metadatos o flechas pegadas al texto de un enlace.
- Los iconos son trazos de `WorkspaceGlyph` (1.65 de grosor). No uses emojis ni signos tipográficos (`↓`, `+`, `↶`) como iconos.
- No inventes cifras, testimonios ni logotipos. Los datos de ejemplo se rotulan como tales («Datos de ejemplo»).
- Los titulares usan `text-wrap: balance` y los párrafos `text-wrap: pretty`, para que ninguna línea termine con una sola palabra.
