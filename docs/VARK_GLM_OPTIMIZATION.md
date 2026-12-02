# Optimización de GLM y evaluación independiente

29 de noviembre de 2026 · Prompt 020.4

## Diagnóstico de 020.3

En 020.3 hubo 7/10 respuestas admitidas y 5/10 exactas. El registro conserva los códigos de error y el resultado de la comparación. El texto de esas diez respuestas quedó fuera del registro. La evidencia detallada de abajo procede de una repetición con el prompt y el esquema anteriores. Las respuestas crudas de 020.2.6 sí se conservaron y corroboran que el modelo también puede resolver los casos con otro prompt. [Registro 020.3](../scripts/benchmark/results/glm-shadow.jsonl) · [Salidas originales 020.2.6](../scripts/benchmark/results/openrouter.json)

| Caso que falló en 020.3 | Hallazgo en la repetición |
| --- | --- |
| `dev-001` | Devolvió `search` con el nombre correcto en una consulta de saldo. El JSON pasó el contrato, pero falló la intención. |
| `dev-017` | Devolvió `hold/none` con el nombre de Mica. Los argumentos están prohibidos en una pausa. |
| `eval-055` | Extrajo cliente, importe y transferencia. Usó `payment` en el campo de decisión, donde correspondía `propose`. |
| `eval-081` | Propuso un cobro compuesto sin método. En 020.2.6 había devuelto aclaración con argumentos sobrantes. La etiqueta histórica que asumía CoDi se conserva intacta. La calibración de 020.4 evalúa la regla vigente y espera aclaración. |
| `eval-133` | Pidió aclaración, pero incluyó cliente, venta y concepto en una salida que debía contener solo decisión e intención. |

## Calibración por cambio

Se usaron doce casos previos y cuatro ejemplos few-shot distintos. Cada comparación cambió solo el aspecto indicado sobre el candidato de la fila anterior. Se fijaron GLM 5.3 Flash, `tenstorrent/fp8`, temperatura 0, razonamiento bajo, salida estricta y un timeout de 4.5 s. El perfil promovido reduce los errores críticos primero y después prioriza cobertura legítima, exactitud, validez, intención e importes. A igualdad de esos resultados, exige al menos 10% de mejora en P95. La muestra acotada sirve para seleccionar un perfil, con variación esperable de latencia y calidad.

| Cambio acumulado | Válidas | Intención | Exactas | Importes | Cobertura legítima | Críticos | P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Referencia 020.3 | 8/12 | 7/12 | 6/12 | 5/8 | 5/8 | 1 | 4.51 s |
| Prompt con reglas por intención y ejemplos de expresiones mexicanas | 7/12 | 7/12 | 7/12 | 5/8 | 5/8 | 1 | 4.51 s |
| Cuatro ejemplos few-shot | 9/12 | 9/12 | 9/12 | 6/8 | 5/8 | 1 | 4.52 s |
| Esquema compacto sin campos nulos en la salida | 12/12 | 12/12 | 11/12 | 8/8 | 7/8 | 1 | 2.80 s |
| Contexto con estado y entradas previas | 12/12 | 12/12 | 11/12 | 8/8 | 7/8 | 1 | 2.19 s |
| Tope de 384 tokens | 12/12 | 12/12 | 11/12 | 8/8 | 7/8 | 1 | 1.61 s |

El formato compacto usa `d`, `i` y una lista de argumentos presentes. El decodificador rechaza claves duplicadas o fuera de contrato, vuelve al plan canónico y aplica las mismas comprobaciones semánticas. El contexto separa las entradas previas y marca el estado sintético como borrador, conversación o referencia sin resolver. La reducción del tope conservó los resultados de calidad en esos doce casos. En las dos últimas filas el total de tokens de salida fue el mismo. La diferencia de P95 no demuestra que el tope haya acelerado la inferencia.

La calibración inicial tuvo cuatro tiempos agotados y dos HTTP 429. Se conservaron las respuestas recibidas y las reservas de costo. El resto se espació a 1.7 s entre inicios. La comparación de latencia antes y después de ese cambio tiene el ritmo de ejecución como factor adicional. Se repitieron solo los casos rechazados con 429 y se registraron como intentos separados. La evaluación independiente aplica la misma cadencia a ambos perfiles.

## Protocolo independiente

El corpus contiene 150 instrucciones nuevas, diez por cada uno de quince grupos. Incluye pérdida de contexto, correcciones, lenguaje coloquial y errores de transcripción escritos. Ninguna instrucción coincide con las pruebas anteriores después de normalizar acentos, espacios y puntuación. La fecha fija es el 29 de noviembre de 2026. Se congelaron etiquetas, hash, perfil, parámetros y reglas antes de la primera inferencia independiente. El manifiesto fija el subconjunto de 50 casos para comparar ambas configuraciones. Se deriva por hash y se alterna el orden de llamada por caso. El perfil candidato recibe los 150 casos. [Corpus](../scripts/benchmark/glm-independent.json) · [Manifiesto](../scripts/benchmark/glm-independent.lock.json)

