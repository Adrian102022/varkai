# Sistema visual de VARK AI

La interfaz de trabajo usa fondos claros y reserva el petróleo para momentos enfocados, como VARK Confirm y el acceso al asistente. El símbolo de tres barras, la menta y la tipografía de portada mantienen la identidad. Este documento describe el sistema vigente y admite cambios que mejoren las tareas del comercio. [Evolución visual](DESIGN_ENGINEERING.md).

## Fundamentos

| Decisión | Aplicación |
| --- | --- |
| Superficies | Tema claro por defecto en sistemas claros y modo oscuro nativo (`Claro`, `Oscuro` y `Automático`) con fondo oscuro verdoso `#0c1412`, tarjetas en `#121d1a`, superficie elevada en `#182723`, navegación en `#17372f` y divisiones `#263c35`. Los momentos enfocados (`VARK Confirm`, acceso al asistente y vistas previas) mantienen el color petróleo `#102f2b` / `#102822`. |
| Color | Verde primario `#0b6046` en claro y emerald-menta `#3cd49a` con texto `#071c15` en oscuro. Menta `#bdebd0` para énfasis y controles del asistente. Verde, azul, ámbar y rojo conservan contraste WCAG AA >= 4.5:1 en ambos temas. |
| Tipografía | Georgia para títulos editoriales. Pila local del sistema en el panel, títulos fluidos entre 28 y 42 px, controles entre 13 y 16 px y cifras tabulares para importes. |
| Forma | Controles de 9 px y paneles de 14 px. Las sombras se reservan para elementos flotantes. |
| Espaciado | Márgenes fluidos de 16 a 48 px. La composición cambia según el contenido y el ancho disponible. |
| Iconos | Usa el trazo de WorkspaceGlyph para navegación y acciones. Conserva las tres barras de Brand y las etiquetas de las acciones. |

Los tokens viven en [globals.css](../app/globals.css). Las transiciones y señales visuales viven en [motion.css](../app/motion.css).

## Patrones

| Superficie | Patrón vigente |
| --- | --- |
| Navegación | WorkspaceShell, selector compartido y navegación lateral desde 1024 px. Debajo, barra inferior y menú Más. |
| Formularios y filtros | Botones e inputs compartidos. Búsqueda junto al listado. Opciones secundarias en un detalle desplegable. Las pantallas de acceso usan AuthFrame. |
| Listas y tablas | Divisiones por fila, acciones con texto y columnas según espacio. En móvil se priorizan concepto, estado e importe. |
| Conversación | Historial, compositor y consultas rápidas. Las respuestas de texto fluyen en el historial. Las métricas usan un bloque común y las propuestas tienen estado visible. |
| Resumen | Una banda con saldo, cobrado hoy, clientes con saldo y abonos. La gráfica explica los recuentos por estado y las filas muestran vencimientos y actividad. |
| Cobros | Total visible antes de revisar. QR con zona blanca, estado y referencia. Verify conserva el historial y la evidencia. |
| VARK Confirm | Diálogo centrado en escritorio y panel de pantalla completa en móvil. Las acciones de revisión y autorización conservan su posición. El botón es alternativa al gesto. |
| Accesibilidad | Objetivo WCAG 2.2 AA. Foco con contraste en papel y petróleo, lectores de pantalla, reflujo sin desplazamiento de página lateral y movimiento reducido. |

Los cambios de composición, densidad, color o interacción deben responder al recorrido. Conserva la semántica de los estados, el negocio activo y las validaciones que protegen la operación.
