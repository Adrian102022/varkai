# Arquitectura de VARK Intelligence

~~~mermaid
flowchart LR
  A[Instrucción en el espacio de trabajo] --> B[Identidad y turno de negocio]
  B --> C[Adaptador de interpretación]
  C --> D[Validación y registro de herramientas]
  D --> E[Consultas RLS y respuesta estructurada]
  D --> F[Propuesta persistida con vencimiento]
  F --> G[Titular de la sesión confirma]
  G --> H[Transacción de PostgreSQL]
  H --> I[Cliente, adeudo o abono]
  H --> J[Borrador para Cobros]
  J --> K[VARK Pay y VARK Verify en su flujo habitual]
  L[Casos ficticios versionados] --> M[GLM en OpenRouter]
  M --> N[Contrato y comparación shadow]
~~~

La capa de lenguaje devuelve una intención o una aclaración estructurada. El servidor contiene una lista fija de herramientas. Cada turno ejecuta como máximo una herramienta, que consulta los módulos existentes o prepara un cambio. Las respuestas se generan desde los datos obtenidos y se presentan como métricas, registros o propuestas.

| Archivo | Responsabilidad |
| --- | --- |
| `lib/ai/language.ts` | Contrato `Model`, adaptador determinista, interpretación mexicana, validación de planes y tiempo máximo. |
| `lib/ai/risk.ts` | Nivel asignado por reglas de servidor. Las propuestas solo se publican cuando su tipo coincide con el riesgo previsto. |
| `lib/ai/openrouter.server.mjs` | Adaptador de Node para el laboratorio shadow con catálogo, contrato, telemetría y cuotas verificadas. |
| `lib/ai/tools.ts` y `contracts.ts` | Herramientas permitidas, entradas, contexto, resolución de fichas y salidas para la interfaz. |
| `lib/ai/actions.ts` | Identidad con `getUser()`, selección de negocio, control de turnos, emisión y confirmación. |
| `lib/ai/checkout.ts` | Lectura del borrador confirmado con comprobación del saldo al abrir Cobros. |
| `vark_ai_private.sessions` y `proposals` | Contexto y auditoría de emisión y ejecución. La confirmación y su resultado se guardan en una transacción. |
| `app/app/inteligencia/page.tsx` y `components/intelligence/panel.tsx` | Entrada privada, conversación acotada, opciones de selección, tarjetas y recuperación. |

El navegador mantiene hasta ocho intercambios en memoria. PostgreSQL conserva los últimos datos estructurados, una referencia al cliente, adeudo o pago, y el turno de la sesión. Un cambio mediante el selector emite un alcance nuevo. Tras veinte minutos sin turnos, el siguiente acceso requiere abrir la conversación de nuevo. La confirmación exige la propuesta del mismo alcance y permite reintentar con su identificador.

## Proveedores evaluados

| Opción | Consideración para el proyecto |
| --- | --- |
| OpenAI | Structured Outputs admite esquemas para extracción de intenciones. Requiere cuenta y decisión de modelo y tratamiento de datos. [Guía oficial](https://developers.openai.com/api/docs/guides/structured-outputs) |
| Gemini | Su salida estructurada admite un subconjunto de JSON Schema. La validación de negocio sigue en VARK. [Guía oficial](https://ai.google.dev/gemini-api/docs/structured-output) |
| DeepSeek | El modo JSON entrega un objeto JSON. El adaptador debe verificar el esquema y tratar respuestas incompletas. [Guía oficial](https://api-docs.deepseek.com/guides/json_mode/) |
| Qwen | Model Studio documenta modos JSON y JSON Schema. La disponibilidad depende del modelo. [Guía oficial](https://www.alibabacloud.com/help/en/model-studio/qwen-structured-output) |
| Ollama local | Permite probar salida estructurada en el equipo. Hay que medir latencia, memoria y calidad del español mexicano con un modelo concreto. [Guía oficial](https://docs.ollama.com/capabilities/structured-outputs) |
| APIs compatibles | El contrato admite un adaptador de inferencia. Para cada API se deben verificar el formato estructurado, errores, consumo, privacidad y modelos permitidos. |

El panel usa el adaptador determinista. GLM 5.3 Flash con Tenstorrent queda como candidato principal tras el benchmark. El laboratorio shadow verifica el contrato y compara intenciones con datos ficticios. El panel y sus herramientas quedan fuera del circuito de laboratorio. El selector mantiene deshabilitado el modo GLM. [Integración controlada](VARK_GLM_INTEGRATION.md) · [Control de costos](VARK_AI_COST_CONTROL.md)

Para integrar un modelo real, conserva el registro fijo de herramientas y valida sus salidas igual que las de los fixtures. Envía al proveedor el mínimo texto necesario, sustituye nombres y referencias por marcadores cuando el contrato lo permita y mantén la resolución de entidades en el servidor. Usa primero las pruebas de lenguaje y seguridad como conjunto de evaluación.
