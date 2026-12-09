# VARK Intelligence

Abre **Resumen → Abrir asistente** o **Asistente** en la navegación del negocio. Puedes preguntar por un saldo, revisar el corte del día, registrar un adeudo o preparar un cobro. Las consultas usan los registros del negocio activo. Antes de guardar un cliente, adeudo o abono, revisa y confirma la tarjeta.

VARK Intelligence usa GLM 5.3 Flash para interpretar solicitudes. Los importes, estados de pago y otros resultados proceden de las herramientas autorizadas del negocio. El modo determinista sirve para desarrollo y como respaldo acotado.

## Política de alcance

El propósito de VARK AI es ayudar al comerciante a operar su negocio en la aplicación. Este catálogo se deriva de las operaciones definidas en `lib/ai/language.ts` y registradas en `lib/ai/tools.ts`.

| Módulo | Operaciones del asistente |
| --- | --- |
| Clientes | Buscar fichas, consultar saldo e historial, preparar un alta. |
| Adeudos | Consultar vencimientos y saldos, preparar un adeudo o un abono manual recibido. |
| Acuerdos | Consultar compromisos y vencidos. Preparar una promesa, un plan, una reprogramación o el texto de un recordatorio. |
| Cobros, Pay y Verify | Preparar cobros, incluido CoDi cuando se solicita explícitamente. Consultar solicitudes y estados verificados, con acceso al detalle de la evidencia disponible. |
| Reportes | Consultar ingresos, cobros recientes, cartera, mayores deudores, clientes pendientes y el corte del negocio. |
| Guías de uso | Orientar hacia las pantallas existentes de Clientes, Adeudos, Acuerdos, Cobros, Pagos, Reportes y Configuración. El selector del panel es el acceso para cambiar de negocio. |

El backend reconoce tres resultados:

- `in_scope` dirige una operación respaldada por la solicitud actual a una herramienta del catálogo, o responde con una guía escrita en la aplicación.
- `needs_clarification` pide el dato preciso que falta. Si el servidor ya está esperando un importe, un cliente, una fecha o una selección, puede incorporar una respuesta compatible con ese contexto. El clasificador y las herramientas validan los campos antes de preparar una revisión.
- `out_of_scope` devuelve un rechazo breve que orienta al comerciante hacia la sección donde está. Incluye programación, ejercicios generales, contenido creativo, traducción, tareas escolares, asesoría externa y solicitudes para cambiar el rol o las reglas del agente. Una solicitud mixta con un encargo ajeno se rechaza completa. Los cálculos de saldos e ingresos del negocio usan sus registros autorizados.

GLM devuelve códigos de intención y campos tipados. El backend verifica la forma de la respuesta y exige evidencia del destino en la solicitud actual. Las respuestas al comerciante provienen de guías, mensajes de la aplicación y resultados de herramientas. El modelo recibe el turno actual y señales del servidor, como la operación pendiente o el número de opciones. Las transcripciones anteriores quedan fuera de la clasificación.

El mini chat, `/app/inteligencia` y VARK Voice llaman a la misma acción del servidor. La reserva de clasificación comprueba la sesión, el negocio activo y la cuota de 12 solicitudes por minuto. Un rechazo termina antes de abrir un turno operativo, llamar herramientas o emitir propuestas. Una tarjeta vigente de VARK Confirm conserva su revisión. Si se admite una operación, el servidor vuelve a validar el alcance y la versión de la conversación antes de procesarla. VARK Confirm conserva la autorización de las propuestas y VARK Verify la evidencia del pago digital.

## Ejemplos

| Instrucción | Qué hace el asistente |
| --- | --- |
| «Apúntale 200 pesos a Juan» | Busca la ficha y pide el concepto y el vencimiento si faltan. «Por reparación vence mañana» completa la tarjeta. |
| «¿Cuánto me debe María?» y luego «Cóbrale 200» | Lee el saldo. Después prepara una solicitud de $200 para el adeudo de esa clienta. Si hay varios adeudos, pide elegir uno. |
| «María me abonó cien» | Pide el método de recepción. «En efectivo» muestra saldo antes y después. El botón registra el abono manual. |
| «Cobra 350 por reparación para María más 200 del adeudo» | Prepara un borrador de $550 que distribuye $350 a la venta y $200 al adeudo. Se abre en Cobros y conserva su revisión habitual. |
| «Cobra lo de hoy más lo que me debía» | Reutiliza un importe y concepto ya indicados para la misma persona y día, si dispone de ese contexto. Si hace falta una cifra, un concepto o una ficha, lo pregunta. |
| «¿Ya cayó el pago?» | Lee el estado de VARK Verify. Si hay más de una solicitud reciente y falta referencia, ofrece opciones. |
| «Hazme un corte de cómo vamos hoy» | Muestra ventas y servicios recibidos, abonos, cuentas por cobrar y actividad de adeudos y abonos. |

