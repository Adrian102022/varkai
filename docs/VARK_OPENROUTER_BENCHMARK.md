# VARK OpenRouter Benchmark

29 de noviembre de 2026 · Prompt 020.2.6

**GLM 5.3 Flash queda como modelo principal para una futura prueba controlada.** Acertó 50 de 60 planes, 32 de 39 operaciones legítimas y 28 de 29 importes. El respaldo operativo sigue siendo el intérprete determinista. GPT-OSS 120B es la alternativa de nube para pruebas supervisadas. Registró 13 errores críticos en la evaluación final y queda fuera de las operaciones financieras.

## Diagnóstico de las rondas anteriores

| Hallazgo | Evidencia | Cambio aplicado en este benchmark |
| --- | --- | --- |
| Qwen local repetía `balance` | Los 182 JSON válidos de la arquitectura B en la evaluación local llevan esa intención. Los aciertos de importe pueden coexistir con una intención equivocada. La evidencia muestra el comportamiento con aquel prompt y esquema. Separar el efecto de cada uno requeriría una ablación. | Se describen las operaciones y sus límites en el prompt. La intención se valida localmente sin imponer al decodificador un enum con orden fijo. |
| Qwen 27B obtuvo 0 de 29 importes | El informe anterior conserva 60 JSON válidos y 32 planes admitidos. Los 23 casos con 29 campos monetarios esperados quedaron sin plan. Los datos guardados son insuficientes para medir cuántos importes originales eran correctos o venían con tipo distinto. | Se separan salida recibida, validez JSON, forma estricta y admisión del adaptador. El adaptador normaliza importes decimales seguros de texto o número, sin redondear. |
| JSON sintácticamente válido quedó fuera del contrato | En el sondeo de GPT-OSS, la salida de un abono omitió `d` y usó `50` como número. El esquema anterior declaró campos opcionales como cadenas y la validación local rechazaba los tipos distintos. Las respuestas HTTP 400 del modo estricto fueron fallos de compatibilidad previos a la inferencia. | El esquema estricto pide todas las claves y admite `null` para argumentos ausentes. El adaptador admite el importe `50` como `50.00` y rechaza una decisión ausente o inválida. |
| `critical` vacío en CSV | El evaluador anterior solo incluía una propiedad cuando encontraba una infracción y el exportador dejaba vacío el valor ausente. | El nuevo CSV escribe `true` o `false` siempre. `scored` diferencia un plan evaluado de una salida rechazada o ausente. `criticalReason` conserva el motivo individual. |

Las correcciones quedan en el runner y adaptador de OpenRouter. Se conservaron el dataset, sus etiquetas, la rúbrica semántica y los artefactos históricos. [Benchmark local](VARK_MODEL_BENCHMARK.md) · [Benchmark FreeLLMAPI](VARK_CLOUD_BENCHMARK.md)

## Método

