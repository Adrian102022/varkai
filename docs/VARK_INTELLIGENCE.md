# VARK Intelligence

Abre **Resumen → Abrir asistente** o **Asistente** en la navegación del negocio. Puedes preguntar por un saldo, revisar el corte del día, registrar un adeudo o preparar un cobro. Las consultas usan los registros del negocio activo. Antes de guardar un cliente, adeudo o abono, revisa y confirma la tarjeta.

La etiqueta **Intérprete de prueba** identifica el modo determinista. No hay una cuenta de IA configurada para VARK. Las respuestas financieras se calculan con las fuentes de Supabase aunque la frase se interprete mediante reglas.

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

El asistente usa la migración `20261129194337_vark_intelligence.sql` y la configuración de Supabase existente. Para configurar el proceso local sin imprimir claves ni editar `.env.local`, sigue [el arranque de VARK Pay](VARK_PAY.md#recorrido-local). La clave administrativa de Supabase se usa en el servidor para emitir propuestas. El intérprete de prueba funciona sin credenciales de un proveedor de IA.

`npm run test:intelligence` ejecuta pruebas de lenguaje y del contrato de proveedor sin red externa. Carga `VARK_TEST_SUPABASE_PUBLISHABLE_KEY` y `VARK_TEST_SUPABASE_SERVICE_ROLE_KEY` desde el stack local en el proceso para ejecutar también la prueba con JWT reales. Sin esas variables, ese caso se reporta como omitido.

## Verificación

La migración se aplicó únicamente en Supabase Local. La prueba de SQL usa un reloj controlado para el vencimiento y el cambio de contexto. Otra prueba usa JWT reales para verificar el negocio, la sesión, el límite de turnos, el saldo y la idempotencia.

Chrome con Turbopack recorrió un adeudo de $200, un abono manual de $100, un borrador compuesto de $550 y su conciliación ficticia mediante VARK Pay y Verify. El corte recuperó $650 del conjunto de registros de prueba. En móvil se verificaron selección entre nombres iguales, cliente inexistente, importe ambiguo, cambio de negocio y rechazo de instrucciones ajenas al registro de herramientas.

[Propuesta en escritorio](capturas/vark-intelligence/propuesta-escritorio.png) · [Corte en móvil](capturas/vark-intelligence/corte-movil.png)

## Alcance actual

El intérprete acepta expresiones documentadas, importes explícitos, fechas ISO y referencias relativas como «mañana». Las frases fuera de ese repertorio pueden requerir reformulación. Los cobros se preparan con una partida de venta o servicio y hasta un adeudo. El borrador entrega los datos al punto de cobro. El operador conserva su revisión al registrar la operación. CoDi en este traspaso solo se habilita en modo local.

El gasto de inferencia de este hito fue de $0. Se usó el intérprete determinista sin llamadas externas. El coste de un modelo comercial depende de la cuenta, el modelo, el volumen y los tokens de entrada y salida. VARK todavía no tiene una estimación operativa de tráfico. [Opciones y arquitectura](AI_ARCHITECTURE.md)

VARK Voice podrá enviar transcripciones a la misma entrada de intención. La confirmación seguirá en la tarjeta del operador. La interfaz ya reserva ese punto de entrada. La captura y la síntesis de voz quedan para otro hito.
## Integración controlada de GLM

El panel mantiene el intérprete determinista. Una rutina de laboratorio compara con GLM usando solo ejemplos ficticios. El servidor clasifica el riesgo, exige modalidad explícita para cobros vinculados a adeudos e invalida la tarjeta pendiente al recibir otro turno. El modo GLM para usuarios sigue deshabilitado. [Resultados y regresiones](VARK_GLM_INTEGRATION.md)
