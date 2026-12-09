# Sistema visual de VARK AI

VARK Classic es la apariencia inicial de la interfaz de trabajo. En Preferencias, cada persona puede elegir su paleta y modo de visualización. Las superficies de revisión y del asistente mantienen un fondo de énfasis oscuro. El símbolo de tres barras y la tipografía de portada mantienen la identidad. [Evolución visual](DESIGN_ENGINEERING.md).

## Fundamentos

| Decisión | Aplicación |
| --- | --- |
| Superficies | Fondo, tarjeta, superficie elevada, navegación y campos conservan sus funciones en las cinco paletas. La base clara de VARK Classic combina crema `#f7f5ee` con petróleo `#102f2b`. |
| Color | Los acentos identifican acciones y selecciones. Verde, azul, ámbar y rojo se reservan para éxito, información, advertencia y error en los indicadores de estado, siempre con texto o icono. |
| Tipografía | Georgia para títulos editoriales. Pila local del sistema en el panel, títulos fluidos entre 28 y 42 px, controles entre 13 y 16 px y cifras tabulares para importes. |
| Forma | Controles de 9 px y paneles de 14 px. Las sombras se reservan para elementos flotantes. |
| Espaciado | Márgenes fluidos de 16 a 48 px. La composición cambia según el contenido y el ancho disponible. |
| Iconos | Usa el trazo de WorkspaceGlyph para navegación y acciones. Conserva las tres barras de Brand y las etiquetas de las acciones. |

Las paletas viven en [themes.css](../app/themes.css), los estilos compartidos en [globals.css](../app/globals.css) y las señales de movimiento en [motion.css](../app/motion.css).

## Apariencia por cuenta

| Tema | Claro, fondo y acción | Oscuro, fondo y acción | Dirección |
| --- | --- | --- | --- |
| VARK Classic | `#f7f5ee` y `#0b6046` | `#0c1412` y `#3cd49a` | Crema, petróleo y verde |
| Ocean Blue | `#f0f5fa` y `#1a549e` | `#0c1523` y `#8bbfff` | Fondos claros, azul marino y azul |
| Lavender | `#f5f2f8` y `#61369e` | `#17121f` y `#caa7ff` | Neutros suaves, violeta y lavanda |
| Terracotta | `#f8f1e7` y `#934322` | `#1c1512` y `#ffb18d` | Arena, marrón y terracota |
| Graphite | Paleta oscura fija | `#111518` y `#73dce8` | Grafito oscuro y cian |

**Claro**, **Oscuro** y **Automático** son independientes del tema de color. Automático sigue el sistema con CSS `color-scheme` y `light-dark()`. Graphite se muestra en oscuro y conserva el modo de la cuenta para cuando la persona elija otro tema. Restablecer VARK Classic conserva el modo. Las cuentas sin selección usan VARK Classic con modo Automático.

| Función | Variables CSS |
| --- | --- |
| Fondo, superficies y contornos | `--vark-canvas`, `--vark-paper`, `--vark-elevated`, `--vark-card`, `--vark-sidebar`, `--vark-input`, `--vark-line`, `--vark-field` |
| Lectura y superficies de énfasis | `--vark-ink`, `--vark-muted`, `--vark-petrol`, `--vark-petrol-ink`, `--vark-on-dark`, `--vark-nav` |
| Acción, énfasis, selección y foco | `--vark-action`, `--vark-action-ink`, `--vark-action-hover`, `--vark-mint`, `--vark-mint-ink`, `--vark-mist`, `--vark-focus` |
| Estados y gráfica de adeudos | `--vark-success-*`, `--vark-info-*`, `--vark-warning-*`, `--vark-error-*` y `--vark-chart-paid` |

El layout de `/app` lee la fila de `public.user_preferences` y renderiza `data-theme` y `data-mode` desde el servidor. El panel, los elementos flotantes y las miniaturas comparten las mismas variables. El selector aplica la elección de inmediato y serializa escrituras. Si falla el guardado, restaura la última selección confirmada y anuncia el error. El menú conserva el acceso rápido al modo.