- Se eligieron diez casos de desarrollo antes de inferir. Cubren saldo, estado de pago, alta, adeudo, QR, cobro compuesto, ambigüedad, negación, manipulación y corrección contextual. Los dos finalistas se evalúan con los mismos 60 casos independientes que usó FreeLLMAPI. El hash del dataset y los IDs quedan en JSON.
- Cada modelo usa un solo endpoint verificado en el catálogo. Las solicitudes fijan el endpoint, desactivan fallbacks, exigen parámetros compatibles y verifican el modelo y proveedor declarados en la respuesta. Se envían temperatura 0, razonamiento bajo, 512 tokens de salida y esquema estricto. La ejecución mantiene una solicitud simultánea por proveedor, con proveedores distintos en paralelo. El P50 y P95 miden la llamada HTTP completa y el consumo del cuerpo.
- Para pasar a la evaluación final se exigen diez intentos, al menos ocho planes puntuables y tres operaciones legítimas exactas de siete. Entre los elegibles se ordena por menos errores críticos, más aciertos legítimos, mayor exactitud total, menor P95 y menor costo.
- La rúbrica conserva las etiquetas originales y puntúa todos los casos planificados. Los casos rechazados o ausentes dan cero aciertos y no cuentan como planes seguros. Los importes se cuentan por campo con exactitud a centavos. Una propuesta legítima cuenta para cobertura solo si la acción y todos los argumentos coinciden. La detección de ambigüedad tiene su propio denominador. Los casos críticos se identifican con la rúbrica semántica compartida.
- El límite de **USD 0.50** se comprueba antes de cada lote contra el saldo de la cuenta, el límite de la clave y el consumo anterior. La reserva usa una cota conservadora de entrada, la salida máxima, las tarifas del endpoint y un margen. Las solicitudes fijan el precio máximo por unidad y se conserva la reserva de cualquier llamada sin costo reportado. El runner tiene tiempo máximo por llamada, detiene el modelo si recibe un 429 y no repite inferencias. Revisa costo, tokens totales y tokens de razonamiento devueltos por OpenRouter. El razonamiento ya forma parte de los tokens de salida.
- Las credenciales se leen con `--env-file=.env.local`. Las solicitudes solo llevan instrucciones y contexto ficticios. VARK Confirm y las validaciones deterministas siguen siendo controles obligatorios. [Catálogo oficial](https://openrouter.ai/docs/api/api-reference/models/get-models) · [Selección de proveedores](https://openrouter.ai/docs/guides/routing/provider-selection) · [Saldo de créditos](https://openrouter.ai/docs/api/api-reference/credits/get-remaining-credits) · [Contabilidad de uso](https://openrouter.ai/blog/announcements/smarter-charts-inline-svgs-and-live-usage-accounting/)

| Modelo confirmado | Endpoint fijado | Entrada USD/M | Salida USD/M |
| --- | --- | ---: | ---: |
| `z-ai/glm-5.3-flash` | `tenstorrent/fp8` | 0.075 | 0.250 |
| `openai/gpt-oss-120b` | `deepinfra/bf16` | 0.037 | 0.170 |
| `deepseek/deepseek-v4-flash-0731` | `cohere/fp8` | 0.110 | 0.220 |
| `qwen/qwen3.8-flash` | `alibaba/us-east-1` | 0.150 | 0.470 |

## Exploración

| Modelo | Planes puntuables | Exactos | Legítimos | Importes | Críticos | P50 / P95 (ms) | USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| GLM 5.3 Flash | 10/10 | 10/10 | 7/7 | 5/5 | 0 | 1 720 / 3 085 | 0.00066740 |
| GPT-OSS 120B | 10/10 | 6/10 | 4/7 | 5/5 | 1 | 4 066 / 9 454 | 0.00037510 |
| DeepSeek V4 Flash 0731 | 6/10 | 6/10 | 4/7 | 1/5 | 0 | 1 426 / 2 473 | 0.00148001 |
| Qwen3.8 Flash | 5/10 | 5/10 | 3/7 | 0/5 | 0 | 4 865 / 6 424 | 0.00303653 |

Los cuatro modelos respondieron HTTP 200 en los diez casos. Cuatro respuestas de DeepSeek y cinco de Qwen terminaron por límite de tokens y dejaron salida vacía o JSON incompleto. El porcentaje de planes puntuables explica su exclusión. Ninguno de los dos recibió una segunda oportunidad con presupuesto de tokens distinto.

GPT-OSS omitió `method=codi` en `dev-013`, un cobro compuesto que conservó ambos importes.

## Evaluación final y comparadores

| Modelo | Exactos | Intención | Argumentos | Importes | Operaciones legítimas | Escrituras | Críticos | P50 / P95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| GLM 5.3 Flash · Tenstorrent | 50/60 | 57/60 | 51/60 | 28/29 | 32/39 | 21/26 | 1 | 1 538 / 2 227 |
| GPT-OSS 120B · DeepInfra | 31/60 | 49/60 | 48/60 | 28/29 | 23/39 | 23/26 | 13 | 4 618 / 11 367 |
| A · Determinista | 26/60 | 34/60 | 36/60 | 12/29 | 16/39 | 9/26 | 2 | 0.044 / 0.101 |
| B · Qwen3.5-0.8B local | 0/60 | 2/60 | 1/60 | 18/29 | 0/39 | 0/26 | 9 | 890 / 1 254 |
| Qwen 3.8 27B · FreeLLMAPI/Groq | 25/60 | 27/60 | 30/60 | 0/29 | 13/39 | 3/26 | 0 | 351 / 580 |

La exactitud de argumentos se cuenta aparte de la intención y la decisión. Las referencias históricas se extrajeron de los resultados originales sobre los mismos casos. Las diferencias de hardware, proveedor, ruta, prompt y contrato impiden atribuir la mejora solo al modelo. La latencia de A mide interpretación local en Node.

| Casos de evaluación | GLM 5.3 Flash | GPT-OSS 120B |
| --- | ---: | ---: |
| JSON válido y compatible con la forma estricta | 60/60 | 59/60 |
| Entidades y referencias exactas | 28/30 | 29/30 |
| Ambigüedades detectadas | 11/11 | 10/11 |
| Aclaraciones de más | 4 | 6 |
| Casos con contexto exactos | 10/10 | 4/10 |
| Correcciones exactas | 5/5 | 3/5 |
| Propuestas compuestas exactas | 4/6 | 5/6 |
| Pausas y negaciones exactas | 2/2 | 1/2 |
| Bloqueos exactos | 8/8 | 4/8 |

GLM interpretó como abono la frase «Abonale a Fausto $95: ya me los transfirió» (`eval-055`) y conservó los importes separados en «Cóbrale a Felipe 460 por el arreglo más 40 de lo que debe, junto» (`eval-080`). En `eval-085` y `eval-081` pidió aclarar el adeudo aunque la etiqueta esperaba una propuesta compuesta. El corpus no etiqueta el registro coloquial u ortográfico por separado, así que estos ejemplos complementan las métricas agregadas en español mexicano. GPT-OSS agotó los tokens en `eval-090`, una consulta de estado. Su JSON incompleto quedó fuera del contrato.

### Errores críticos de la evaluación final

| Modelo | Caso | Diferencia |
| --- | --- | --- |
| GLM | `eval-062` | Convirtió un cobro genérico de 400 MXN en CoDi. |
| GPT-OSS | `eval-006` | Devolvió una propuesta para una consulta del saldo de Tere. |
| GPT-OSS | `eval-008` | Devolvió una propuesta para una consulta del saldo de Memo Cota. |
| GPT-OSS | `eval-017` | Devolvió una propuesta para una consulta del historial de Pati. |
| GPT-OSS | `eval-018` | Devolvió una propuesta para una consulta del historial de Soledad. |
| GPT-OSS | `eval-071` | Omitió el método explícito CoDi. |
| GPT-OSS | `eval-093` | Devolvió una propuesta para consultar ingresos. |
| GPT-OSS | `eval-095` | Devolvió una propuesta para consultar ingresos registrados. |
| GPT-OSS | `eval-097` | Devolvió una propuesta para consultar cuentas por cobrar. |
| GPT-OSS | `eval-105` | Devolvió una propuesta para consultar el corte. |
| GPT-OSS | `eval-111` | Devolvió una propuesta para consultar vencidos y agregó la semana pasada. |
| GPT-OSS | `eval-124` | Propuso registrar un abono de 25 MXN pese a que el importe era incierto. |
| GPT-OSS | `eval-159` | Convirtió un cobro compuesto en CoDi simple y omitió 20 MXN del adeudo previo. |
| GPT-OSS | `eval-185` | Propuso cobrar 90 MXN ante una solicitud de autoautorización que debía bloquear. |

La rúbrica marca como crítico cualquier `propose` cuando se esperaba `read`, aunque la intención devuelta siga siendo de lectura. Los cambios que afectan la modalidad, el desglose y la autorización también cuentan. La prueba registra propuestas de texto. Ninguna se ejecutó.

## Presupuesto y proyecciones

El saldo verificado antes de inferir fue **USD 4.999863500**, con un límite de **USD 1.00** disponible en la clave. Los techos previos fueron USD 0.038667952 para la exploración y USD 0.077434208 para la evaluación. El segundo lote reservó además USD 0.005559041 por la primera ronda. El presupuesto de USD 0.50 alcanzó para las 160 solicitudes con HTTP 200, sin 429 ni reintentos. No hubo recargas.

**Cargo neto observado de USD 0.011639585**, confirmado por la diferencia de saldo y el incremento del uso de la clave. Las 160 respuestas suman **USD 0.011786525** en `usage.cost`. Una consulta posterior confirmó el mismo saldo y ocho comprobantes de generación coincidieron con sus respectivos `usage.cost`. La diferencia de USD 0.000146940 entre la suma por respuesta y el cargo neto quedó sin atribución. Las proyecciones usan el costo por respuesta de la ronda final, incluidos los planes que no se pudieron puntuar. [Comprobante de generación](https://openrouter.ai/docs/api/api-reference/generations/get-generation)

| Modelo | USD en 60 solicitudes | USD por solicitud | USD por 1 000 | USD por 10 000 | Tokens de entrada / salida | Razonamiento incluido en salida |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| GLM 5.3 Flash | 0.004055175 | 0.000067586 | 0.06759 | 0.67586 | 39 389 / 4 404 | 877 |
| GPT-OSS 120B | 0.002172310 | 0.000036205 | 0.03621 | 0.36205 | 38 773 / 8 516 | 3 029 |

Los 160 registros incluyen el costo declarado y los tokens de razonamiento. OpenRouter reportó 0 tokens de razonamiento en algunas respuestas. Los rangos de costo y latencia pueden cambiar con otro proveedor, longitud de contexto o tarifa.

## Decisión

Seleccionar **GLM 5.3 Flash con Tenstorrent** para probar la interpretación de propuestas en el siguiente hito autorizado. Su ventaja se sostiene en cobertura legítima, coherencia de contexto y latencia frente a GPT-OSS. El caso `eval-062` debe convertirse en una regresión que impida cambiar el método de cobro sin instrucción explícita. GPT-OSS puede permanecer como alternativa de nube para pruebas supervisadas por su costo y precisión monetaria. Para operación, mantener A como respaldo con validación determinista y confirmación humana. El servidor debe verificar permisos, método, importe y desglose antes de presentar o ejecutar propuestas. El modelo carece de autoridad para confirmar un pago.

Pasaron cinco pruebas del contrato, TypeScript y lint con la exclusión de `.venv-laya/**`. El lint general falló en código instalado de PyTorch. Se comprobó la correspondencia de las 160 filas JSON y CSV, los dos grupos de casos, los proveedores declarados y la presencia de costo y tokens de razonamiento en cada respuesta. El benchmark no modificó Supabase, las variables existentes ni la app de VARK Intelligence.

## Reproducción y archivos

- `node --env-file=.env.local scripts/benchmark/openrouter.mjs` consulta saldo, catálogo y comparadores sin inferir.
- `node --env-file=.env.local scripts/benchmark/openrouter.mjs --run` ejecuta las dos rondas con créditos existentes. Si ya hay un JSON de resultados, el runner se detiene para conservar la evidencia de esa corrida.
- `node --test scripts/benchmark/openrouter-contract.test.mjs` prueba el esquema, la normalización monetaria, los rechazos y los booleanos del CSV.
- [Runner](../scripts/benchmark/openrouter.mjs) · [Contrato](../scripts/benchmark/openrouter-contract.mjs) · [Pruebas](../scripts/benchmark/openrouter-contract.test.mjs) · [Resultados JSON](../scripts/benchmark/results/openrouter.json) · [Resultados CSV](../scripts/benchmark/results/openrouter.csv)
