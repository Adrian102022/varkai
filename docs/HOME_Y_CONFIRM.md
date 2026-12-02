# Portada de producto y VARK Confirm

1 de diciembre de 2026 · Codex

## Auditoría y cambios

| Antes | Después | Criterio |
| --- | --- | --- |
| La prueba de dictado ocupaba la pieza visual principal del inicio. | El hero muestra una vista estática del Resumen con saldos, vencimientos y movimientos ficticios. **Crear cuenta** abre el registro y **Ver cómo funciona** lleva al flujo de cobranza. | La jerarquía prioriza el propósito del producto. La agrupación por tarea y la separación de las dos acciones reducen la carga de lectura. |
| La explicación breve del inicio recorría tres categorías de registros. | La portada explica el recorrido desde el adeudo hasta el pago, presenta los módulos en su contexto y describe el uso de voz o texto dentro del producto. | Las etiquetas coinciden con las del espacio de trabajo. Los pasos ordenan las capacidades según el recorrido del comerciante. |
| VARK Confirm ya usaba un diálogo que ocupaba la ventana. La autorización estaba disponible con una pulsación en el pie. | El diálogo usa la pantalla completa en petróleo. El nombre de la operación, concepto e importe se leen primero. Advertencias, cliente, método, calendario y saldo conservan su lugar en el resumen. El pie ofrece el gesto, una alternativa, corrección y cancelación. | Proximidad y similitud al agrupar los datos. Un control principal y acciones secundarias diferenciadas. Texto, foco y estado claros junto al sonido. |
| El cambio de estado se comunicaba en pantalla. | Una señal breve acompaña la apertura cuando Web Audio está disponible. El resultado se anuncia y recibe foco. | Retroalimentación perceptible por más de un canal. |

El adjunto dejó vacías las dos rutas de imágenes. La revisión partió de la interfaz comprobada y de sus capturas del Prompt 022. [Inicio previo](capturas/prompt-022/despues/inicio-1440.png) · [Confirm previo](capturas/prompt-022/despues/confirm-390.png)

## Gesto y alternativa

La empuñadura de 48 px sigue el puntero desde su posición de inicio. El evento de liberación dentro del riel solicita autorización si alcanzó al menos el 90 % del recorrido. Un toque, una liberación corta o fuera del riel y la cancelación del puntero devuelven la empuñadura al inicio. La vigencia se comprueba de nuevo en el momento de enviar y la acción de servidor recibe la propuesta original con su huella.

**Autorizar sin deslizar** abre una segunda acción que muestra el importe. El foco cae primero en la instrucción de esa alternativa. Tab llega al botón final. El gesto se presenta como acción visual, mientras que el botón nativo aporta la alternativa para teclado, lector de pantalla y puntero simple. El título recibe foco al abrir el diálogo y Escape conserva su recorrido de cancelación. [WCAG 2.2 sobre movimientos de arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)

## Aviso sonoro y movimiento

Se prepara un `AudioContext` en el gesto que inicia la solicitud de revisión, antes de esperar la respuesta del servidor. Una vez abierto el diálogo se reproducen dos tonos suaves, con una duración total de 300 ms, si el contexto está activo. Si el navegador bloquea el audio o carece de Web Audio, el mismo título, aviso y resumen siguen disponibles. La señal no necesita descargar archivos ni pedir permisos de micrófono. [Política de reproducción de Chrome](https://developer.chrome.com/blog/autoplay/)

La portada escalona título, explicación y acciones. El Resumen de ejemplo y la tarjeta de Confirm entran con desplazamiento breve. El gesto responde al puntero sin transición durante el arrastre y vuelve suavemente al inicio si se suelta antes de tiempo. Con `prefers-reduced-motion` solo queda el desplazamiento directo que produce el usuario.

## Archivos

| Archivo | Cambio |
| --- | --- |
| `app/page.tsx` | Portada, vista de producto, recorrido de cobranza y llamadas a la acción. |
| `app/globals.css`, `app/motion.css` | Superficie de ejemplo, riel, foco y transiciones. |
| `components/confirm/vark-confirm.tsx` | Diálogo inmersivo, resumen, vigencia, foco y resultado. |
| `components/confirm/authorize-control.tsx` | Captura del puntero y alternativa de dos pasos. |
| `components/confirm/confirmation-cue.ts` | Preparación y reproducción del aviso mediante Web Audio. |
| `components/agreements/agreement-form.tsx`, `components/intelligence/panel.tsx` | Preparación de audio en los puntos de entrada de VARK Confirm. |
| `DESIGN.md`, `docs/DESIGN_SYSTEM.md`, `docs/VARK_MOTION_SYSTEM.md`, `docs/DESIGN_ENGINEERING.md`, `docs/CHANGELOG.md`, `docs/CONTEXTO_Y_CONTINUIDAD.md` | Sistema visual, movimiento, método de diseño y relevo. |

## Validación

La aplicación se verificó con datos ficticios, Supabase Local y el intérprete operativo. Impeccable revisó la implementación. Design Taste orientó la composición. Emil cubrió captura, retorno del control y movimiento reducido. UI/UX Pro Max aportó la comprobación del gesto alternativo. Humanizer y Web Design Guidelines se aplicaron al texto, foco y estados. React Best Practices guio el uso de referencias para los datos transitorios del arrastre. Computer Use comprobó visualmente la portada y el foco del enlace interno.

| Prueba | Resultado |
| --- | --- |
| ESLint, TypeScript y build de Turbopack | Aprobados. |
| Pruebas de dominio, voz, pagos y benchmarks | 102 aprobadas con Supabase Local. |
| Impeccable y contraste | Cero avisos del detector. El contraste de foco fue 5.26:1 en claro y 10.02:1 en petróleo. Pasaron los pares de texto y estados de la prueba existente. |
| Responsive | Portada y Confirm verificados a 320, 375, 390, 768, 1024 y 1440 px. Sin desbordamiento horizontal. El diálogo y su pie ocuparon la ventana. El resumen se pudo desplazar por teclado a 320 × 620 px. |
| Navegación y teclado | **Ver cómo funciona** enfoca el destino y la llamada principal abre el registro. Confirm enfoca el título. La alternativa nativa requiere dos acciones y **Corregir** devuelve el foco y el borrador al asistente. |
| Prevención de errores | Toque, arrastre parcial, liberación fuera del riel y cancelación del toque no autorizaron. Un gesto táctil completo registró un solo adeudo de $120.00 MXN. Una propuesta CoDi vencida quedó sin acción de autorización y Escape cerró la revisión. |
| Acuerdo y abono | El botón alternativo guardó una promesa de $200.00 MXN sin variar el saldo de $1,800.00 MXN. El abono se revisó y regresó a edición sin registrarse. |
| Sonido y movimiento reducido | Chrome inició un oscilador una sola vez al abrir un acuerdo. Con Web Audio ausente, el gesto y el resultado siguieron disponibles. Se observaron cero animaciones activas de entrada en portada y Confirm en modo reducido. |

[Portada móvil](capturas/home-confirm/home-390.png) · [Portada de escritorio](capturas/home-confirm/home-1440.png) · [Confirm móvil](capturas/home-confirm/confirm-acuerdo-390.png) · [Confirm de escritorio](capturas/home-confirm/confirm-acuerdo-1440.png) · [Alternativa al gesto](capturas/home-confirm/confirm-alternativa-390.png)

Queda pendiente escuchar la señal en dispositivos físicos y repetir la prueba con lector de pantalla y Safari móvil. La prueba de Chrome instrumenta el inicio del oscilador, el contexto sin Web Audio y los efectos de la autorización en la base local.