La migración [Preferencias de apariencia](../supabase/migrations/20261205213000_preferencias_apariencia.sql) añade `theme_id` y `color_mode` a la fila por usuario. La acción del servidor valida el catálogo, y PostgreSQL valida ambas columnas. `save_appearance_preference` ejecuta con el rol del usuario de la sesión y queda sujeta a la política RLS existente. Cada escritura actualiza solo los valores de apariencia solicitados. Voice sigue guardando `voice_autoplay` en la misma fila.

Supabase devuelve la preferencia guardada al volver a cargar el panel o al iniciar sesión en otro dispositivo. Los modos anteriores almacenados solo en el navegador no se importan a la cuenta.

El selector se probó en Chromium con los cinco temas y los tres modos a 320, 390, 768, 1024 y 1440 px. En las nueve paletas resultantes, el mínimo de los pares medidos fue de 5.30:1 para texto y de 3.41:1 para controles y foco. [WCAG 2.2](https://www.w3.org/TR/WCAG22/#contrast-minimum).

Capturas de Preferencias a 1440 px. [VARK Classic](capturas/apariencia/classic.png), [Ocean Blue](capturas/apariencia/ocean.png), [Lavender](capturas/apariencia/lavender.png), [Terracotta](capturas/apariencia/terracotta.png) y [Graphite](capturas/apariencia/graphite.png).

Para incorporar una paleta, añade su nombre e identificador al [catálogo](../lib/theme/theme.ts), sus valores en `themes.css` y el identificador en la restricción con una migración incremental. El selector genera la tarjeta desde el catálogo. Ejecuta `node tests/ui/focus-contrast.mjs` y verifica los colores calculados y el reflujo en el navegador.

## Patrones

| Superficie | Patrón vigente |
| --- | --- |
| Navegación | WorkspaceShell, selector compartido y navegación lateral desde 1024 px. Debajo, barra inferior y menú Más. |
| Asistente flotante | VARK AI abre la conversación. El botón circular abre el micrófono y muestra el estado del turno. El grupo usa los tokens de cada paleta y reserva espacio al final de la página, por encima de la navegación móvil. |
| Formularios y filtros | Botones e inputs compartidos. Búsqueda junto al listado. Opciones secundarias en un detalle desplegable. Las pantallas de acceso usan AuthFrame. |
| Listas y tablas | Divisiones por fila, acciones con texto y columnas según espacio. En móvil se priorizan concepto, estado e importe. |
| Conversación | Historial, compositor y consultas rápidas. Las respuestas de texto fluyen en el historial. Las métricas usan un bloque común y las propuestas tienen estado visible. |
| Resumen | Una banda con saldo, cobrado hoy, clientes con saldo y abonos. La gráfica explica los recuentos por estado y las filas muestran vencimientos y actividad. |
| Cobros | Conceptos a todo el ancho con subtotales por fila. Datos y modalidad se muestran en paneles de igual ancho cuando hay espacio y se apilan en móvil. El resumen deja el total y la acción antes del seguimiento. QR conserva zona blanca, estado y referencia. Verify conserva el historial y la evidencia. |
| VARK Confirm | Diálogo centrado en escritorio y panel de pantalla completa en móvil. Las acciones de revisión y autorización conservan su posición. El botón es alternativa al gesto. |
| Ficha 360 del cliente | Encabezado con estado comercial y acciones, cuatro indicadores, pestañas por URL (`seccion`) y línea de tiempo con marcador por tipo. En móvil las pestañas usan `.vark-profile-tabs`, una fila de cinco columnas sin desbordar. Los filtros internos usan `.vark-filter-chip` con `aria-current`. [VARK Customers](VARK_CUSTOMERS.md) |
| Accesibilidad | Objetivo WCAG 2.2 AA. Foco con contraste en papel y petróleo, lectores de pantalla, reflujo sin desplazamiento de página lateral y movimiento reducido. |

Los cambios de composición, densidad, color o interacción deben responder al recorrido. Conserva la semántica de los estados, el negocio activo y las validaciones que protegen la operación.