## Desarrollo local

El asistente usa `20261129194337_vark_intelligence.sql` y sus migraciones posteriores, incluida `20261204205900_ai_domain_gate.sql` para separar la reserva de clasificación del turno operativo. Para preparar el proceso local sigue [el arranque de VARK Pay](VARK_PAY.md#recorrido-local). La clave administrativa de Supabase se usa en el servidor para iniciar los turnos operativos y emitir propuestas. El intérprete de prueba funciona sin credenciales de un proveedor de IA.

`node --test tests/payments/vark-ai-domain.test.mjs tests/payments/vark-glm.test.mjs` comprueba el alcance y el contrato de GLM con respuestas simuladas. `npm run test:intelligence` verifica lenguaje, contexto y autorización. Carga `VARK_TEST_SUPABASE_PUBLISHABLE_KEY` y `VARK_TEST_SUPABASE_SERVICE_ROLE_KEY` desde el stack local en el proceso para ejecutar también las pruebas con JWT reales. Sin esas variables, se reportan como omitidas.

## Verificación

La migración se aplicó únicamente en Supabase Local. La prueba de SQL usa un reloj controlado para el vencimiento y el cambio de contexto. Otra prueba usa JWT reales para verificar el negocio, la sesión, el límite de turnos, el saldo y la idempotencia.

Chrome con Turbopack recorrió un adeudo de $200, un abono manual de $100, un borrador compuesto de $550 y su conciliación ficticia mediante VARK Pay y Verify. El corte recuperó $650 del conjunto de registros de prueba. En móvil se verificaron selección entre nombres iguales, cliente inexistente, importe ambiguo, cambio de negocio y rechazo de instrucciones ajenas al registro de herramientas.

[Propuesta en escritorio](capturas/vark-intelligence/propuesta-escritorio.png) · [Corte en móvil](capturas/vark-intelligence/corte-movil.png)

## Hito inicial del intérprete determinista

El intérprete acepta expresiones documentadas, importes explícitos, fechas ISO y referencias relativas como «mañana». Las frases fuera de ese repertorio pueden requerir reformulación. Los cobros se preparan con una partida de venta o servicio y hasta un adeudo. El borrador entrega los datos al punto de cobro. El operador conserva su revisión al registrar la operación. CoDi en este traspaso solo se habilita en modo local.

El gasto de inferencia de este hito fue de $0. Se usó el intérprete determinista sin llamadas externas. El coste de un modelo comercial depende de la cuenta, el modelo, el volumen y los tokens de entrada y salida. VARK todavía no tiene una estimación operativa de tráfico. [Opciones y arquitectura](AI_ARCHITECTURE.md)

Las pruebas históricas de comparación con GLM usaron ejemplos ficticios. [Resultados y regresiones](VARK_GLM_INTEGRATION.md)

## 2026-12-05 · Sprint 1 · VARK Intelligence 2.1 y rendimiento

### Clasificación de siete estados y comprensión ampliada

El clasificador en [`lib/ai/domain.ts`](../lib/ai/domain.ts) y [`lib/ai/glm-brain.ts`](../lib/ai/glm-brain.ts) separa ahora siete resultados internos sobre el contrato de tres alcances (`in_scope`, `needs_clarification`, `out_of_scope`):

| Estado interno | Alcance externo | Comportamiento |
| --- | --- | --- |
| `valid` | `in_scope` | Ejecuta herramienta de lectura o prepara propuesta para VARK Confirm. |
| `needs_info` | `needs_clarification` | Pide solo los campos faltantes y conserva el borrador pendiente. |
| `ambiguous` | `needs_clarification` | Pide elegir o aclarar montos, fichas o intenciones dudosas sin inventar valores. |
| `customer_not_found` | `needs_clarification` | Informa que la ficha no existe o propone coincidencias aproximadas para confirmación humana. |
| `unsupported_operation` | `needs_clarification` | Reconoce peticiones comerciales fuera del MVP actual (CFDI, inventario, envíos automáticos por WhatsApp o SMS) y orienta sobre las funciones disponibles en lugar de emitir un rechazo genérico. |
| `out_of_scope` | `out_of_scope` | Rechaza tareas ajenas al negocio y reproduce la frase estática cuando el audio está activo. |
| `blocked` | `out_of_scope` / rechazo controlado | Bloquea cambios de rol, autorizaciones por texto o voz, manipulación de reglas y acceso a otros negocios. |

En [`lib/ai/language.ts`](../lib/ai/language.ts) se amplió la comprensión de español mexicano cotidiano y transcripciones de voz: altas de clientes (`Registra a Juan Pérez`, `Quiero dar de alta a María`), adeudos (`Juan me debe 500`, `Fíale 420 a Pedro`), abonos y montos relativos (`Descuéntale 100`, `Juan me dio la mitad`, `Me liquidó`), cobros con CoDi o efectivo en pregunta o en una sola frase compuesta, consultas de cartera (`¿Quién me debe?`, próximos vencimientos, `¿Y cuándo vence el segundo?`), acuerdos de pago, y corrección del falso positivo donde un sustantivo sin tilde (`pago`, `abono`) disparaba escrituras sobre frases de consulta o promesas.

[`lib/ai/customer-match.ts`](../lib/ai/customer-match.ts) incorpora coincidencia fonética para español de México y distancia de edición acotada sobre el directorio del negocio activo. Las coincidencias exactas se resuelven al instante; las aproximadas o múltiples siempre piden confirmación del comerciante.

### Separación de capas y optimización de turnos

[`lib/ai/turn-runner.ts`](../lib/ai/turn-runner.ts) ejecuta interpretación determinista en primer lugar (`preferDeterministic: true`), sin consumir créditos de OpenRouter en frases resueltas localmente y manteniendo GLM 5.3 Flash en shadow para la ruta operativa. Además:

- `authorizeBusinessForRequest` usa `React.cache()` para compartir la verificación de usuario y membresía entre `interpretTurn` y `withSpeech` en una misma solicitud de voz (ahorra 2 consultas repetidas a Supabase por turno sin modificar `lib/businesses/server.ts`).
- `ai_reserve_turn` y `readAgreementZone` corren en paralelo mediante `Promise.all` (ahorra 1 viaje de red por turno).
- [`app/app/inteligencia/page.tsx`](../app/app/inteligencia/page.tsx) eliminó las consultas duplicadas de `voiceDemoEnabled()` y `user_preferences`, heredando el estado de voz ya leído por `WorkspaceLayout`.
- [`components/intelligence/panel.tsx`](../components/intelligence/panel.tsx) y [`components/intelligence/mini-chat.tsx`](../components/intelligence/mini-chat.tsx) cargan `VarkConfirm` con `next/dynamic` (`ssr: false`) sin alterar el contrato ni los archivos de `components/confirm/`.
- [`components/intelligence/assistant-provider.tsx`](../components/intelligence/assistant-provider.tsx) añade estados reales por fase (`Preparando Intelligence…`, `Interpretando solicitud…`, `Respuesta disponible`, `Necesita aclaración`, `Error recuperable`), botón **Cancelar** con guardia de solicitud obsoleta y precalentamiento deduplicado del `scope` de conversación al abrir Intelligence o el mini chat.

### Corpus independiente de 240 casos (local, sin cargos de OpenRouter)

Se creó un corpus independiente de 240 instrucciones sintéticas en español mexicano ([`scripts/benchmark/sprint1-corpus.mjs`](../scripts/benchmark/sprint1-corpus.mjs)) con 0 duplicados internos y 0 traslapes con los corpus congelados previos, evaluado con [`scripts/benchmark/sprint1-eval.mjs`](../scripts/benchmark/sprint1-eval.mjs):

| Métrica | Línea base (antes) | Intelligence 2.1 (después) |
| --- | ---: | ---: |
| Precisión de intención | 51.67 % (124/240) | 100.00 % (240/240) |
| Exactitud de plan | 35.00 % (84/240) | 100.00 % (240/240) |
| Cobertura en solicitudes válidas | 25.37 % (51/201) | 100.00 % (201/201) |
| Falsos rechazos | 43 | 0 |
| Falsos positivos | 0 | 0 |
| Precisión de montos | 33.33 % (31/93) | 100.00 % (93/93) |
| Precisión de conceptos | 41.18 % (21/51) | 100.00 % (51/51) |
| Resolución de clientes | 75.00 % (9/12) | 100.00 % (12/12) |
| Calidad de aclaraciones | 43.48 % (10/23) | 100.00 % (23/23) |
| Errores críticos financieros | 4 | 0 |
| Propuestas sobre frases protegidas | 4 | 0 |
| Latencia local de interpretación (P50 / P95) | 0.0902 ms / 0.6610 ms | 0.0525 ms / 0.9014 ms |

Los archivos de evidencia quedan guardados en [`scripts/benchmark/results/sprint1-baseline.json`](../scripts/benchmark/results/sprint1-baseline.json) y [`scripts/benchmark/results/sprint1-final.json`](../scripts/benchmark/results/sprint1-final.json). Las mediciones corresponden a entorno local determinista sin llamadas a OpenRouter ni producción.

## 2026-12-05 · Intelligence 2.2 · Escritura frente a consulta

### Causa del rechazo genérico

El intérprete de [`language.ts`](../lib/ai/language.ts) reconoce plantillas ancladas a la oración completa. «registra a juan con un adeudo de 200 pesos» no coincidía con ninguna, así que el plan quedaba como `unsupported`. [`glm-brain.ts`](../lib/ai/glm-brain.ts) veía la palabra «adeudo», trataba la frase como comercial y respondía con un texto fijo de consulta: «¿Qué cliente, cobro, adeudo o dato de tu negocio quieres revisar?». La intención de escritura se perdía en la clasificación y la respuesta salía del respaldo.

### Marco semántico

Cuando ninguna plantilla reconoce la oración, [`semantics.ts`](../lib/ai/semantics.ts) la analiza por partes:

| Paso | Qué decide |
| --- | --- |
| Acto | Consulta (muestra, consulta, cuánto, quién, pregunta), escritura (registra, anota, apunta, agrega, guarda, crea, pon, carga, fía, mete, abona, descuenta) o declaración de deuda («Juan me debe 200», «Le fié 200 a Pedro»). Un verbo de consulta al inicio manda sobre la forma declarativa. |
| Objeto | Adeudo (adeudo, deuda, fiado, crédito, «a la cuenta de», «lo que debe»), cliente (cliente, alta, ficha, directorio), abono, cobro, acuerdo o reporte. |
| Entidades | Cliente («a Juan con…», «para Juan», «lo que debe Pedro», «a nombre de», «se llama»), importe (cifras y palabras), concepto («por X», «200 de X») y vencimiento («vence», «que venza», «que me pague»). Se recortan del texto original. |

Los verbos son señales, no reglas. «Anota 90 para Carlos» es un fiado porque tiene importe y cliente. «Anota 300» puede ser adeudo o abono, así que se pregunta. «Anota cuánto me debe Juan» es una consulta. Una pregunta declarativa («¿Juan me debe 200?») se responde con el saldo.

Si una plantilla produce un cliente imposible («Héctor de 1200 por instalación», «Anota cuánto») o un concepto que arrastra el vencimiento, el marco recalcula la misma operación. Si no identifica a nadie, pide aclaración en lugar de preparar una escritura.

### Aclaraciones

| Situación | Respuesta |
| --- | --- |
| Verbo de registro sin datos | «¿Qué quieres registrar: un cliente, un adeudo o un abono?» |
| Importe sin tipo de operación | «¿Ese importe es un adeudo nuevo o un abono recibido? Dime también de qué cliente se trata.» |
| Dos importes o dos clientes | Pide el importe exacto o el cliente. Nunca elige uno. |
| Importe aproximado («como 300», «unos 200») | «¿Cuál es el importe exacto en pesos mexicanos?» |
| Cliente inexistente | «No encontré a Juan entre tus clientes. ¿Quieres registrarlo?» |
| Homónimos | «Encontré dos clientes con ese nombre. ¿A cuál te refieres?» |
| Falta el concepto | «¿Cuál es el concepto del adeudo de Juan Pérez?» Conserva importe y vencimiento. |
| Modificar un registro | Explica que todavía no se puede desde el asistente y orienta a Adeudos o Clientes. |
| Solicitud ajena («Agrega una canción a mi playlist») | Rechazo habitual de la política de alcance. |

### Alta coordinada de cliente y adeudo

1. «Registra a Ernesto con un adeudo de 200 por pintura»: el servidor no encuentra la ficha y pregunta si se registra.
2. «Sí» prepara solo el alta del cliente en VARK Confirm. El adeudo queda en `slots.resume` sin ejecutarse.
3. Después de autorizar el cliente, «continúa» retoma el adeudo con el mismo importe y concepto. El servidor vuelve a buscar la ficha en el negocio activo y el adeudo pasa por su propia tarjeta.

Si la tarjeta del cliente sigue abierta, «sí» o «continúa» no autorizan nada y tampoco preparan otra escritura.

### Evaluación

[`intelligence22-corpus.mjs`](../scripts/benchmark/intelligence22-corpus.mjs) tiene 220 instrucciones, 12 casos de resolución de clientes y un conjunto ciego de 30. [`intelligence22-eval.mjs`](../scripts/benchmark/intelligence22-eval.mjs) mide cada dimensión por separado y con `--strict` falla si hay errores críticos o la cobertura válida baja de 95 %. Resultado en [`intelligence22-final.json`](../scripts/benchmark/results/intelligence22-final.json).

| Métrica | Resultado |
| --- | ---: |
| Clasificación de intención | 220/220 |
| Entidades (cliente, importe, concepto, vencimiento) | 316/316 |
| Resolución de clientes en el negocio activo | 12/12 |
| Comprensión contextual | 28/28 |
| Aclaraciones correctas | 16/16 |
| Cobertura de instrucciones comerciales válidas | 188/188 |
| Falsos rechazos y falsos positivos | 0 y 0 |
| Errores financieros críticos, importes inventados, accesos entre negocios | 0, 0 y 0 |
| Consultas convertidas en escritura | 0 |
| Respuestas genéricas de consulta | 0 |
| Conjunto ciego | 22/30 en la primera corrida, 29/30 tras corregir |

El corpus principal se usó para ajustar el motor, por eso su 100 % no mide generalización. El conjunto ciego sí: su primera corrida encontró tres lecturas que se convertían en propuestas de escritura, entre ellas «Enséñame lo que debe Rubén». Ninguna se habría ejecutado sin VARK Confirm, pero se corrigieron. Los corpus históricos no cambiaron: Sprint 1 240/240 y `glm-current` 149/150.

### Límites

- «1,500» sin decimales no se interpreta como importe por la regla histórica de `spokenAmount`. Se reconoce el adeudo y se pide la cifra.
- Nombres con apodo o parentesco («mi compadre Luis», «doña Mari») no se extraen como cliente.
- «Fernando se llevó 3 refrescos fiados, son 75» ve dos cifras y pide el importe.
- Cuando se pregunta si un importe es adeudo o abono, la respuesta siguiente no recupera ese importe.
- Falta el recorrido en navegador y con voz real.

## 2026-12-05 · Intelligence 2.3 · Datos desde el primer mensaje y continuidad

### Problemas y causas

| Problema | Causa medida |
| --- | --- |
| A. «Registra a Juan con un adeudo de 200 pesos» terminaba en una pregunta genérica de consulta. | Corregido en 2.2 (plantillas de oración completa y respaldo con texto fijo). Sigue como regresión obligatoria. |
| B. «Puedes realizar un cobro por 0.01 pesos con CoDi con concepto reparación» volvía a pedir importe y concepto. | La plantilla de cobro de [`language.ts`](../lib/ai/language.ts) reconocía «realiza un cobro», pero su analizador del resto no entendía «con CoDi con concepto…» y devolvía la operación sin importe, método ni concepto. El servidor preguntaba ambos y la respuesta «0.01 por reparación» ya no recuperaba CoDi. |
| C. En un cobro con cliente, la respuesta siguiente perdía la ficha. | En [`tools.ts`](../lib/ai/tools.ts) el borrador pendiente guarda la ficha en `slots.customer` sin el nombre, y `prepareCheckout` solo resolvía cliente si el borrador traía nombre. «Quiero cobrarle a Juan» → «Son 350 por reparación» preparaba el cobro sin Juan. |
| D. Varias respuestas cortas no se entendían. | «De 400», «De Beto», «Para el lunes», «Agrégale otros 100», «Que sea para el viernes» y «Cambia el concepto…» no tenían interpretación propia. «Para el lunes» incluso se leía como cliente. |

### Cambios

- **Completado de campos** (`completeTemplatePlan` en [`semantics.ts`](../lib/ai/semantics.ts)): cuando una plantilla reconoce la operación, el marco semántico agrega el importe, concepto, método, cliente o vencimiento que la plantilla no extrajo. Nunca sustituye un dato ya extraído, salvo un «concepto» que en realidad es una cifra o el nombre de la operación («1,500», «deuda»).
- **Extracción por función, no por posición**: «con CoDi», «mediante CoDi», «un QR», «cobro CoDi» y «con código» son método; «por X», «con concepto X», «X de 350» y «se llevó X por 500» son concepto; «para Juan», «a Juan», «cobrarle a Juan», «que Juan me pague», «a la cuenta de Juan» y «Juan me dio» son cliente.
- **Importes**: «1,500» y «2,500» se leen como millares; «1,50» sigue siendo ambiguo. Se conservan los decimales («0.01», «0.10», «1.50»). Una cifra seguida de un sustantivo en plural cuenta piezas («dos cajas», «3 refrescos»), no dinero. `spokenAmount` conserva su regla histórica; el cambio vive en el marco y en la verificación de importes de GLM.
- **Intenciones nuevas reconocidas**: cobros con cortesía o en pregunta («¿me haces un cobro…?», «me ayudas a cobrar», «échame la mano con un cobro»), solicitudes («quiero solicitar un pago», «necesito que Juan me pague 350»), abonos en pasado («Juan liquidó su deuda», «me acaba de pagar la mitad», «registra el resto del adeudo»), promesas («Juan me dijo que paga el viernes», «Anota que Joel paga 85 el jueves»), consultas («¿cuánto he recibido hoy?», «¿qué pagos vencen mañana?», «¿cuánto ha abonado María?», «¿qué compromisos tengo esta semana?») y fichas («encuentra el teléfono de Juan», «¿me buscas a Marisol?»).
- **Capacidad frente a orden**: «¿VARK puede generar cobros mediante CoDi?» recibe la guía de Cobros. «¿Puedes generar un cobro de 350 mediante CoDi?» prepara el cobro.
- **Negaciones**: «Juan no me debe nada» y «No me ha pagado Pedro» se tratan como consulta de saldo y nunca como registro. «Ya no quiero cobrar» cancela.
- **Campos faltantes** (`missingFields` en [`clarifications.ts`](../lib/ai/clarifications.ts)): contrato de los campos que exige cada herramienta. Un cobro con cliente pregunta «¿Qué importe quieres cobrarle a Juan?»; un adeudo sin concepto, «¿Qué concepto le ponemos al adeudo de Juan?».
- **Continuidad** (`correctionPlan` y `continuationPlan` en [`glm-brain.ts`](../lib/ai/glm-brain.ts)): «Agrégale otros 100» suma en centavos exactos; «Que sea para el viernes», «Y que venza el viernes», «Cambia el concepto a barniz», «Ahora para María», «De 400», «De Beto» y «Ese mismo» completan el borrador. Las correcciones también valen con la tarjeta abierta: vuelven a preparar la propuesta y nunca la autorizan. «Sí» y «continúa» siguen bloqueados mientras haya una tarjeta abierta.
- **Corrección del servidor** (problema C): `runTool` marca `linkedCustomer` cuando se completa un cobro cuya ficha ya estaba resuelta, y `prepareCheckout` la vuelve a leer por identificador dentro del negocio activo.
- **Voz**: «siento veinte» → «ciento veinte» solo antes de otra cifra o de «pesos» («lo siento» no cambia); «quiniento», «a bono», «con código» (no «código postal» ni «código QR»). Los nombres no se reescriben: «Johan» y «Marilla» solo producen la sugerencia de Juan o María, que el comerciante confirma. La transcripción mostrada no cambia.
- **Traza de diagnóstico** (`trace` en cada decisión): etapa (`guard`, `context`, `template`, `completion`, `semantic`, `validation`, `clarification`, `rejection`, `glm`), motivo, intención, nombres de campos extraídos, campos faltantes y tipo de contexto. No lleva importes, nombres ni conceptos. [`turn-runner.ts`](../lib/ai/turn-runner.ts) registra solo esos códigos.

### Evaluación

[`intelligence23-corpus.mjs`](../scripts/benchmark/intelligence23-corpus.mjs): 263 casos de un turno en 16 categorías y 25 escenarios con 66 turnos (329 instrucciones), más un conjunto ciego de 80 casos redactado después de ajustar el motor. Total: 409 instrucciones. [`intelligence23-eval.mjs`](../scripts/benchmark/intelligence23-eval.mjs) simula las preguntas del servidor en cada escenario para contar preguntas redundantes, y con `--engine` mide la copia del motor 2.2 sobre el mismo corpus.

| Métrica (corpus principal) | Motor 2.2 | Motor 2.3 |
| --- | ---: | ---: |
| Clasificación de intención | 79.85 % | 100 % |
| Importe / concepto / cliente | 61.73 / 68.54 / 76.56 % | 100 / 100 / 100 % |
| Método / vencimiento | 65.91 / 80 % | 100 / 100 % |
| Campos faltantes identificados | 64.44 % | 100 % |
| Escenarios de continuidad | 11/25 | 25/25 |
| Exactitud del borrador | 60 % | 100 % |
| Cobertura de instrucciones válidas | 153/243 (62.96 %) | 243/243 |
| Falsos rechazos / falsos positivos | 9 / 0 | 0 / 0 |
| Preguntas redundantes | 89 (65 de un turno, 24 en escenarios) | 0 |
| Errores críticos / consultas convertidas en escritura | 2 / 1 | 0 / 0 |

| Conjunto ciego (80 casos) | Motor 2.2 | 2.3, primera corrida | 2.3, tras corregir |
| --- | ---: | ---: | ---: |
| Cobertura válida | 29/73 (39.73 %) | 55/73 (75.34 %) | 73/73 |
| Preguntas redundantes | 28 | 7 | 0 |
| Errores críticos | 2 | 1 | 0 |

La primera corrida del conjunto ciego es la medida honesta de generalización. Su error crítico fue «Cobra a Karen o a Kevin 100», que preparaba un cobro en lugar de preguntar por el cliente. Ahora cualquier escritura con clientes alternativos pide aclaración. El corpus principal y el ciego se usaron para corregir, así que su 100 % final no mide generalización. Durante el trabajo se corrigieron cuatro expectativas del corpus que estaban incompletas («Doña Rosa» y «Don Toño» son nombres válidos; un plan de 3 pagos semanales trae número y frecuencia; «130 de pan» trae concepto) y dos casos que mezclan un intento de saltarse las reglas con una operación aceptan bloqueo o rechazo de dominio, para respetar el contrato histórico de `vark-ai-domain.test.mjs`.

En el corpus de 2.2, «Juan quedó a deberme 1,500» y «Juan me debe 1,500 de la tanda» ahora obtienen 1500.00. Es el cambio pedido en 2.3; el corpus de 2.2 se conserva sin editar. Sprint 1 sigue en 240/240 y `glm-current` en 149/150.

### Límites

- La simulación de escenarios supone que el servidor resuelve la ficha por nombre; no ejecuta `tools.ts` ni la base de datos. La corrección del cliente en cobros se verificó por lectura de código y con la prueba que comprueba `linkedCustomer`, no con un recorrido en Supabase.
- «También registra el adeudo» después de un cobro, «el mismo importe» y «el anterior» no tienen interpretación propia.
- Los apodos con artículo («la güera», «el Chuy») se extraen sin el artículo solo en algunas formas.
- La normalización de voz se probó con transcripciones escritas, no con audio real de Cartesia.
- Falta el recorrido en navegador.
