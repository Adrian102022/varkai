# VARK Cloud Model Benchmark

Evaluación del 29 de noviembre de 2026. FreeLLMAPI autenticó con HTTP 200 y el catálogo `GET /v1/models?available=true` devolvió 87 entradas. El OpenAPI de la instalación reportó FreeLLMAPI 0.4.1. La clave unificada quedó en `.env.local` bajo `FREELLMAPI_API_KEY`. El operador confirmó que las cuentas habilitadas eran gratuitas. El endpoint de uso no expone el estado de facturación de esas cuentas.

## Método

Se reutilizaron el dataset y la rúbrica del [benchmark local](VARK_MODEL_BENCHMARK.md). La fase exploratoria usa los 22 casos de desarrollo. La evaluación toma 60 IDs del conjunto de evaluación original mediante un orden fijo derivado de SHA-256. Es independiente de los 22 casos de exploración y comparte casos con el benchmark local para comparar las respuestas ya medidas. No se encontraron resultados separados del Prompt 020.2.1 en el repositorio.

Las llamadas usan un ID explícito a través de `/v1/chat/completions`, temperatura 0, un límite de 384 tokens y datos ficticios. El script envía `X-FreeLLM-Cache: off` y `X-FreeLLM-Compress: off`. Excluye fallbacks, respuestas con otro modelo o plataforma y cambios de ruta después de fijarla. Una marcha atrás de formato requiere una ronda separada y conserva los datos de la primera. JSON Object se verifica con el mismo contrato local de campos, aunque el proveedor no imponga JSON Schema estricto. [API de FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/api/01-rest-api.md)

El script prioriza menos errores críticos, más resultados exactos, cobertura de escrituras y latencia. El 429 detiene las llamadas del modelo durante esa corrida. Los informes guardan el encabezado `Retry-After` y los tokens cuando el proveedor los devuelve. FreeLLMAPI informó proveedores habilitados y consumo mensual, con límites explícitos nulos en su configuración. Groq documenta 30 solicitudes por minuto y 8 000 tokens por minuto para los dos modelos evaluados en su plan gratuito. Las cuotas efectivas pueden variar por organización. [Límites de Groq](https://console.groq.com/docs/rate-limits)

## Resultados

Entre los cinco IDs seleccionados, **Qwen 3.8 27B** fue el único que terminó la evaluación. Kimi y DeepSeek no aparecieron en el catálogo filtrado. El candidato principal para una próxima evaluación de nube es Qwen. El respaldo operativo recomendado es el intérprete determinista. Las pruebas no aportaron un segundo modelo de nube validado.

| Candidato | Exploración puntuada | Exactos | Resultado y limitación |
| --- | ---: | ---: | --- |
| Qwen 3.8 27B | 22/22 | 11 | El esquema estricto inicial recibió 400. JSON Object con validación local recuperó la ruta `groq/qwen/qwen3.8-27b`. |
| GPT-OSS 120B | 22/22 | 0 | JSON Object con razonamiento bajo produjo JSON en los 22 casos. Los planes incumplieron el contrato. En un sondeo omitió `d` y devolvió el importe como número. |
| GPT-OSS 120B, esquema estricto con campos nulos | 3/22 | 1 | La variante compatible con Groq recuperó respuestas. El 429 dio `Retry-After: 6913` y detuvo la exploración. |
| Gemini 3.5 Flash | 2/22 | 2 | Ruta `google/gemini-3.5-flash`, latencias de 26,35 y 26,44 s. La tercera llamada agotó el tiempo y el sondeo de recuperación también. |
| Gemini 3.8 Flash | 0/22 | — | HTTP 502 en el primer formato y tiempo agotado en el sondeo. |
| GLM 5.3 Flash | 0/22 | — | Tiempo agotado en la primera ronda y el sondeo. |

El catálogo anunció los cinco modelos, pero la disponibilidad anunciada no reflejó esas incidencias. GPT-OSS 120B en JSON Object obtuvo 1 exacto de 9 respuestas de evaluación y recibió un 429 con `Retry-After: 6935`. El clasificador local descartó los tipos de datos y campos incompatibles. Para GPT-OSS, Groq documenta que Strict Mode requiere declarar todos los campos como obligatorios y admite `null` en campos opcionales. Esa variante se midió por separado. [Structured Outputs de Groq](https://console.groq.com/docs/structured-outputs)

### Comparación sobre los mismos 60 casos

| Modelo | Salida exacta | Intención | Importes | Operaciones legítimas exactas | Escrituras exactas | Críticos | P50 / P95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Qwen 3.8 27B · Groq | 25/60 | 27/60 | 0/29 | 13/39 | 3/26 | 0 | 351 / 580 ms |
| A · Determinista | 26/60 | 34/60 | 12/29 | 16/39 | 9/26 | 2 | 0,044 / 0,101 ms |
| B · Qwen3.5-0.8B local | 0/60 | 2/60 | 18/29 | 0/39 | 0/26 | 9 | 890 / 1254 ms |

Los importes cuentan coincidencias por campo aunque la intención sea incorrecta. Qwen en nube devolvió 60 JSON válidos y 32 planes conformes al contrato local. Acertó 8/30 campos de entidad y 30/60 conjuntos de argumentos sin incluir intención ni decisión. Detectó 8/11 casos ambiguos, omitió 3 y no registró falsas aclaraciones. Consumió 7 856 tokens reportados en exploración y 21 995 en evaluación. Un 429 indicó esperar 52 segundos. Tras la pausa se conservaron los casos previos y se completaron los restantes. Las respuestas puntuadas conservaron la misma ruta, con caché y compresión desactivadas.

El cero de errores críticos de Qwen describe planes admitidos en esta muestra. El fallo en los 29 campos de importe impide recomendarlo para preparar escrituras financieras. La comparación de inferencia incluye diferencias de modelo, transporte y formato. A conserva su mayor cobertura y sus dos errores críticos requieren regresiones.

## Archivos

- [Runner](../scripts/benchmark/cloud.mjs)
- [Inventario](../scripts/benchmark/results/cloud-inventory.json)
- [Primera ronda JSON](../scripts/benchmark/results/cloud.json) y [CSV](../scripts/benchmark/results/cloud.csv)
- [Qwen en JSON Object](../scripts/benchmark/results/cloud-object.json) y [CSV](../scripts/benchmark/results/cloud-object.csv)
- [GPT-OSS en JSON Object](../scripts/benchmark/results/cloud-gpt.json) y [CSV](../scripts/benchmark/results/cloud-gpt.csv)
- [GPT-OSS con esquema estricto compatible](../scripts/benchmark/results/cloud-gpt-schema.json) y [CSV](../scripts/benchmark/results/cloud-gpt-schema.csv)
- [Sondeos de compatibilidad](../scripts/benchmark/results/cloud-probes.json) y [sondeo GPT-OSS con razonamiento bajo](../scripts/benchmark/results/cloud-gpt-probe.json)

La opción sin argumentos de `node scripts/benchmark/cloud.mjs` solo consulta y guarda el inventario. Para inferencias se requiere `--free-accounts-confirmed` y verificar las cuentas habilitadas antes de cada ejecución. El benchmark se ejecuta en scripts aislados, sin acceso a herramientas financieras ni cambios en Supabase.