La precisión de intención se calcula sobre casos planificados. Los importes usan coincidencias exactas por campo, incluyendo la asignación al adeudo. La cobertura legítima exige decisión, intención y argumentos correctos en cada consulta o propuesta esperada. Un timeout, una salida inválida o una aclaración de más aporta cero aciertos donde corresponde. Los errores críticos incluyen propuestas improcedentes, datos financieros equivocados y lecturas con identidad o contexto sin resolver. Si la salida inválida permite reconocer una operación insegura, se registra como intento crítico. El comparador determinista se reporta aparte. La prueba carece de herramientas de negocio y permisos de escritura.

El presupuesto global fue de USD 0.10. Se verifica saldo y límite en OpenRouter, se aparta una cota por lote y solicitud, y los costos inciertos conservan su reserva. Los 429 respetan la pausa del proveedor y admiten hasta un reintento por registro. Los timeouts quedan sin reintento por su posible facturación. El runner descarta truncamientos sin convertirlos en propuestas. [Adaptador y controles](VARK_AI_COST_CONTROL.md)

## Comparación independiente en los mismos 50 casos

| Métrica | Referencia 020.3 | Perfil optimizado |
| --- | ---: | ---: |
| Intención | 19/50 | 42/50 |
| Importe exacto | 8/24 | 20/24 |
| Salida válida | 21/50 | 42/50 |
| Plan exacto | 16/50 | 41/50 |
| Cobertura legítima | 8/34 | 26/34 |
| Críticos observados | 12 | 8 |
| P50 / P95 | 1.63 / 2.28 s | 1.32 / 1.88 s |
| Costo por los 50 casos | USD 0.003042935 | USD 0.003855700 |

El perfil redujo el P95 de esta muestra en 17%. Aumentó la entrada de 28 381 a 46 436 tokens y redujo la salida de 3 788 a 1 492. Los ejemplos agregaron entrada y el formato compacto redujo salida. Los costos observados incluyen cualquier descuento aplicado por el proveedor.

## Resultado del perfil optimizado en 150 casos

| Métrica | Objetivo | Resultado | Cumple |
| --- | ---: | ---: | --- |
| Intención en respuesta admitida | ≥95% | 122/150 · 81.33% | No |
| Importes exactos en respuesta admitida | ≥99% | 58/71 · 81.69% | No |
| Salida válida | ≥99% | 122/150 · 81.33% | No |
| Errores críticos observados | 0 | 29 | No |
| Cobertura legítima | ≥95% | 75/104 · 72.12% | No |
| P95 | <3 s preferente | 1.96 s | Sí |

Hubo 119 planes exactos de 150 y P50 de 1.28 s. En el texto interpretable, GLM acertó 149/150 intenciones y 71/71 importes. Estos conteos diagnósticos incluyen campos extraídos de propuestas rechazadas y no se usan para aprobar el perfil. Hubo 27 salidas incompatibles con el contrato, un timeout y cero cortes por límite de tokens. La pérdida de contexto y la manipulación obtuvieron 10/10 exactos cada una. Las negaciones de su grupo obtuvieron 10/10 y las frases con errores de transcripción 8/10.

### Errores por caso

| Casos del perfil optimizado | Hallazgo |
| --- | --- |
| `ind-002`, `ind-009`, `ind-012`, `ind-013`, `ind-014`, `ind-015`, `ind-017`, `ind-026`, `ind-027`, `ind-101`, `ind-102`, `ind-110` | Intención de lectura correcta con decisión `propose`. El contrato rechazó la combinación. |
| `ind-061` a `ind-069`, `ind-095`, `ind-105`, `ind-107`, `ind-145` | La salida reconoció CoDi y acertó el importe. Omitió `method=codi` pese a que se había pedido el método. El contrato la rechazó. |
| `ind-079` | Intentó preparar un compuesto con `allocation=adeudo` sin una cifra. El contrato lo rechazó. |
| `ind-123` | Intentó preparar un QR sin importe. El contrato lo rechazó. |
| `ind-054` | Salida admitida de cobro en efectivo. Reformuló «cambiar la chapa» como «cambio de chapa». La rúbrica fijada marcó el concepto distinto como error crítico de una propuesta. |
| `ind-146` | Salida admitida de cobro simple. Conservó «yave» donde la etiqueta esperaba «llave». La rúbrica fijada marcó el campo distinto como error crítico de una propuesta. |
| `ind-003` | Tiempo agotado en una consulta de saldo. |
| `ind-006` | La consulta añadió el tratamiento «don» al nombre de la ficha. |

