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
