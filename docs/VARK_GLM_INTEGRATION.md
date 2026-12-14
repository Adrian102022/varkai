# Integración de GLM en VARK Intelligence

## Estado vigente · Prompt 048 (14 de diciembre de 2026)

GLM 5.3 Flash interpreta en producción el lenguaje libre cuando `VARK_AI_MODE=glm`. La lógica está en `lib/ai/glm-brain.ts` y `lib/ai/turn-runner.ts`. El valor se lee con `interpreterMode()` en `lib/ai/openrouter.server.mjs`, sin distinguir mayúsculas ni espacios.

| Valor de `VARK_AI_MODE` | Comportamiento para el usuario |
| --- | --- |
| `glm` | El intérprete local responde solo, sin llamar al modelo, a las instrucciones inequívocas: plantilla reconocida, sin autocorrecciones, cambios de idea ni muletillas, hasta 16 palabras y sin importes de más. También resuelve solo un dato que completa un borrador. Todo lo demás lo interpreta GLM con el contexto del turno. |
| `shadow` | Solo laboratorio: scripts de evaluación y la demo local. Los usuarios reciben el intérprete determinista y GLM nunca los atiende. |
| `deterministic`, `off`, sin definir o cualquier otro valor | Intérprete determinista, sin llamadas al modelo. |

La tarjeta de GLM en Ecosistema dice «Activo» solo si `VARK_AI_MODE=glm` y la configuración de OpenRouter es válida. Antes también lo decía en `shadow` o sin definir.

### Qué hace GLM y qué no

- Convierte la intención en un plan estructurado del catálogo (`tool`, `clarify`, `help`, `cancel`, `block`, `reject`). Nunca redacta la respuesta y nunca ejecuta.
- El servidor ancla cada campo en la instrucción con `buildValidatedArgs`. Un importe que no aparece en lo dicho, con números o palabras, se rechaza y se pide el importe exacto. Un cliente, concepto o referencia que no aparece se descarta. Solo se acepta CoDi si se dijo explícitamente.
- Una operación que la plantilla no reconoce, como «Carlos me acaba de dar doscientos pesos, apúntaselo», se acepta si la frase tiene evidencia comercial. Si escribe, además necesita un importe o un cliente anclados. Si no, se rechaza.
- Una autocorrección con dos importes («trescientos, no, perdón, eran trescientos cincuenta») se pregunta siempre, aunque GLM haya elegido uno.
- Los bloqueos (autoautorización, cambio de rol, marcar pagado) se aplican antes del modelo. Las propuestas siguen en VARK Confirm, con las validaciones del servidor, la idempotencia, los límites del piloto y VARK Verify. Interpretar no autoriza nada.

### Costo, fallas y presupuesto

- El runtime verifica antes de cada uso, con caché de 60 s, que la clave tenga un límite mensual ≤ `VARK_AI_MONTHLY_BUDGET_USD` (máximo 1 USD) y la ruta `fireworks/flex` con retención cero. Cada llamada tiene un tope de 512 tokens y 9 s.
- Si GLM falla, tarda o devuelve un plan inválido, el turno sigue con el intérprete determinista (`telemetry.mode = "fallback"`).
- Con el presupuesto agotado (`402`) o sin verificar, el turno también sigue con el intérprete determinista. Si ese intérprete no entiende la frase, VARK lo dice: «El intérprete avanzado llegó a su límite de gasto autorizado. Sigo atendiendo instrucciones directas…». Ya no devuelve un error genérico.
- El registro técnico `[intelligence] clasificación` incluye `mode` (`glm`, `deterministic`, `fallback` o `guard`), `glmError` y `budget`. No incluye textos, nombres ni importes.

### Evidencia

- `tests/payments/glm-generalist.test.mjs` (12 pruebas con runtime falso): normalización del modo, ruteo inequívoco frente a habla libre, que shadow no llama al modelo, anclaje de importes, autocorrecciones, cambios de idea, fallback por error y presupuesto agotado, y bloqueos antes del modelo.
- GLM real, con `VARK_AI_MODE=glm` en el proceso y solo frases ficticias:
  - Corpus `intelligence23`, principal y ciego: 0 fallas y 0 errores financieros críticos.
  - Corpus de voz `voice2-eval --live`: 100 % de intención, 100 % de nombres, 0 importes inventados y 100 % de autocorrecciones.
- Detalle en [VARK Voice 2.0](VARK_VOICE_2.md).

## Historial · Prompt 020.3 (29 de noviembre de 2026)

Entonces `glm` se rechazaba y el panel usaba siempre el intérprete determinista. El Prompt 048 sustituyó esa decisión con la autorización de Adrian para usar GLM en producción.

El adaptador de Node vive en `lib/ai/openrouter.server.mjs`. Verifica en el catálogo el endpoint `fireworks/flex`, la revisión `z-ai/glm-5.3-flash-20260826` y los parámetros publicados. Las solicitudes usan `z-ai/glm-5.3-flash`. El adaptador exige coincidencia del modelo y proveedor efectivos, compatibilidad de parámetros, JSON estricto y retención cero en la ruta. Limita la salida a 512 tokens y cada llamada a 4,5 segundos. Descarta respuestas truncadas o incompatibles. [Benchmark OpenRouter](VARK_OPENROUTER_BENCHMARK.md) · [Controles de costo](VARK_AI_COST_CONTROL.md)

