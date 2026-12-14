# Skills de diseño y auditoría de VARK Intelligence

30 de noviembre de 2026 · Codex

## Instalación y uso

Las tres skills están en `C:/Users/adria/.agents/skills`. Codex detectó una entrada habilitada por nombre desde `D:/Hackathon`, sin errores de carga para estas tres. Los recursos de los paquetes quedan fuera del repositorio. `AGENTS.md` define cómo se aplican en VARK y `PRODUCT.md` y `DESIGN.md` recogen el producto y el sistema visual existentes para Impeccable.

| Skill | Cuándo usarla en VARK | Origen fijado y verificación |
| --- | --- | --- |
| `$impeccable audit` | Antes de intervenir una pantalla. Revisar accesibilidad, consistencia, reflujo y rendimiento. Confirmar en navegador los hallazgos que afecten al usuario. | Skill 4.12.1. El motor Windows 0.1.33 coincide con el SHA-256 del manifiesto oficial. `context` resolvió los dos documentos de VARK y la ruta. `detect --json` se ejecutó sobre cinco archivos del asistente. [Paquete oficial](https://github.com/pbakaus/impeccable/tree/5b00d74e3b1cf63755ddba87c59fc85b0b6eed43/.agents/skills/impeccable) |
| `$design-taste-frontend` | Al definir jerarquía, composición y densidad. Dar protagonismo a la tarea y a los datos. Conservar la tipografía de sistema, petróleo, menta y superficies cálidas. | Taste 2.5.1. El catálogo `start.mjs types --page software` funcionó con Node. La adaptación retira el hook de Claude y aclara que las pantallas operativas usan los componentes y criterios del proyecto. [Paquete oficial](https://github.com/Leonxlnx/taste-skill/tree/952435f63acece7d2fcb4b4d3c1786c1c43603e0/skills/taste-skill) |
| `$emil-design-eng` | Al revisar pulsación, aparición, interrupción y feedback. Retener el foco, respetar el movimiento reducido y mantener legibles las cifras. | Skill de instrucciones. Pasó el validador y se aplicó al análisis de la onda y los avisos de estado. Sus dos referencias de coreografía apuntan al archivo oficial fijado. [Paquete oficial](https://github.com/emilkowalski/skills/tree/cdc447ac47ade70daa931b5134a56f9ba0b26e95/skills/emil-design-eng) |

### Cómo se combinan

1. **Impeccable** encuentra problemas verificables y ayuda a priorizarlos. Usa UI/UX Pro Max para revisar teclado, accesibilidad y tamaños. Web Design Guidelines complementa la revisión técnica. Registra cada hallazgo una vez.
2. **Taste** orienta la composición después de entender la tarea. En el panel autenticado, conserva `WorkspaceShell`, `PageHeader`, `SectionCard` y los controles `ui-*`. Usa Humanizer para que alertas, estados e instrucciones se entiendan en español de México.
3. **Emil** define qué transiciones aportan información. Aplica las duraciones y curvas de `app/motion.css` y usa transiciones de opacidad o transformación cuando corresponda. React View Transitions se reserva para un trabajo específico de navegación. En confirmaciones financieras, los importes y los botones deben quedar disponibles en cuanto aparezcan.

Las tres pasaron `quick_validate.py`. Se usa revisión manual de Impeccable y no se añadieron hooks, plugins, dependencias de la app ni cambios de configuración de las skills previas. La auditoría de rutas privadas usa la sesión de prueba del navegador integrado. Los chequeos de Taste para sitios públicos tienen criterios de hero, fotografía y efectos que quedan fuera de la interfaz operativa.

## Auditoría inicial de `/app/inteligencia`

Revisé el estado inicial y el cambio a demo en el navegador integrado de Codex, con el negocio ficticio **VARK Voz QA** y el servidor de desarrollo en localhost. Medí el DOM a 320 × 720, 390 × 844, 1 024 × 768 y 1 280 × 720 px. Observé el diseño en escritorio y a 390 px, comprobé el orden de tabulación y contrasté el render con el código y los tokens. Cambié de modo con un borrador ficticio sin enviar instrucciones ni activar el micrófono.

**Integridad del diseño.** El sistema ya es coherente con VARK. La navegación petróleo y la selección menta identifican el espacio activo. Las superficies claras, la tipografía del sistema y los radios compartidos mantienen una jerarquía predecible. El problema principal está en cuánto espacio se ocupa antes de la primera acción, especialmente al escribir en móvil.

### Hallazgos y propuestas

| Prioridad | Actual | Propuesta | Beneficio |
| --- | --- | --- | --- |
| Alta | A 390 × 844, **Enviar instrucción** empieza en y=881 y **Consultas rápidas** en y=979. A 320 × 720 empiezan en y=1005 y y=1103. Incluso a 1 280 × 720 el botón empieza en y=727. | Acercar el campo editable y el botón de envío a **Hablar**. Reducir el espacio del saludo, reunir los controles del turno e integrar dos o tres consultas como atajos junto al campo en móvil. Mantener los demás accesos disponibles. | Permite actuar en el primer pantallazo con voz o texto, con menos desplazamiento. |
| Alta | Al activar **Probar demo de voz**, el borrador desaparece. El código también vacía el historial visible al cambiar de modo. | Mantener borrador e historial en estados separados para operación y demo. Restaurar los de cada modo al volver y mantener los datos ficticios dentro de la demo. | Evita que probar la demo haga perder trabajo. |
| Media | El nombre del negocio aparece dos veces y el rótulo **Intérprete de prueba** compite con **Probar demo de voz** y con el título del asistente. También se repite el aviso de autorización. | Mostrar el negocio junto a la navegación o el selector. Reservar un distintivo de modo para la demo activa. Dejar una indicación breve sobre autorización junto al compositor y conservar el detalle dentro de VARK Confirm. | Reduce la carga de lectura y aclara en qué modo se está trabajando. |
| Media | El código muestra **Pensando** y **Consultando el negocio…** en dos regiones de estado durante un turno. La onda ocupa una fila móvil aunque el micrófono esté inactivo. | Consolidar el anuncio de espera y reservar una zona compacta para el indicador. Mostrar amplitud solo durante la captura y usar una señal estática en reposo y con movimiento reducido. | Reduce la carga visual y evita presentar dos mensajes para la misma espera. Validar anuncios con lector de pantalla. |

Referencias del código para la siguiente fase. [Panel de conversación](../components/intelligence/panel.tsx#L229) · [Control de voz](../components/voice/vark-voice.tsx#L192) · [Shell del negocio](../components/workspace-shell.tsx#L55)

### Comprobaciones y límites

- No hubo desbordamiento horizontal inicial en las cuatro ventanas. El botón de envío mide 48 px de alto. Se observó foco visible en la conversación, **Hablar**, la casilla de revisión y el campo editable.
- Pasaron `npm run lint` y `node tests/ui/focus-contrast.mjs`. El contraste del foco fue 5.39:1 en claro y 10.41:1 en oscuro. La prueba cubrió también pares de texto, estado y borde del campo. Se comprobó que los 14 valores de color, radio y pila tipográfica de `DESIGN.md` coinciden con `app/globals.css`.
- El detector estático de Impeccable devolvió cero avisos en los cinco archivos examinados. Los problemas de altura y pérdida de borrador se reprodujeron en el navegador.
- La revisión de rendimiento fue de código. El panel usa tipografía del sistema. La onda actualiza hasta 24 barras durante la captura y el resto de transiciones usa mayormente opacidad y transformación. Falta medir el rendimiento del dictado en hardware de uso. También quedan pendientes un lector de pantalla, el teclado móvil real y los turnos de voz y confirmación en esta ronda.

La siguiente revisión visual debe priorizar el compositor móvil y la recuperación del borrador al salir de la demo. Validar luego teclado y movimiento reducido, con el recorrido de VARK Confirm y un negocio ficticio. Esta ronda se limitó a la instalación, la configuración y la auditoría.

## Prompt 022 · Implementación y verificación

Impeccable cargó el contexto y revisó `app` y `components`. Design Taste orientó la jerarquía editorial del inicio y las superficies de trabajo. Emil definió la entrada del gráfico, las señales de espera y el movimiento de diálogos. UI/UX Pro Max aportó la comprobación de foco visible y sin obstrucciones. Humanizer y Web Design Guidelines guiaron rótulos, mensajes y controles en español de México. React Best Practices se aplicó a datos de sesión, estado y fronteras servidor/cliente. Computer Use comprobó el acceso al dictado y Chrome automatizado permitió repetir la matriz con Supabase Local. [Informe y capturas](PROMPT_022_PRUEBAS.md)

## Corrección del inicio y de VARK Confirm

La revisión de accesibilidad y reflujo se concentró en dos superficies. Impeccable y Design Taste guiaron la presentación del Resumen en la portada. Emil y UI/UX Pro Max se aplicaron al arrastre, su alternativa y el retorno al inicio. Humanizer, Web Design Guidelines y React Best Practices se aplicaron a textos, foco y estado transitorio. Computer Use comprobó el destino y el foco de **Ver cómo funciona**. [Auditoría y pruebas](HOME_Y_CONFIRM.md)

## Recuperación de QR CoDi · 2026-12-03

Humanizer y Design Taste guiaron el mensaje de disponibilidad de QR en el formulario existente. Se revisó por código que se mantenga la revisión del importe y del concepto antes de emitir. La verificación funcional se hizo con el build y pruebas HTTP y SQL con credenciales ficticias. [Flujo de VARK Pay](VARK_PAY.md)

## 2026-12-02 · Configuración, equipo y reversión de abonos

Se aplicaron Impeccable, Design Taste Frontend, UX Designer y Humanizer a la interfaz. Se reutilizaron WorkspaceShell, los controles del sistema visual y VARK Confirm. En Chromium se verificaron el reflujo de configuración a 390 px, la aceptación de una invitación a 1280 px y la autorización de una reversión con teclado. Se usaron cuentas y movimientos ficticios.

## 2026-12-03 · Integración local de operación del negocio

UI/UX Pro Max y Humanizer guiaron la revisión de etiquetas, jerarquía, foco y mensajes. React Best Practices orientó la revisión de componentes y acciones de servidor. Vercel Verification y Computer Use comprobaron en el navegador la configuración, la invitación, el borrador y la alternativa accesible de VARK Confirm con datos ficticios. Se verificó el ajuste de saldo y la conservación de ambos movimientos en el historial.

## 2026-12-02 · Portada y Resumen

Se recuperaron del respaldo local los cambios de Portada, Resumen y navegación. El trabajo original usó MotionSites, Unslop, Impeccable y Humanizer. Esta revisión verificó carga de la imagen, reflujo a 320, 390, 768, 1024 y 1440 px, navegación con teclado y la alternativa con movimiento reducido en Chromium. Axe quedó sin infracciones a 390 y 1440 px en ambas pantallas. La revisión usó cuentas ficticias. Las capturas del respaldo están en `docs/capturas/redesign-ui/`.

## 2026-12-03 · Integración local de Portada y Resumen

Impeccable y UI/UX Pro Max guiaron la revisión de contraste, foco y reflujo. Design Taste Frontend mantuvo la foto y el ejemplo en la portada y priorizó el saldo y las acciones en el Resumen. React Best Practices orientó la revisión de los componentes de servidor, la imagen adaptable y la carga en paralelo de indicadores. Humanizer revisó los mensajes y las etiquetas en español de México.

El detector Impeccable revisó la portada, el Resumen, la navegación y el indicador de carga sin hallazgos estáticos. En Chromium, con dos negocios ficticios, se compararon las vistas a 390 y 1440 px y se midió el desbordamiento a 320, 390, 768, 1024 y 1440 px. Las acciones quedaron antes de la gráfica en móvil. Se comprobó el orden de navegación, el foco de los enlaces internos y que las rutas de Configuración, Intelligence, Acuerdos y Cobros conservaran el negocio elegido.

## 2026-12-02 · Reportes, notificaciones y preferencias

Se reutilizaron PageHeader, SectionCard y los controles del sistema visual, con los criterios de UX Designer, Humanizer e Impeccable. En Chromium a 390 px se verificaron las acciones de descarga e impresión, el aviso de cartera y la lectura y persistencia de la preferencia con datos ficticios.

## 2026-12-03 · Codex · PR #7 integrado en el proyecto principal

Impeccable y UI/UX Pro Max guiaron la revisión de reflujo y contraste. Design Taste Frontend mantuvo la jerarquía de las pantallas operativas. React Best Practices orientó la carga paralela y Humanizer revisó etiquetas y mensajes. El detector estático no reportó hallazgos. Se verificaron las tres pantallas a cuatro anchos con datos ficticios.

## 2026-12-03 · Codex · PR #8 integrado en el proyecto principal

React Best Practices orientó la revisión de la carga conjunta y el conteo en una sola consulta. Impeccable y Design Taste Frontend guiaron la revisión de la jerarquía y el comportamiento adaptable sobre las superficies existentes. Humanizer se usó en la documentación. El detector estático no reportó hallazgos. En Chromium se comprobó el reflujo a cinco anchos y el cambio de negocio con datos ficticios.

## 2026-12-04 · VARK AI Experience (botón flotante y mini chat global)

Impeccable y Design Taste Frontend orientaron la integración del lanzador flotante y el panel del mini chat con la paleta petróleo, menta y papel del sistema operativo existente. Emil Design Engineering definió la apertura origin-aware desde la esquina inferior derecha (`scale(0.96)` y desplazamiento breve con soporte para movimiento reducido) y la respuesta táctil de los controles. Humanizer guió los textos de bienvenida, contexto por sección y mensajes en español de México. En navegador con cuenta ficticia local se revisaron escritorio y móvil (`390x844`), foco por teclado, VARK Confirm y ajuste posterior del placeholder y separación del compositor móvil.

## 2026-12-04 · VARK Confirm táctil y panel multidispositivo VARK Pay

Emil Design Engineering e Impeccable guiaron la corrección del deslizador táctil de VARK Confirm (`touch-action: none`, barra proporcional `.vark-authorize-fill` y retroceso al cancelar) para mantener la respuesta continua del gesto y conservar la alternativa accesible y la legibilidad en movimiento reducido. Design Taste Frontend y Humanizer orientaron el panel `Cobros CoDi activos` en `/app/cobros` y `/app` con jerarquía centrada en estado, importe, referencia copiable, vigencia en vivo y vista ampliada del QR sin introducir ruido visual ni romper `WorkspaceShell`. En navegador se comprobó el arrastre en viewport móvil `390x844`, el cambio de estado de red y sincronización en vivo y el contraste de foco (`tests/ui/focus-contrast.mjs`). Queda pendiente probar el gesto táctil físico en Android Chrome e iPhone Safari reales.

## 2026-12-04 · Rediseño evolutivo de VARK AI

Se comparó la versión publicada en el commit 16253eab con el rediseño. La inspección inicial de Chromium usó cuentas y registros ficticios, con muestras a 390 y 1440 px. Se revisaron composición, foco, controles, semántica de estados, reflujo y continuidad al navegar. La muestra inicial recorrió 46 vistas. El detalle QR de prueba quedó fuera de esa muestra porque el build de producción restringe la simulación.

| Superficie | Diagnóstico inicial | Cambio aplicado |
| --- | --- | --- |
| Inicio público | La foto y el tablero ilustrado ocupaban el primer plano. La conversación aparecía después del flujo de cobranza. | El eslogan y una conversación de ejemplo explican la propuesta en el primer pantallazo. La foto acompaña el flujo de trabajo. |
| Acceso, registro y recuperación | El formulario y el bloque promocional quedaban unidos en una sola caja. | Se separó el espacio para escribir de la orientación. En móvil se prioriza el formulario. |
| Onboarding e invitaciones | La configuración inicial heredaba el mismo peso visual que el contenido de acceso. | El alta conserva su formulario y la orientación se ajusta al trabajo de incorporar un negocio. |
| Navegación | El selector se repetía en cada módulo y el cierre de sesión competía con los accesos principales en móvil. | Negocio y selector en la cabecera. Barra inferior con cuatro destinos y menú Más. Reportes, avisos y preferencias conservan navegación. |
| Resumen | Los accesos y el bloque de saldo competían. La gráfica aparecía antes de los vencimientos en móvil. | Banda de indicadores, acceso a VARK AI, vencimientos y actividad. Cobrado hoy usa la consulta de ingresos existente dentro del mismo alcance de negocio. |
| Intelligence y mini chat | El historial quedaba debajo del editor y los ejemplos. Los dos formatos usaban composiciones y colores distintos. | Historial y compositor contiguos. Tratamiento compartido para respuestas, métricas, errores y propuestas con pendiente explícita. |
| Voice y Confirm | Voz ocupaba otra caja en el editor. Confirm tomaba toda la pantalla incluso donde había espacio para revisar en diálogo. | Voz junto al compositor, con estado y revisión editable. Confirm centrado en escritorio y a pantalla completa en móvil, con gesto y botón alternativo. |
| Clientes y ficha | El directorio dedicaba dos bloques a título y búsqueda. Los saldos de ficha competían con los datos de registro. | Una bandeja de búsqueda y conteo. Ficha con saldo en una banda y continuidad a adeudos y acuerdos. |
| Adeudos y abonos | El estado se ofrecía en pestañas y en un filtro siempre desplegado. | Pestañas de acceso rápido, filtro desplegable y saldo alineado con estado, fecha y acciones. |
| Acuerdos | La agenda usaba varias tarjetas equivalentes antes del listado. | Banda de indicadores que sirve de filtro, seguida de lista y detalle. |
| Cobros, Pay y Verify | La captura duplicaba el total en dos posiciones. Los cobros activos aparecían antes del formulario. En el detalle, se repetía el importe confirmado. | Un solo total, captura primero, cobros activos en filas y QR al lado de estado e importe en escritorio. Verify separa comprobante, seguimiento cronológico y evidencia. |
| Reportes y avisos | La navegación solo permitía volver al Resumen. Las exportaciones quedaban debajo de los datos. | Navegación global, exportaciones en la cabecera y avisos compactos con la urgencia escrita. |
| Configuración y preferencias | Los ajustes de negocio y equipo se recorrían en una sola columna. Preferencias se abría fuera del marco. | Datos y equipo en paralelo cuando hay espacio. Preferencias vuelve al marco del negocio y conserva su alcance por cuenta. |

Se aplicaron Impeccable y Design Taste a la composición y se usó el detector de Impeccable sobre los archivos cambiados. Emil orientó tamaños táctiles, foco de vuelta a la conversación y señalización del gesto. UI/UX Pro Max y Web Design Guidelines guiaron las comprobaciones de reflujo, contraste y controles. Humanizer se aplicó a los textos en español de México. React Best Practices guió la conservación de consultas en servidor, lectura paralela y componentes cliente solo donde ya hay interacción. Se revisó React View Transitions. El alcance se resolvió con CSS, seguimiento de enlaces de Next.js y la preferencia de movimiento reducido, sin activar una opción experimental global.

Como referencias, se tomaron la reducción del peso visual de la navegación descrita por Linear y el uso de importes, identificadores y estados explícitos en el rastreo de pagos de Stripe. [Linear](https://linear.app/now/behind-the-latest-design-refresh) · [Stripe](https://docs.stripe.com/dashboard/search).

### Comprobaciones de interacción

En Chromium se verificaron el inicio de sesión, la búsqueda de clientes, la continuidad del borrador al volver de la revisión, la preferencia de voz y el cambio de negocio. En el asistente se consultó un saldo de datos ficticios, se abrió el mismo historial en la vista completa y se comprobó el retorno del foco al minimizar. Un gesto táctil sintetizado se interrumpió antes del umbral y volvió a cero. El botón alternativo autorizó un alta ficticia. VARK Verify mostró la evidencia de un pago simulado y retiró el QR mediante actualización en la misma vista.

El lint completo encontró dos errores en un script local preexistente. Con esa carpeta excluida, pasó. El detector de Impeccable quedó sin hallazgos después de documentar los tamaños y radios ya usados. El envío de voz, las cuentas de proveedor y un cobro real requieren pruebas independientes y quedaron fuera de este recorrido.

El build final se recorrió a 360, 390, 768, 1024, 1280 y 1440 px en Chromium. Las 144 mediciones conservaron su encabezado visible y respondieron 200, sin desbordamiento horizontal de página ni errores de JavaScript registrados. Las capturas comparativas corresponden a datos ficticios.

En modo local se comprobó también que el diálogo de QR ampliado y las acciones de VARK Confirm quedan contenidos en los seis anchos. La propuesta de prueba se canceló desde el diálogo.

## 2026-12-04 · VARK Resilient

La auditoría comenzó con una recarga de un formulario sin enviar. Chromium reprodujo la pérdida de texto a 390, 768 y 1440 px. Los otros problemas prioritarios fueron una espera sin plazo en el sondeo de Cobros y la ausencia de una señal global para datos potencialmente obsoletos. Se trabajó sobre el marco existente. Impeccable guio la auditoría, Design Taste y Emil Design Engineering el aviso y las microinteracciones, y Humanizer y UI/UX Pro Max los mensajes y estados de formulario. Se usaron las guías de Supabase para las comprobaciones de alcance y la información pública de Next.js para la PWA.

En Chromium se revisaron el aviso offline con foco visible, el borrador recuperado, la pantalla pública, el reflujo y los controles deshabilitados. El detector de Impeccable devolvió cero hallazgos en las nuevas superficies seleccionadas. El método y los resultados están en [VARK Resilient](VARK_RESILIENT.md#verificación-local-del-4-de-diciembre-de-2026).

## 2026-12-05 · VARK Dark

Impeccable orientó la auditoría de colores fijos, separación entre texto (`--color-ink`) y contenedores petróleo (`--color-petrol`), conservación del contraste en el QR CoDi y verificación WCAG AA para modo claro y oscuro en `tests/ui/focus-contrast.mjs`. Design Taste Frontend guio las capas de elevación (`canvas` -> `paper` -> `elevated`) y los acentos menta y emerald en oscuro sin invertir colores ni usar negros absolutos. Emil Design Engineering orientó el selector inmediato de tres opciones (`Claro`, `Oscuro`, `Automático`) en `ThemeSelector` con respuesta táctil breve, estado claro y respeto a `prefers-reduced-motion`. Humanizer revisó las etiquetas y mensajes de estado en español de México.

## 2026-12-05 · Acerca de VARK (`/app/acerca-de`)

Design Taste Frontend e Impeccable guiaron el encabezado petróleo con diagrama geométrico del ecosistema, la cuadrícula de los 8 módulos de VARK separada de los 11 proveedores tecnológicos auditados y la verificación de contraste y reflujo a 390, 768 y 1440 px en modo claro y oscuro. Emil Design Engineering definió la elevación sutil de tarjetas y la apertura limpia del diálogo `<dialog>` con retorno de foco y soporte para `prefers-reduced-motion`. Humanizer guio los textos comerciales en español de México dentro de cada ficha modal.

## 2026-12-05 · Apariencia por cuenta

La auditoría de Impeccable y la revisión con UI/UX Pro Max y Web Design Guidelines localizaron tres puntos en el selector anterior. La elección vivía en el navegador, el color y el modo compartían un valor, y las opciones simulaban radios sin navegación nativa con flechas. Design Taste Frontend orientó la cuadrícula y el peso de las muestras. Emil Design Engineering guio la aplicación inmediata, la retención de foco y el aviso de guardado sin animar toda la interfaz. Humanizer orientó las etiquetas y los mensajes en español de México.

Se usaron el detector de Impeccable sobre los archivos de apariencia, la matriz de contraste con las variables CSS y un recorrido de Chromium con cuentas ficticias en Supabase Local, teclado y movimiento reducido. El detector devolvió cero hallazgos. [Paletas y arquitectura](DESIGN_SYSTEM.md#apariencia-por-cuenta).

## 2026-12-05 · Captura en Cobros

Impeccable reprodujo el diseño previo en Chromium a 1440 y 390 px. En escritorio, conceptos ocupaba 669 px y la columna de registro 432 px. En móvil, el total aparecía antes de la captura. Design Taste Frontend guio la anchura de las filas y el equilibrio de los paneles. Emil Design Engineering orientó el orden del foco, la devolución al editar y el uso del movimiento existente. Humanizer, UI/UX Pro Max y Web Design Guidelines orientaron etiquetas, formularios, reflujo y teclado. La revisión de React Best Practices comprobó los nuevos límites de componentes y el uso de refs.

| Antes | Ahora | Motivo |
| --- | --- | --- |
| Total, datos y acción en una columna lateral | Conceptos a todo el ancho, dos paneles de igual ancho y resumen en el flujo | Mantener juntos los importes de cada fila y dejar el espacio inferior al asistente y la navegación. |
| Campos CoDi agrupados con las opciones de VARK Pay | Datos de cliente y adeudo en un panel. Canal y celular en Modalidad | Ordenar los datos de la solicitud sin alterar cómo se validan o se envían. |
| La edición de una solicitud CoDi retiraba el control enfocado | El foco vuelve al botón Revisar solicitud | Retomar la operación con el teclado sin volver a recorrer el formulario. |

El detector de Impeccable devolvió cero hallazgos en los archivos de la captura. Se revisó el contraste en los tokens existentes y el flujo en Chromium con cuentas del entorno local de pruebas. [Sistema de diseño](DESIGN_SYSTEM.md).

## 2026-12-06 · Selector de reconocimiento de VARK Voice

El control reutiliza botones, campos y colores del compositor. Design Taste Frontend y UI/UX Pro Max guiaron la jerarquía y el reflujo a 390 px. Humanizer se aplicó al texto de privacidad, permiso y cancelación. Emil Design Eng orientó la respuesta inmediata al clic y la forma de onda visible solo cuando hay muestras. React Best Practices verificó el estado compartido, la liberación de recursos y la carga diferida de Vosk.

Se comprobó el flujo con audio sintético, teclado, movimiento reducido y un negocio ficticio en Chromium y Firefox. El final devuelve el foco a la entrada de texto en el panel y el mini chat. El detector estático de Impeccable devolvió cero hallazgos en las tres superficies revisadas. [Pruebas y tiempos](VARK_VOICE.md#mediciones-de-laboratorio).

## 2026-12-06 · Asistente flotante

Impeccable y Design Taste Frontend guiaron la comparación del botón anterior con el grupo de dos accesos sobre las superficies autenticadas. Emil Design Eng y VARK Motion System orientaron el movimiento del micrófono y la alternativa estática. UI/UX Pro Max, Web Design Guidelines y Humanizer se aplicaron al reflujo, al foco y a las etiquetas de estado. React Best Practices orientó la reutilización del controlador de voz.

Se midieron las dimensiones y el contraste en Chromium con datos ficticios. Se revisaron teclado, movimiento reducido, separación de la navegación y acceso al botón de revisión de Cobros tras desplazar la página. El código conserva los márgenes de áreas seguras mediante CSS. El detector de Impeccable devolvió cero hallazgos. [Método y resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-06--codex--asistente-flotante-y-micrófono-directo).
