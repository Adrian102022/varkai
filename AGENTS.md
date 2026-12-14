# Trabajo en VARK AI

## Antes de cambiar el proyecto

1. Lee `AGENTS.md`.
2. Lee [el contexto y la continuidad](docs/CONTEXTO_Y_CONTINUIDAD.md).
3. Lee [el historial de cambios](docs/CHANGELOG.md).
4. Revisa el [maestro del proyecto](VARK_AI_documentacion_v3/00_DOCUMENTOS_MAESTROS/VARK_AI_PROYECTO.md), el [maestro de mercado, producto y UX/UI v3](VARK_AI_documentacion_v3/00_DOCUMENTOS_MAESTROS/VARK_AI_DOCUMENTO_MAESTRO_MERCADO_PRODUCTO_UX_v3.md) y el [brief de benchmarking](VARK_AI_documentacion_v3/02_CONTEXTO/contexto_benchmark_pos.md).
5. Inspecciona el código y verifica cualquier función que la documentación marque como terminada.
6. Ejecuta `git status --short --branch` y revisa los últimos commits con `git log -5 --oneline`. Si la rama todavía está vacía, registra ese estado.
7. Identifica la última IA que trabajó y qué dejó hecho, pendiente o sin verificar.
8. Continúa desde el estado comprobado y respeta la etapa que el usuario pidió.

## Decisiones del proyecto

- El MVP ayuda a pequeños comercios mexicanos a registrar adeudos, consultar saldos, solicitar cobros CoDi y verificar pagos mediante Pey. El POS completo queda fuera del MVP.
- La IA interpreta. El servidor valida permisos, importes y confirmaciones, y obtiene los datos financieros de sus fuentes autorizadas. Un pago confirmado requiere evidencia verificada del proveedor.
- El mini chat, Intelligence y Voice comparten la [política de alcance](docs/VARK_INTELLIGENCE.md#política-de-alcance). Añade intenciones solo para operaciones reales. Aplica la clasificación antes de las herramientas y de VARK Confirm, con respuestas de rechazo controladas por la aplicación.
- Usa credenciales y documentación autorizadas para cada integración. Mantén los secretos fuera de Git y del chat. Para publicar o hacer push, consulta al usuario si aún no lo ha autorizado.
- Para UI o textos, localiza las skills Humanizer y Design UX/UI, lee sus instrucciones y registra cuáles usaste. Consulta el [sistema de diseño vigente](docs/DESIGN_SYSTEM.md) y la [guía UX/UI](docs/UX_UI_GUIDELINES.md). Mantén texto editable como alternativa a voz y solicita el micrófono después de una acción del usuario.

## Skills de diseño

- Trata las pantallas autenticadas como herramientas operativas. Lee [el contexto del producto](PRODUCT.md) y [la referencia visual](DESIGN.md). Conserva Next.js App Router y los contratos funcionales. La documentación visual describe el sistema vigente y orienta el trabajo. Puedes cambiar layouts, navegación, jerarquía, componentes, tokens y movimiento cuando mejore una tarea del comercio. Registra el motivo y actualiza las referencias afectadas.
- Usa `$impeccable audit` para comprobar accesibilidad, consistencia, reflujo y rendimiento. Reproduce los hallazgos en el navegador y entrega las prioridades antes de editar cuando se solicite una auditoría.
- Usa `$design-taste-frontend` para jerarquía, densidad, alineación y dirección visual. En el panel privado, aplica sus criterios de refinamiento a los datos y tareas del comercio. Los patrones de landing, imágenes promocionales y efectos decorativos se reservan para superficies que los necesiten.
- Usa `$emil-design-eng` si un control necesita retroalimentación, una transición interrumpible o una señal de estado. Toma VARK Motion System como punto de partida y ajústalo cuando el flujo lo necesite. Conserva el foco, la legibilidad de los importes y la alternativa con movimiento reducido. Evalúa el coste antes de añadir trabajo por fotograma o dependencias.
- Combina las skills en ese orden para una revisión integral. UI/UX Pro Max aporta comprobaciones de accesibilidad y responsive, Humanizer revisa el español de México y Web Design Guidelines complementa la verificación técnica. Usa React View Transitions solo si la tarea pide una transición de navegación que la app ya pueda sostener. Registra una sola vez cada hallazgo.
- Usa las herramientas de auditoría de forma explícita, con datos ficticios y sin modificar la configuración de hooks. Para propuestas financieras conserva VARK Confirm, las validaciones del servidor y la evidencia de VARK Verify. Documenta alcance y método en [Skills y auditoría inicial](docs/DESIGN_ENGINEERING.md).

## Al terminar cada tarea

- Actualiza [CONTEXTO_Y_CONTINUIDAD.md](docs/CONTEXTO_Y_CONTINUIDAD.md) con el estado real, los archivos modificados, las pruebas ejecutadas y sus resultados, los errores, los pendientes y el siguiente paso.
- Añade una entrada a [CHANGELOG.md](docs/CHANGELOG.md) con la fecha, la IA, los cambios y su verificación. Conserva las entradas anteriores y registra el motivo de cualquier cambio de una decisión importante.
- Informa qué verificaste y qué sigue pendiente. Mantén este protocolo en los siguientes prompts y relevos.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
