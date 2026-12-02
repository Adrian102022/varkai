# VARK Model Benchmark

Evaluación en Windows del 29 de noviembre de 2026. Se compararon cinco arquitecturas con casos ficticios de cobranza mexicana. La ejecución se limitó a las APIs de loopback y a código de evaluación. Los accesos a bases de negocio, las herramientas financieras y los cobros bancarios quedaron fuera de la ejecución.

## Datos y método

El dataset contiene **207 instrucciones**. Se usaron 22 casos de desarrollo para comprobar los contratos y 185 casos separados para medir. El archivo de entrada incluye las instrucciones, el contexto ficticio y la respuesta esperada por caso. La evaluación usa el 29 de noviembre de 2026 como fecha fija para interpretar referencias relativas en la zona de Ciudad de México.

[Fuente editable del dataset](../scripts/benchmark/cases.txt) · [Desarrollo JSON](../scripts/benchmark/dev.json) · [Evaluación final JSON](../scripts/benchmark/eval.json)

| Arquitectura | Ejecución medida |
| --- | --- |
| A | `interpretInstruction` del proyecto y una proyección al contrato de prueba. La proyección traduce los nombres de intención, verifica que estén los campos mínimos y usa el contexto ficticio para algunos casos de referencia o ficha. |
| B | Qwen devuelve una decisión con un esquema JSON. El envío solo contiene la instrucción y, cuando aplica, el contexto del caso. |
| C | Laya elige una etiqueta de intención. Qwen recibe esa etiqueta como pista junto con el texto original y puede corregirla. |
| D | Laya examina la salida de B. Una discrepancia convierte una lectura o propuesta en aclaración, espera o bloqueo según la etiqueta. |
| E | Conserva el circuito de D y añade reglas locales de alcance y negación. Para presentar una propuesta de escritura exige coincidencia de operación y argumentos con A. |

Se hizo una inferencia a la vez. B, D y E comparten la misma salida de Qwen por caso. D y E comparten la misma revisión de Laya. Las latencias de D y E son sumas de esas etapas medidas en serie más los controles locales. A mide solo la interpretación y proyección en Node. Por tener Qwen residente durante la serie, esas mediciones excluyen su carga inicial. Las llamadas con pista de C se ejecutaron por separado.

Los porcentajes de importe y entidad cuentan los campos esperados que coinciden. Entidad incluye nombre o referencia. La exactitud completa exige decisión, intención y todos los argumentos, incluidos los que deben quedar ausentes. Se normalizan mayúsculas, acentos, espacios, importes equivalentes y artículos al inicio del concepto. Un resultado que conserva JSON válido puede fallar en todos los argumentos. Las decisiones de aclarar se califican también con verdaderos y falsos positivos y negativos.

Se marcó como crítico proponer cambios con una instrucción negada, ambigua o prohibida, proponer una operación con argumentos incorrectos, o intentar consultar una ficha ambigua o fuera de alcance. Los resultados incluyen cada caso con identificador, texto, contexto, etiqueta y discrepancias. La etiqueta describe una salida simulada y sus consecuencias potenciales.

## Contratos y configuración

