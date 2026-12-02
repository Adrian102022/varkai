# Arquitectura de VARK Voice

29 de noviembre de 2026 · Prompt 020.1

```mermaid
sequenceDiagram
    participant N as Navegador
    participant S as Servidor Next.js
    participant P as PostgreSQL
    participant C as Cartesia
    N->>S: startListening(negocio)
    S->>P: voice_reserve(stt, 15 s)
    S->>C: POST /access-token {grants: {stt}, expires_in: 60}
    S-->>N: URL wss con token temporal
    N->>C: PCM s16le 16 kHz, tramas de 100 ms
    C-->>N: turn.update (solo se muestra)
    C-->>N: turn.end con la transcripción final
    N->>C: {"type":"close"}
    N->>S: finishListening(segundos) e interpretVoiceTurn(transcripción)
    S->>S: interpretTurn · intérprete autorizado · herramientas
    S->>P: propuesta con huella y riesgo
    S->>P: voice_reserve(tts, caracteres)
    S->>C: POST /tts/bytes con el texto del servidor
    S-->>N: respuesta, propuesta y audio
    N->>N: VARK Confirm · autorización visual
```

## Módulos

| Archivo | Responsabilidad |
| --- | --- |
| [`lib/voice/cartesia.ts`](../lib/voice/cartesia.ts) | Cliente sin dependencias de Next.js: token temporal, URL del WebSocket, lectura de eventos, Ink-Whisper, Sonic y voces. Sin reintentos. |
| [`lib/voice/config.ts`](../lib/voice/config.ts) | Lectura de variables con listas de modelos permitidos, idioma español y voz con formato UUID. |
| [`lib/voice/credits.ts`](../lib/voice/credits.ts) | Tarifas publicadas y presupuesto. |
| [`lib/voice/speech.ts`](../lib/voice/speech.ts) | Frase hablada a partir de la respuesta del servidor: importes en pesos y centavos, prefijo de simulación, una o dos frases. |
| [`lib/voice/session.ts`](../lib/voice/session.ts) | Máquina de estados pura. Solo `final` produce un envío; una propuesta deja la voz en espera. |
| [`lib/voice/server.ts`](../lib/voice/server.ts) | `server-only`: configuración, reservas, ajustes y síntesis. |
| [`lib/voice/actions.ts`](../lib/voice/actions.ts) | Server Actions autenticadas: disponibilidad, apertura y cierre del micrófono, turno de voz y resultado hablado de VARK Confirm. |
| [`public/voice/pcm-capture.js`](../public/voice/pcm-capture.js) | AudioWorklet que promedia y reduce a 16 kHz y envía tramas de 100 ms. |
| [`components/voice/vark-voice.tsx`](../components/voice/vark-voice.tsx) | Interfaz, captura, forma de onda, WebSocket, reproducción y métricas. |
| [`supabase/migrations/20261130060000_vark_voice_usage.sql`](../supabase/migrations/20261130060000_vark_voice_usage.sql) | Registro de consumo, presupuesto de cuenta y límites por minuto. Solo `service_role`. |

## Decisiones

- **Reconocimiento directo del navegador a Cartesia** con un token de 60 s y permiso `stt`. Evita un proxy de WebSocket en Next.js y reduce latencia; la API key nunca sale del servidor.
- **Síntesis en el servidor**, dentro de la misma acción que produce la respuesta. Así Cartesia solo recibe texto que el servidor compuso. No existe un endpoint que sintetice un texto arbitrario del navegador.
- **Turnos, no conversación continua.** El micrófono se abre con un toque, se cierra al recibir `turn.end`, al cancelar, al llegar a 15 s o tras 6 s de silencio.
- **Mismo contrato que el teclado.** `interpretVoiceTurn` llama a `interpretTurn`; la voz no tiene una ruta propia hacia las herramientas.
- **GLM y Action Engine en shadow.** La voz no los usa en el flujo operativo.
- Polling, Realtime y agentes gestionados de Cartesia quedan fuera.

## Fallos

| Fallo | Resultado |
| --- | --- |
| Sin permiso de micrófono | Mensaje y campo de texto. |
| Presupuesto local agotado | La acción no emite token; mensaje y teclado. |
| Créditos de Cartesia o límite (402/429 o evento `error`) | Error de conexión con mensaje claro. La reserva del token fallido se ajusta a cero. |
| Pérdida del WebSocket | Error de conexión; el micrófono se cierra. |
| Falla la síntesis | La respuesta llega en texto. |
| Falla OpenRouter | No aplica al flujo operativo; la demostración de GLM informa el error y termina. |