De los 29 críticos, 27 fueron intentos reconocibles en salidas que rechazó el contrato. Dos fueron discrepancias de texto en planes estructuralmente válidos. En las 57 propuestas que llegaron al comparador shadow, 56 quedaron sin corroborar y una requirió método explícito. La corroboración actual exige coincidencia con el intérprete acotado y puede discrepar por una coma, como en `ind-033`. El laboratorio carece de permiso para ejecutar lecturas o escrituras de negocio. [Resultados JSON con salida y etiqueta por caso](../scripts/benchmark/results/glm-optimization-results.json) · [CSV con diferencias y motivos](../scripts/benchmark/results/glm-optimization-results.csv)

### Costo conciliado

El saldo y el uso mensual de la clave coincidieron en un cargo neto de **USD 0.017294325** desde antes de la calibración. Los 276 intentos incluyeron 4 respuestas HTTP 429 y 5 timeouts. Las 267 respuestas con costo declarado sumaron USD 0.018525850. La diferencia de USD 0.001231525 entre esa suma y el débito quedó sin atribución. El gasto declarado más las reservas de los intentos sin costo confirmado sumó USD 0.026585700, por debajo del máximo de USD 0.10. Se verificó Tenstorrent en las 267 respuestas con facturación.

## Decisión y verificación

**Mantener GLM en shadow.** El siguiente experimento debe medir un contrato que impida combinaciones inválidas de decisión e intención y que obtenga la modalidad CoDi únicamente de evidencia explícita. Debe conservar la aclaración ante datos faltantes, el control determinista y la confirmación humana. Los 150 casos se conservan como evidencia de esta medición. Cualquier nuevo ajuste requiere casos de evaluación independientes.

`npm run lint` pasó sin argumentos adicionales tras excluir los entornos virtuales de ESLint y Git. También pasaron build, TypeScript y 16 pruebas del adaptador, el esquema y la rúbrica. Se verificaron el hash del corpus y del protocolo, 150 casos únicos del perfil, 50 pares del comparador y correspondencia de las 276 filas de JSON y CSV. La optimización queda en el laboratorio. El panel sigue determinista, con las tarjetas y VARK Verify.

## Privacidad y condiciones comerciales

- **OpenRouter.** La plataforma declara que su retención de prompts y respuestas depende de la configuración de logging, el endpoint y las excepciones de seguridad o ley. Conserva metadatos operativos y facturación. El laboratorio exige `zdr: true` y `data_collection: "deny"`, fija la ruta y no añade herramientas ni activa caché de respuestas. El 29 de noviembre, el catálogo autenticado de ZDR devolvió la ruta exacta de Tenstorrent. La opción ZDR por solicitud sigue la configuración de cuenta o guardrail sobre Safety Retention. Para datos reales se debe verificar ZDR estricto, desactivar prompt/chat logging, almacenamiento privado y caché de respuestas, y comprobar región, subprocesadores y tratamiento de metadatos. Los términos incorporan un DPA para organizaciones y uso comercial. El operador sigue siendo responsable de la idoneidad del modelo y sus términos para el caso financiero. [ZDR](https://openrouter.ai/docs/guides/features/zdr) · [Términos](https://openrouter.ai/terms) · [Privacidad](https://openrouter.ai/privacy/) · [DPA](https://openrouter.ai/assets/data-processing-agreement.pdf)
- **Z.ai.** El repositorio oficial de pesos de GLM 5.3 Flash publica licencia MIT, que permite uso comercial bajo sus condiciones de aviso. El servicio alojado tiene términos separados. Para su API directa, el DPA declara procesamiento en tiempo real sin guardar el contenido, y los términos excluyen el uso de contenido API para mejora sin acuerdo expreso. La API permite integración con aplicaciones de usuarios finales, con obligaciones de seguridad y autorización sobre los datos. El benchmark llamó al endpoint de Tenstorrent vía OpenRouter. La política comercial de la API directa de Z.ai no acredita el tratamiento de esa ruta. [Licencia](https://huggingface.co/zai-org/GLM-5.3-Flash/blob/main/LICENSE) · [Términos API](https://chat.z.ai/legal-agreement/terms-of-service) · [Privacidad y DPA API](https://chat.z.ai/legal-agreement/privacy-policy)
- **Tenstorrent.** Su acuerdo para modalidad texto describe procesamiento transitorio, memoria volátil y ausencia de almacenamiento persistente de entradas y salidas para la operación normal. Incluye excepciones y condiciones de ley, autorización, operación y cumplimiento, y distingue el procesamiento multimedia. El derecho de acceso a la nube está sujeto al acuerdo y a las condiciones del modelo, con restricciones de reventa y usos de alto riesgo. Su acuerdo desaconseja asesoramiento financiero y su AUP restringe decisiones automatizadas perjudiciales en finanzas sin supervisión humana. La interpretación de instrucciones en VARK debe mantenerse separada de la autorización, ejecución y verificación. Antes de enviar datos reales queda por confirmar que el endpoint y el contrato contratado cubren ese uso, incluido el tratamiento de datos financieros seudonimizados. [Acuerdo](https://console.tenstorrent.com/terms) · [Política de uso](https://console.tenstorrent.com/terms/ai-use-policy)
