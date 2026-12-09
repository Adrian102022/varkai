# Arquitectura de VARK Voice

6 de diciembre de 2026 · Prompt 025

```mermaid
sequenceDiagram
    participant N as Navegador
    participant S as Servidor Next.js
    participant R as Adaptador de reconocimiento
    N->>R: Hablar
    Note over R: Automático prueba Web Speech y después Vosk si falla
    R-->>N: Captura lista y vista previa
    R-->>N: Un final
    N->>N: Cierra la captura y agrega el dictado al campo editable
    N->>S: Enviar borrador revisado
    S-->>N: Respuesta o propuesta, con síntesis si está disponible
    N->>N: VARK Confirm para operaciones sensibles
```

## Módulos

| Archivo | Responsabilidad |
| --- | --- |
| [`recognition.ts`](../lib/voice/recognition.ts) | Contrato común de eventos, inicio, finalización y cancelación. Serializa adaptadores y descarta eventos de un motor relevado o un turno cerrado. |
| [`web-speech.ts`](../lib/voice/web-speech.ts) | Detección de Web Speech, paquete local `es-MX` y normalización de errores. El navegador gestiona la fuente y expone eventos sin PCM. |
| [`vosk-recognition.ts`](../lib/voice/vosk-recognition.ts), [`vosk-model.ts`](../lib/voice/vosk-model.ts) | Archivo con revisión, tamaño y SHA-256 fijos. Cache Storage conserva solo el comprimido. Inicialización, extracción y reconocimiento en worker. Se termina el worker y se elimina su extracción de IndexedDB al cerrar el turno. |
| [`cartesia-recognition.ts`](../lib/voice/cartesia-recognition.ts) | Usa el ticket autenticado y el WebSocket existentes. Solicita el token en paralelo si el permiso ya está concedido, transmite PCM y liquida la reserva una vez. |
| [`lib/voice/cartesia.ts`](../lib/voice/cartesia.ts) | Cliente sin dependencias de Next.js: token temporal, URL del WebSocket, lectura de eventos, Ink-Whisper, Sonic y voces. Sin reintentos. |
| [`lib/voice/config.ts`](../lib/voice/config.ts) | Lectura de variables con listas de modelos permitidos, idioma español y voz con formato UUID. |
| [`lib/voice/elevenlabs.ts`](../lib/voice/elevenlabs.ts) | Cliente de servidor ElevenLabs TTS (`LgkUduUnNELIv0NBU2rV`, `eleven_multilingual_v2`) y consulta opcional de suscripción `/v1/user/subscription`. |
| [`lib/voice/credits.ts`](../lib/voice/credits.ts) | Parámetros de sesión (`maxListenSeconds`); sin topes mensuales ni equivalencias internas. |
| [`lib/voice/speech.ts`](../lib/voice/speech.ts) | Frase hablada a partir de la respuesta del servidor: importes en pesos y centavos, prefijo de simulación, una o dos frases. |
| [`lib/voice/session.ts`](../lib/voice/session.ts) | Máquina de estados pura. Solo `final` puede entregar texto al compositor; una propuesta suspende la captura. |
| [`lib/voice/server.ts`](../lib/voice/server.ts) | `server-only`: configuración, reservas, ajustes y síntesis. |
| [`lib/voice/actions.ts`](../lib/voice/actions.ts) | Server Actions autenticadas: disponibilidad, apertura y cierre del micrófono, turno de voz y resultado hablado de VARK Confirm. |
| [`public/voice/pcm-capture.js`](../public/voice/pcm-capture.js) | AudioWorklet que promedia y reduce a 16 kHz y envía tramas de 100 ms. |
| [`lib/voice/audio-engine.ts`](../lib/voice/audio-engine.ts) | Comparte captura PCM y un `AudioContext` suspendido entre turnos de Vosk y Cartesia. Libera pistas incluso si el permiso se concede después de cancelar. |
| [`components/voice/vark-voice.tsx`](../components/voice/vark-voice.tsx) | Selector, progreso, estado de escucha, límites de turno y métricas locales desde el clic. Muestra forma de onda únicamente a partir de un analizador con muestras. |
| [`lib/ai/turn-runner.ts`](../lib/ai/turn-runner.ts) | Deduplicación por solicitud de autorización de negocio (`React.cache`) entre `interpretTurn` y `withSpeech`, evitando 2 consultas repetidas a Supabase en cada turno hablado. |
| [`supabase/migrations/20261205031000_vark_voice_remove_monthly_budget.sql`](../supabase/migrations/20261205031000_vark_voice_remove_monthly_budget.sql) | Telemetría en `voice_usage` (`provider`, `model`, `characters_sent`, `provider_characters`, `status`, `error_code`) y límite por minuto sin tope mensual. Solo `service_role`. |

## Decisiones

- **Un motor por turno.** Web Speech arranca sin esperar `getUserMedia`, AudioWorklet, token ni WebSocket de Cartesia. El respaldo espera a que el motor anterior libere la captura. La selección manual solo abre el motor elegido.
- **Síntesis del servidor.** ElevenLabs y los audios pregrabados siguen en uso, con el cliente Sonic 3.6 de Cartesia disponible como antes. El servidor compone el texto que se usa en la respuesta.
- **Límites de captura.** Tras iniciar la escucha se espera hasta 6 s al comienzo del habla y se permiten hasta 15 s de captura. Vosk pide el final después de detectar 1.6 s de silencio cuando hay un parcial. Cancelar interrumpe la captura y descarta los eventos tardíos.
- **Mismo contrato que el teclado.** El dictado solo llena el compositor. Enviar usa el mismo flujo de texto y VARK Confirm conserva la autorización.
- **GLM y Action Engine en shadow.** La voz no los usa en el flujo operativo.
- Polling, Realtime y agentes gestionados de Cartesia quedan fuera.

## Fallos

| Fallo | Resultado |
| --- | --- |
| Sin permiso de micrófono | Mensaje y campo de texto. |
| Web Speech incompatible o error técnico | Automático intenta Vosk si la captura del navegador ya se cerró. |
| Descarga, almacenamiento o inicialización de Vosk | Progreso visible y cancelación durante la preparación. Si la caché no admite guardar el modelo, se puede completar el turno con la descarga actual. |
| Cuota real de ElevenLabs agotada (402 / `quota_exceeded`) o límite de Cartesia | Mensaje claro al usuario (`credits` / `rate_limit`); la respuesta escrita se conserva intacta y las operaciones financieras no se bloquean. |
| Pérdida del WebSocket | Error de conexión; el micrófono se cierra. |
| Falla la síntesis | La respuesta llega en texto. |
| Falla OpenRouter | No aplica al flujo operativo; la demostración de GLM informa el error y termina. |