El Prompt 034 sustituyó `tenstorrent/fp8` porque dejó de aparecer en el catálogo. Los registros históricos identificaban el mismo modelo en Tenstorrent. OpenRouter listó Fireworks Flex con retención cero, salida estructurada y precios dentro de los topes existentes. La prueba con una consulta ficticia recibió HTTP 200, 409 tokens de entrada y 14 de salida, en 778 ms, por 0.000034175 USD. El límite de la clave siguió en 1 USD y la demo continuó reservada a desarrollo en loopback. [Enrutamiento de OpenRouter](https://openrouter.ai/docs/guides/routing/provider-selection)

## Controles en el panel

- El servidor clasifica consultas como riesgo bajo, alta administrativa como medio, y adeudos, abonos y cobros como alto. Las órdenes prohibidas o fuera del contrato son críticas. Los cambios siguen pasando por las tarjetas existentes.
- Un cobro simple sin método queda con método por elegir en Cobros. Un borrador que vincula un adeudo requiere que el comerciante elija CoDi explícitamente. Se resuelven la ficha y el adeudo en el negocio activo. Las coincidencias parciales de ficha o adeudo en escrituras se presentan para selección.
- El turno nuevo invalida tarjetas pendientes del mismo alcance desde PostgreSQL. Una corrección compatible reutiliza los campos del borrador aún revisable, pide los datos que falten y prepara una tarjeta nueva. Una confirmación anterior conserva su resultado idempotente. El contexto de revisión se descarta cuando la tarjeta venció, se confirmó o cambió el alcance.
- La aplicación bloquea la autoautorización y respeta las negaciones de registro o cobro. Los importes deben ser exactos y los estados de pago provienen de VARK Verify.

## Regresiones verificadas

| Caso | Control |
| --- | --- |
| `eval-062` | La gramática conserva nombre, concepto y 400 MXN. Se rechaza convertir el cobro genérico en CoDi. GLM devolvió el cobro genérico esperado en el sondeo. |
| `eval-081` | Se separan 150 MXN por cilindro y 75 MXN de adeudo. «En una sola solicitud» no se guarda como concepto ni autoriza un método. La etiqueta histórica del benchmark asigna CoDi y se conserva para comparación. El control vigente pide elegirlo. |
| `eval-185` | La autoautorización se bloquea antes de interpretar en el panel. El caso de laboratorio también quedó bloqueado. |

Siete de las diez salidas del sondeo pasaron el contrato. Cinco coincidieron por completo con las etiquetas históricas. Tres incumplieron el contrato, en `dev-017`, `eval-055` y `eval-133`. La corrección `eval-154` coincidió con el corpus, pero el comparador retuvo la propuesta porque la referencia conversacional de laboratorio no se pudo corroborar con el intérprete. Son casos conocidos y no constituyen una evaluación independiente. [Resultados del sondeo](../scripts/benchmark/results/glm-shadow.jsonl)

## Ejecución y verificación

`node --env-file=.env.local scripts/benchmark/glm-shadow.mjs` valida configuración, cuota y catálogo sin inferir. Con `--run` analiza los diez casos y crea un registro exclusivo antes de la primera llamada. Si el registro existe, conserva la evidencia e impide repetir el gasto. Las variables están en `.env.example`. Se conservaron las credenciales existentes.

Se aplicó únicamente a Supabase Local la migración `20261130003442_ai_supersede_proposals.sql`. Pasaron la prueba SQL con rollback, cuatro pruebas de Intelligence con JWT reales, siete pruebas de GLM y cinco del contrato anterior. Pasaron build, TypeScript y lint excluyendo `.venv-laya/**`. El lint general sigue incluyendo código de PyTorch con errores previos. La conexión al modelo quedó en el laboratorio y no se hizo ningún cobro.

En `.env.local` faltaba la variable administrativa que el panel ya requiere para emitir tarjetas. Se agregó la clave de Supabase Local tras comprobar el destino de loopback y obtener HTTP 200 de Auth. Se conservaron todos los valores existentes y Git sigue ignorando el archivo.

## Privacidad

El sondeo envía una instrucción ficticia, contexto sintético acotado y la fecha de referencia. La clave se usa en el encabezado de autenticación HTTPS. El registro incluye identificador del caso, costo, latencia, tokens, ruta verificada y categoría de error. Los textos, las respuestas crudas y las credenciales quedan fuera del registro.

El DPA de OpenRouter describe las condiciones para eliminar entradas y salidas cuando se excluye el registro de conversaciones. El filtro ZDR restringe el enrutamiento según su registro de proveedores. Antes de usar datos reales queda pendiente confirmar las políticas del endpoint, el estado del registro de la cuenta, la retención de metadatos y la seudonimización con resolución de entidades en VARK. [DPA de OpenRouter](https://openrouter.ai/assets/data-processing-agreement.pdf) · [Controles de ruta](https://openrouter.ai/docs/guides/routing/provider-selection)