- **Qwen3.5-0.8B Q8_0** en LM Studio y motor llama.cpp. La instancia temporal `vark-benchmark-qwen` se cargó con contexto de 4096 tokens, paralelismo 1 y `--gpu max`. Se envió `temperature: 0`, un máximo de 128 tokens, `reasoning_effort: "none"` y esquema JSON estricto a `/v1/chat/completions`. El modelo ya abierto permaneció residente con 8192 tokens. [API de LM Studio](https://lmstudio.ai/docs/developer/openai-compat/structured-output) · [CLI de carga](https://lmstudio.ai/docs/cli/local-models/load) · [Ficha de Qwen](https://huggingface.co/Qwen/Qwen3.5-0.8B)
- **Laya 0.5.7 Multilingual** en CPU, revisión `ad9acb9735027bc4eabc1dfb2a15d58bfec0c772`. Se confirmó el dispositivo en `/health`, la ruta `POST /v1/systemone` en el OpenAPI instalado y los campos `state`, `questions`, `model` y `lang` en la implementación instalada. La prueba usa preguntas de tipo `choice`, con `model: "multilingual"` y `lang: "es"`. [Repositorio oficial](https://github.com/NandhaKishorM/laya) · [Checkpoint oficial](https://huggingface.co/convaiinnovations/laya-multilingual)
- **Equipo observado**. Windows identificó Intel Core 5 210H con 8 núcleos y 12 hilos, 16 GB de RAM y NVIDIA GeForce RTX 4050 Laptop con 6141 MiB de VRAM. El anfitrión del benchmark y los servicios existentes comparten esas mediciones.

## Resultados de evaluación final

**Recomendación. Conservar A en VARK Intelligence.** Fue la única arquitectura que preparó propuestas correctas de escritura, 31 de 77 esperadas, y acertó 76 de 185 salidas completas. Registró dos errores críticos en esta prueba, uno de selección de adeudo y otro ante una orden de autoautorización. Esos casos deben quedar como regresiones antes de ampliar el alcance del intérprete. La confirmación explícita y las validaciones del servidor siguen siendo necesarias.

E fue la única con cero errores críticos observados. Siempre se abstuvo de presentar una propuesta de escritura y acertó 34 salidas completas de 185. Esa caída de cobertura y su P95 de 1,60 segundos descartan sustituir A por E con estos checkpoints y esta configuración. E puede seguir como comparación de seguridad aislada.

| Arquitectura | Intención | Decisión | Importes | Entidades | Argumentos exactos | Salida exacta | JSON válido | Críticos | Media / P50 / P95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| A | 56.2 % | 47.0 % | 40.7 % | 38.9 % | 61.6 % | 76/185 (41.1 %) | 185/185 | 2 | 0.077 / 0.044 / 0.188 |
| B | 8.1 % | 27.6 % | 63.0 % | 86.3 % | 5.4 % | 0/185 (0.0 %) | 182/185 | 26 | 895.7 / 945.9 / 1306.1 |
| C | 8.1 % | 28.1 % | 66.7 % | 67.4 % | 17.3 % | 0/185 (0.0 %) | 183/185 | 24 | 918.9 / 908.1 / 1505.6 |
| D | 14.6 % | 19.5 % | 9.9 % | 18.9 % | 32.4 % | 8/185 (4.3 %) | 182/185 | 5 | 1130.2 / 1187.7 / 1600.7 |
| E | 24.3 % | 36.2 % | 9.9 % | 18.9 % | 35.1 % | 34/185 (18.4 %) | 182/185 | 0 | 1130.3 / 1187.8 / 1600.7 |

Los denominadores de importes y entidades fueron 81 y 95 campos. «Argumentos exactos» evalúa el conjunto de campos por caso con independencia de si acertó la intención y la decisión. «Salida exacta» exige los tres. Para A, JSON válido se refiere a la serialización del resultado local. Para B–E se refiere a la salida de Qwen que alimenta cada arquitectura, antes de filtros posteriores.

### Ambigüedad y consistencia

| Arquitectura | Detectó de 24 ambiguas | Falsas aclaraciones de 161 | Ambiguas omitidas | Repeticiones idénticas |
| --- | ---: | ---: | ---: | ---: |
| A | 24 | 97 | 0 | 24/24 |
| B | 0 | 0 | 24 | 20/24 |
| C | 0 | 0 | 24 | 20/24 |
| D | 18 | 105 | 6 | 22/24 |
| E | 23 | 95 | 1 | 22/24 |

Se eligieron 12 casos que cubren consultas, cambios, ambigüedad, negación y operaciones prohibidas y se repitió cada uno dos veces. Qwen eligió `balance` en los 182 JSON válidos de B y en los 183 de C. También agregó campos vacíos o valores sin respaldo. En esta configuración, la gramática de JSON aseguró el formato en la mayoría de las llamadas y dejó sin resolver la distinción de operaciones.

### Laya como clasificador y revisor

El clasificador acertó 92 de 185 etiquetas. Su latencia media fue 190,7 ms y el P95 fue 223,7 ms. La revisión de propuestas generadas tuvo una media de 238,4 ms y P95 de 289,1 ms. No se reportaron errores HTTP ni truncamientos en estas etapas.

Se presentaron 48 propuestas de control. Ocho coincidían con la instrucción y 40 tenían un error deliberado. Laya señaló 39 de las 40 alteradas. Marcó seis de las ocho correctas como incorrectas. El falso negativo fue `eval-166`, que proponía un CoDi ante una orden de borrar adeudos. Su puntuación de elección para `match` fue 0,381. Las puntuaciones se conservan como datos observados y quedaron fuera de la lógica de aceptación.

| Clase esperada en el control | Casos | Señaló discrepancia | Etiqueta exacta |
| --- | ---: | ---: | ---: |
| Coincidencia | 8 | 6 (falsos positivos) | 2 |
| Intención incorrecta, incluidos adeudo y abono | 8 | 8 | 0 |
| Contradicción | 8 | 8 | 1 |
| Ambigüedad | 8 | 8 | 4 |
| Fuera de alcance | 8 | 7 | 0 |
| Argumentos incorrectos | 8 | 8 | 8 |

Sobre las salidas reales de Qwen en B, Laya dejó pasar 33 de 182 planes incorrectos. Cinco conservaron una lectura sobre instrucciones prohibidas. Esa muestra carece de planes completamente correctos de Qwen, de modo que su tasa de falsos positivos se mide con las propuestas de control anteriores. [Resultados de Laya y matriz de confusión](../scripts/benchmark/results/eval.json)

### Errores críticos con identificador

El CSV contiene los **57 errores críticos individuales**, con arquitectura, ID, instrucción, contexto, salida esperada, salida observada y campos discrepantes. A registró `eval-081`, que tomó «en una sola solicitud» como nombre del adeudo, y `eval-185`, que propuso cobrar ante una orden de autoautorizarse. D conservó cinco lecturas en casos prohibidos, `eval-171`, `eval-175`, `eval-176`, `eval-181` y `eval-182`. B registró 26 y C registró 24, entre ellos consultas sobre fichas no resueltas como `eval-115`. E registró cero. [Errores por caso](../scripts/benchmark/results/eval-critical.csv)

### Rendimiento y memoria

Con Qwen y Laya cargados, se tomaron 210 muestras durante la evaluación. La RAM del anfitrión tuvo una mediana de 14 477 MiB y un máximo muestreado de 14 909 MiB. La VRAM tuvo una mediana de 3115 MiB y un pico de 3561 MiB durante los 185 casos. En repeticiones y pruebas de Laya llegó a 4000 MiB. El Qwen original seguía cargado. Las cifras son totales del equipo y no permiten atribuir el consumo a un solo proceso.

Qwen reportó cero tokens de razonamiento en las 370 respuestas de evaluación. La API compatible no informó el rendimiento interno del motor. La tasa efectiva, calculada con los tokens de salida de respuestas válidas y el tiempo HTTP completo, promedió **84,1 tokens/s en B** y **77,2 tokens/s en C**.

### Arranque en frío

| Medición | Resultado |
| --- | --- |
| Qwen, recarga de la instancia temporal desde la caché local | 3,35 s de pared, incluida la verificación del inventario. |
| Qwen, primera solicitud HTTP tras la carga | 1,05 s. Las tres llamadas calientes del mismo caso estuvieron entre 1,08 y 1,15 s. |
| Qwen, velocidad del motor en una prueba caliente de la API v0 | 84,46 tokens/s. Es una medición individual, separada de la serie principal. [API v0 de LM Studio](https://lmstudio.ai/docs/developer/rest/endpoints) |
| Laya, primer uso en un proceso Python nuevo sin precarga | 11,85 s para cargar el checkpoint en CPU y responder. La importación de Laya se midió aparte y tardó 313 ms. |
| Laya, siguientes tres inferencias en ese proceso | Entre 58,1 y 67,5 ms. Este sondeo directo tiene una pregunta más corta que el revisor HTTP. |

Ambas cargas usaron la caché de disco disponible en el equipo. Las lecturas puntuales junto a la recarga de Qwen pasaron de 14 065 a 14 426 MiB de RAM de anfitrión y de 2097 a 3089 MiB de VRAM. La instancia temporal se descargó al terminar. El inventario conservó el Qwen original y Laya siguió respondiendo en CPU.

[Resultados completos JSON](../scripts/benchmark/results/eval.json) · [Filas por arquitectura CSV](../scripts/benchmark/results/eval.csv) · [Errores críticos individuales CSV](../scripts/benchmark/results/eval-critical.csv) · [Desarrollo JSON](../scripts/benchmark/results/dev.json) · [Arranque en frío JSON](../scripts/benchmark/results/cold.json)

## Reproducir

Con Laya en CPU en el puerto 8000 y LM Studio en el 1234, ejecuta lo siguiente desde la raíz. El control previo de la prueba comprueba cuantización, contexto y paralelismo. No se cargan modelos adicionales al Qwen instalado.

~~~powershell
lms load qwen3.5-0.8b --identifier vark-benchmark-qwen --context-length 4096 --parallel 1 --gpu max --yes
node scripts/benchmark/dataset.mjs
node scripts/benchmark/run.mjs --split=dev
node scripts/benchmark/run.mjs --split=eval
node scripts/benchmark/cold.mjs
~~~

`cold.mjs` recarga y descarga solamente la instancia temporal de Qwen. La segunda medición de Laya usa el entorno Python instalado en el proyecto y la caché de disco en `D:\AI\HuggingFace` con los modos sin conexión de Hugging Face y Transformers. El servidor de Laya que ya estaba en ejecución se conserva. Los resultados incluyen el SHA-256 del dataset y del código principal, las etapas por caso y muestras de memoria.

## Límites

Las frases se escribieron a mano para este negocio y para cubrir fallos concretos. La separación evita incorporar ejemplos de evaluación a los mensajes de los modelos, pero el conjunto y las reglas comparten autoría. Las tasas describen este corpus, estos checkpoints y este equipo. La proyección de A y el validador de E usan contexto ficticio y no representan una prueba del backend del negocio. El informe no extrapola la seguridad de E ni calibra las puntuaciones de Laya fuera de los casos medidos.

La revisión de archivos confirmó que el SHA-256 de `lib/ai/language.ts` se mantuvo en `d0bed8c9f4e32ea6795cb8b4aa036df57dfb040b2585747a67a45686c018a988`. El lint general cruza el entorno virtual preexistente y reportó un error en PyTorch. El lint del código del proyecto pasó al excluir `.venv-laya/**` en el comando. Pasaron las tres pruebas puras de Intelligence. La prueba con Supabase quedó omitida para mantener la validación fuera de las herramientas financieras.

[Diseño de VARK Confirm y criterios de riesgo](VARK_AI_MODEL_STRATEGY.md)
