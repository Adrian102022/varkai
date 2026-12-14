# VARK Voice

Última validación · 6 de diciembre de 2026 · Prompt 025

> VARK escucha, comprende, propone y comunica. El comerciante conserva el control de su dinero.

**VARK Voice 2.0 (14 de diciembre de 2026).** El dictado se envía solo a VARK Intelligence al terminar de hablar. Hay conversación continua opcional y un fin de turno que tolera pausas. Arquitectura, benchmark y limitaciones en [VARK_VOICE_2.md](VARK_VOICE_2.md).

VARK Voice permite hablarle al asistente por turnos. Está dentro de VARK Intelligence y se abre desde el dashboard con **Hablar con VARK**. Está apagado por defecto (`VARK_VOICE_ENABLED=0`).

## Reconocimiento de voz

| Motor | Cuándo se usa | Dónde se procesa el audio |
| --- | --- | --- |
| Web Speech API | Primera opción en **Automático** y opción **Navegador**. Se solicita `es-MX`. | El dispositivo cuando el navegador informa que el paquete local está instalado. En los demás casos, el navegador decide si usa su servicio remoto. |
| Vosk | Respaldo de **Automático** cuando Web Speech falta o falla técnicamente. También se puede elegir **Local (Vosk)**. | En un worker del dispositivo mediante WebAssembly. La descarga inicial contiene el modelo, no audio del micrófono. |
| Cartesia | Opción manual cuando el servidor tiene habilitada la configuración de Cartesia. | El PCM viaja directamente a Ink-2 con un token temporal. |

El mismo selector está en VARK Intelligence y el mini chat. **Hablar** inicia la preparación, **Terminar dictado** solicita el final y **Cancelar** o **Esc** descarta el turno. El parcial solo se muestra mientras se escucha. El final se agrega al borrador respetando su texto y el límite de 500 caracteres. Puedes corregirlo antes de pulsar **Enviar**. VARK Confirm sigue controlando las autorizaciones.

**Local (Vosk)** requiere HTTPS o localhost, WebAssembly, workers, AudioWorklet y acceso al micrófono. Descarga bajo demanda `vosk-model-small-es-0.42` en un archivo comprimido de **39,748,934 bytes** (37.9 MiB). El modelo ocupa 60,286,598 bytes al descomprimirlo. El navegador reutiliza la descarga con Cache Storage si hay espacio y el almacenamiento está habilitado. Cuando la descarga está disponible, Vosk puede transcribir sin enviar audio a la red. Para enviar una instrucción a Intelligence se requiere conexión al servidor. El modelo es de español general y puede equivocarse con nombres, cantidades, acentos y siglas como CoDi. [Modelo oficial de Alpha Cephei](https://alphacephei.com/vosk/models) · [Paquete comprobado para navegador](https://huggingface.co/Andesprit/vosk-small).

El adaptador `vosk-browser@0.0.8` y el modelo se publican bajo Apache 2.0. El último lanzamiento en npm fue en diciembre de 2022 y el repositorio no está archivado. Next.js carga el adaptador pesado únicamente si se elige Vosk. [Repositorio de Vosk Browser](https://github.com/ccoreilly/vosk-browser) · [Versiones en npm](https://www.npmjs.com/package/vosk-browser?activeTab=versions).

VARK usa los paquetes que el navegador ya tiene instalados. La detección de `processLocally` y `available()` depende del navegador y sus políticas. La recuperación automática se activa ante incompatibilidad, fallo técnico o de red, y conserva la entrada por teclado ante un permiso denegado. [Reconocimiento local en MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally).

### Micrófono flotante

El micrófono de la esquina inferior derecha abre una captura con la prioridad automática de VARK Voice. Pulsa de nuevo mientras escucha para terminar el dictado. **Esc** cancela la captura sin incorporar la vista previa al borrador. Al terminar de hablar, la instrucción se envía sola a VARK Intelligence, aunque el mini chat esté cerrado. Con **Revisar antes de enviar** activado, o si la transcripción es dudosa, el texto aparece en **Revisa el dictado** para editarlo y enviarlo.

El turno se incorpora a la conversación habitual. La respuesta escrita y el control para escuchar aparecen en la tarjeta. Si la reproducción automática está habilitada, comienza al llegar el audio. Las propuestas de operaciones sensibles abren VARK Confirm. Si falta conexión, el dictado queda editable y puede enviarse cuando se restablezca.

### Prueba manual

1. Inicia la aplicación local con Supabase Local, un negocio ficticio y el flag existente `VARK_VOICE_ENABLED=1`. Web Speech y Vosk funcionan para el dictado aunque falte la clave de Cartesia.
2. Abre VARK Intelligence o el mini chat y escribe «Consulta:» en el campo. Elige **Automático**, pulsa **Hablar** y di «¿Cuánto me debe Ana?». Comprueba que el parcial no cambie el borrador y que el final se agregue a «Consulta:». Corrige el texto antes de enviar.
3. Elige **Local (Vosk)** en un perfil limpio. Comprueba el progreso de descarga, cancela y repite. Completa un segundo turno en el mismo navegador y comprueba que no haya otra descarga del archivo en la pestaña Red. Prueba también **Terminar dictado** y **Esc**.
4. Si el entorno de pruebas tiene Cartesia habilitado, elige **Cartesia** y usa únicamente una instrucción ficticia. El cliente de Sonic 3.6, el reproductor, el proveedor predeterminado de síntesis ElevenLabs y sus audios pregrabados conservan el flujo previo.

### Mediciones de laboratorio

Tiempos desde el clic, con audios sintéticos y el modelo real. La primera descarga se sirvió desde una copia local verificada. La caché caliente es la mediana de cinco turnos posteriores; cada turno inicia su propio worker.

| Motor y prueba | Escucha | Primer parcial | Final |
| --- | ---: | ---: | ---: |
| Web Speech simulado en Chromium | 22 ms | 130 ms | 424 ms |
| Web Speech simulado en Firefox | 14 ms | 117 ms | 422 ms |
| Vosk en Chromium, primera preparación | 2.45 s | 3.79 s | 6.90 s |
| Vosk en Chromium, caché caliente | 1.64 s | 2.97 s | 5.34 s |
| Vosk en Firefox, primera preparación | 4.22 s | 5.96 s | 9.10 s |
| Vosk en Firefox, caché caliente | 3.09 s | 4.55 s | 7.00 s |

Cada navegador descargó el modelo una vez para los seis dictados. El código del worker también se sirvió bajo demanda (5,785,767 bytes sin compresión, 2,345,670 al comprimirlo con gzip). Firefox no expuso Web Speech en el entorno. Las cifras del simulador verifican cuándo responde la interfaz; no miden la latencia del servicio del navegador ni de Cartesia. No se pudo aislar una medida de memoria del worker en este entorno. Alpha Cephei estima unos 300 MB para sus modelos pequeños en general. [Tamaño y memoria de referencia](https://alphacephei.com/vosk/models).

Vosk produjo un final en cada una de las seis muestras, con errores de transcripción. Por ejemplo, «Cobra por CoDi» salió como «cobra por ceo di» en Chromium y «cobra por di» en Firefox. El usuario puede corregir el resultado en el borrador. Safari, Android Chrome físico, el micrófono físico, Web Speech remoto y Cartesia en vivo quedan pendientes.

## Validación del Prompt 020.6.2

La configuración local ya tenía activada la voz **Fernanda** en español. Cartesia devolvió HTTP 200 tanto al consultar la voz como al sintetizar con Sonic 3.6. La síntesis devolvió un MP3 válido de 11 949 bytes. No se cambió `.env.local`.

El envío del texto escrito o de un dictado revisado entraba por una acción que devolvía solo texto. La reproducción automática del dictado directo descartaba los errores de `play()`. Ahora los tres recorridos piden la misma síntesis cuando VARK Voice está activo. El navegador prepara Web Audio con la interacción del usuario y cada respuesta conserva su audio durante la conversación. **Escuchar respuesta** vuelve a reproducir ese audio sin consumir créditos adicionales. Si el navegador bloquea la reproducción o el proveedor rechaza la síntesis, la interfaz avisa y muestra el texto.

| Comprobación | Resultado |
| --- | --- |
| Sonic 3.6 | Síntesis real con Fernanda en MP3. El navegador integrado de Codex mostró **Hablando** y **Detener respuesta** tras iniciar la reproducción. |
| Ink-2 | WebSocket real con PCM ficticio. Cartesia devolvió `turn.end` con «Hola, buenos días.». |
| VARK Confirm | Una instrucción escrita de alta ficticia abrió el diálogo a pantalla completa. Se reprodujo la respuesta, se canceló la propuesta y se comprobó que el negocio seguía con cero clientes. |
| Demo GLM | Cuatro turnos reales sobre localhost. GLM permitió saludar, pedir la ficha y mantener el contexto hasta «¿Y su saldo?». El saldo mostrado fue el valor ficticio de $180. |
| Presupuesto | Supabase Local registró seis síntesis y 353 créditos para el negocio ficticio. El replay reutiliza el audio. Hubo además dos síntesis directas breves y 3.68 s de PCM ficticio para diagnosticar el proveedor. El tope mensual de la app sigue en 1 000 créditos y la sesión GLM tuvo un tope de USD 0.01. El cargo exacto de GLM de esta corrida quedó sin conciliar. |
| Chrome | Chrome instalado cargó el inicio de sesión local. La herramienta de navegador detuvo el control porque no pudo verificar la URL de la ventana. Queda pendiente probar en Chrome el micrófono, el envío tras revisar la transcripción y la interrupción con una nueva activación. |

## Experiencia

| Elemento | Comportamiento |
| --- | --- |
| Botón **Hablar** | Activación explícita. Pide permiso al micrófono la primera vez. |
| Forma de onda | 24 barras calculadas con `AnalyserNode` sobre el audio real del micrófono. Con movimiento reducido se actualizan cuatro veces por segundo y sin transición. |
| Transcripción en vivo | Los textos de `turn.update` se muestran en gris mientras hablas. Nunca se interpretan. |
| Texto editable | Con **Revisar el texto dictado antes de enviarlo**, la transcripción final queda en el campo de texto para corregirla. Sin esa opción se envía y aparece en la conversación; **Corregir** en VARK Confirm la devuelve al campo. |
| Respuestas habladas | Sonic 3.6 lee una frase breve compuesta por el servidor al escribir o dictar. **Escuchar respuesta** reproduce el audio guardado en memoria. Sin voz configurada, la respuesta queda en texto. |
| Cancelar grabación | Botón o Escape. Cierra el micrófono y descarta el turno. |
| Interrumpir reproducción | **Detener respuesta**. Empezar a hablar también detiene el audio. |
| Control de silencio | Si no hay voz en 6 s, se cierra el micrófono. Cada turno dura como máximo 15 s. |
| Teclado | El campo de texto sigue disponible y es la alternativa completa. |

El estado se anuncia con `role="status"`. Durante el turno cambia entre **Conectando**, **Escuchando**, **Transcribiendo**, **Pensando**, **Hablando** y **Esperando confirmación**. Los fallos muestran el estado **Error** y un mensaje asociado.

## Flujo de una operación importante

1. Se muestra la transcripción final en la conversación.
2. El servidor construye y valida la propuesta con el intérprete autorizado actual.
3. El micrófono ya está cerrado: cada turno termina al recibir `turn.end`.
4. Se abre VARK Confirm. Puedes escuchar la respuesta dentro del diálogo antes de autorizar o cancelar.
5. El comerciante autoriza en pantalla.
6. Se ejecuta solo con los servicios autorizados existentes.
7. VARK lee el resultado verificado por el servidor.

Ejemplo, con texto real de las pruebas:

- Usuario: «Cóbrale con CoDi 350 pesos a María por la reparación más 200 del adeudo de refacciones».
- VARK: «Preparé un cobro de 550 pesos. Revisa los datos para continuar». Se abre VARK Confirm.
- Tras autorizar: «La solicitud de cobro está preparada».

VARK solo dice que un pago fue recibido si VARK Verify lo concilió. Con la simulación local activa, la pantalla muestra **Simulación · datos ficticios** y la voz empieza con «Simulación».

## Modelos y voz

| Uso | Modelo | Nota |
| --- | --- | --- |
| Reconocimiento en tiempo real | `ink-2` por `wss://api.cartesia.ai/stt/turns/websocket` | Admite español. No acepta `language_hint`, así que no se envía. |
| Grabación completa | `ink-whisper` por `POST /stt` con `language=es` | Adaptador listo (`transcribeRecording`); la interfaz usa el tiempo real. |
| Síntesis | `sonic-3.6` por `POST /tts/bytes`, `language=es`, MP3 a 24 kHz y 64 kbps | Respuestas de hasta 280 caracteres. |

La voz se elige entre las disponibles de la cuenta: `npm run voice:voices` hace una consulta de solo lectura a `GET /voices?language=es`, prioriza las que tienen acento `es-MX` y lista identificador, nombre y género. El identificador elegido va en `CARTESIA_VOICE_ID`. No se clonaron voces ni se inventaron identificadores. Criterio sugerido: natural, profesional, cercana, clara con cantidades; conviene escuchar cada candidata leyendo «Preparé un cobro de 1,234 pesos con 50 centavos».

## Consumo de créditos

| Concepto | Tarifa publicada | Cómo se mide |
| --- | --- | --- |
| Ink-2 en turnos | 3 créditos por segundo, silencio incluido | Se reservan 15 s (45 créditos) al abrir el micrófono y se ajusta a los segundos enviados al cerrar. |
| Ink-Whisper | 1 crédito cada 2 segundos | Por segundo de grabación. |
| Sonic 3.6 | Aproximadamente 1 crédito por carácter | Se reservan los caracteres exactos antes de sintetizar. |

Presupuesto: 1 000 créditos al mes para toda la cuenta (`VARK_VOICE_CREDIT_BUDGET`). Al agotarse, la voz se desactiva y se sigue por teclado. Con ese presupuesto caben unos 15 turnos hablados con respuesta de unos 70 caracteres. La interfaz muestra segundos de audio, latencia de transcripción, latencia de síntesis, latencia completa y créditos restantes. El saldo real de la cuenta se consulta en el panel de Cartesia; el endpoint de uso requiere una API key de administrador y no se usó. No se activan recargas ni se generan gastos adicionales.

## Demostración aislada de GLM

En `/app/inteligencia`, **Probar demo de voz** aparece al usar el entorno de desarrollo en localhost, Supabase Local y GLM en shadow. La interfaz ofrece frases de ejemplo. El servidor solo envía a GLM frases y contexto ficticios de la demo, con un máximo de 24 intentos por proceso y USD 0.01 por sesión de inferencia del proceso. La demo puede pedir aclaraciones y recordar a Alma Demostración. Las respuestas se sintetizan con Cartesia. El flujo operativo conserva su intérprete y sus validaciones.

`npm run voice:demo` sigue disponible para recorrer transcripciones ficticias con el intérprete simulado y el Action Engine. Su opción `--live` usa GLM 5.3 Flash en shadow con un tope de USD 0.01. Ambas demostraciones carecen de herramientas para ejecutar operaciones financieras.

## Primera prueba con Cartesia

1. Aplicar las migraciones en Supabase Local: `npx supabase migration up --local`.
2. En `.env.local`: `VARK_VOICE_ENABLED=1` y la API key existente. Reiniciar `npm run dev`.
3. Elegir la voz: `npm run voice:voices` y guardar `CARTESIA_VOICE_ID`.
4. Abrir VARK Intelligence en Chrome con un negocio de datos ficticios, pulsar **Hablar** y decir «¿Cuánto debe María?».
5. Probar un cobro compuesto ficticio, autorizar en VARK Confirm y revisar las métricas mostradas.
6. Comparar los créditos registrados con el panel de uso de Cartesia.

Fuentes: [Access token](https://docs.cartesia.ai/api-reference/auth/access-token), [STT turnos](https://docs.cartesia.ai/api-reference/stt/turns/websocket), [STT por lotes](https://docs.cartesia.ai/api-reference/stt/transcribe), [TTS](https://docs.cartesia.ai/api-reference/tts/bytes), [Voces](https://docs.cartesia.ai/api-reference/voices/list), [Modelos STT](https://docs.cartesia.ai/build-with-cartesia/stt-models/latest), [Modelos TTS](https://docs.cartesia.ai/build-with-cartesia/tts-models/latest), [Precios](https://docs.cartesia.ai/pricing).

## 2026-12-02 · Captura y cierre de turnos

El navegador carga el procesador PCM mientras espera el permiso y el ticket de voz. VARK mide el tiempo desde el clic hasta que Cartesia confirma la conexión y la espera entre el fin de habla y la transcripción final cuando el proveedor emite esos eventos. Un final vacío cierra las pistas sin enviar una instrucción. Cancelar corta el socket y el proceso de captura.

En un equipo Linux se probaron Chromium y Firefox con el micrófono real. El procesador entregó una trama PCM de 3,200 bytes y las pistas quedaron cerradas. El primer bloque estuvo listo en 213 ms en Chromium y 244 ms en Firefox en una muestra por navegador. Esa prueba no envió audio a la red. En Chromium, una respuesta de voz de un negocio ficticio comenzó a los 1,961 ms desde el envío. Se detuvo con el control de VARK Voice y se conservó la opción de reproducirla de nuevo.

Pasaron 21 pruebas de voz y regresión, ESLint y Turbopack con TypeScript. Quedan pendientes Safari y los equipos móviles físicos. WebKit de Playwright no pudo iniciarse por librerías del sistema ausentes.

## 2026-12-03 · Codex · Continuidad del PR #9 de VARK Voice

Al agotar los 15 segundos se detiene la captura de inmediato. El socket conserva un plazo de tres segundos para recibir el final en tránsito. El cierre se envía una sola vez y la transcripción solo se entrega una vez a Intelligence.

Al pulsar «Escuchar respuesta», el panel cierra cualquier captura activa antes de reproducir. La preferencia manual conserva ese botón y evita el inicio automático.

## 2026-12-05 · Migración de TTS a ElevenLabs (manteniendo Cartesia STT)

Se mantuvo Cartesia únicamente para reconocimiento de voz en tiempo real (`ink-2` vía WebSocket y `ink-whisper` en lote) y el flujo de VARK Intelligence con GLM 5.3 Flash. La síntesis de voz (Text-to-Speech) migró a ElevenLabs mediante el cliente de servidor `lib/voice/elevenlabs.ts` y el endpoint autenticado `POST /api/voice/tts`.

| Proveedor | Uso | Modelo / Voz |
| --- | --- | --- |
| Cartesia | Reconocimiento de voz (STT) | `ink-2` (turnos) / `ink-whisper` |
| ElevenLabs | Síntesis de voz (TTS) | Voz `Diana` (`LgkUduUnNELIv0NBU2rV`) · modelo `eleven_multilingual_v2` · formato `mp3_44100_128` |

## 2026-12-05 · Eliminación del límite mensual artificial de 1,000 créditos

Se eliminó el presupuesto mensual interno (`VARK_VOICE_CREDIT_BUDGET` / `1,000` créditos) mediante la migración incremental `supabase/migrations/20261205031000_vark_voice_remove_monthly_budget.sql`. ElevenLabs y Cartesia aplican directamente la cuota real de cada cuenta.

- `vark_ai_private.voice_usage` permanece activo únicamente como telemetría de observabilidad (`provider`, `model`, `characters_sent`, `provider_characters`, `status`, `error_code`, latencias) junto con los límites por minuto (12 solicitudes TTS y 6 STT por usuario/minuto).
- El manejo de errores en `components/voice/playback.tsx` distingue cuota agotada real en ElevenLabs (`credits`), límite temporal (`rate_limit` / `rate`), clave inválida (`unauthorized`), fallos de conexión o proveedor y servicio no disponible, conservando siempre la respuesta escrita en Intelligence.

## 2026-12-05 · Biblioteca de audios pregrabados (VARK Voice Phrase Library)

Se agregó el catálogo centralizado [phrases.ts](../lib/voice/phrases.ts), la validación en disco [phrase-files.ts](../lib/voice/phrase-files.ts) y el generador idempotente `npm run voice:phrases` ([generate-phrase-library.mjs](../scripts/voice/generate-phrase-library.mjs)).

| ID | Texto | Archivo | Condición de uso |
| --- | --- | --- | --- |
| `scope_outside_vark` | «Esa solicitud queda fuera de VARK AI. Aquí verás tus consultas y las respuestas del asistente.» | `/audio/vark-voice/phrases/scope_outside_vark.mp3` | Solo ante rechazos realmente fuera de alcance. |
| `codi_qr_generated` | «Se generó el QR.» | `/audio/vark-voice/phrases/codi_qr_generated.mp3` | Solo cuando el proveedor confirmó `qrStatus === "created"` tras VARK Confirm. |
| `payment_confirmed` | «Pago confirmado.» | `/audio/vark-voice/phrases/payment_confirmed.mp3` | Solo cuando VARK Verify confirmó el pago real (`state === "confirmed"` y proveedor real). |

El backend envía `audioPhraseId` en `Reply` y `withSpeech` / `speak()` cargan el MP3 estático sin llamar a ElevenLabs. Si el archivo falta en disco, el flujo cae automáticamente a ElevenLabs TTS.

## 2026-12-05 · Sprint 1 · Optimización de apertura de micrófono y ciclo de vida

Se conservó la división de proveedores vigente: Cartesia para reconocimiento de voz (STT `ink-2` / `ink-whisper`) y ElevenLabs para síntesis de voz (TTS con Diana `eleven_multilingual_v2` más los 3 MP3 locales pregrabados).

Mejoras aplicadas en [`lib/voice/audio-engine.ts`](../lib/voice/audio-engine.ts) y [`components/voice/vark-voice.tsx`](../components/voice/vark-voice.tsx):

- **Precarga segura del procesador PCM:** `/voice/pcm-capture.js` se solicita en caché HTTP durante tiempo inactivo (`requestIdleCallback`), al enfocar o pasar el cursor por **Hablar**, y al abrir el mini chat. Esta precarga nunca solicita permisos ni activa el micrófono antes de la acción del usuario.
- **Reutilización de `AudioContext` y `AudioWorklet`:** `VoiceAudioPool` crea un único `AudioContext` y carga `vark-pcm-capture` una sola vez por sesión. Al terminar cada turno, `releaseTurn()` detiene todas las pistas `MediaStreamTrack`, desconecta nodos y suspende el contexto para apagar el indicador del micrófono sin volver a compilar el worklet en turnos siguientes. `dispose()` cierra definitivamente el contexto al desmontar.
- **Inicio en paralelo con permiso ya concedido:** Cuando `navigator.permissions.query({ name: "microphone" })` reporta `granted`, `getUserMedia()`, `audioPool.prepare()` y `startListening()` corren en paralelo tras el clic en **Hablar**. Si el permiso está en `prompt` o es desconocido, el token temporal de Cartesia se solicita solo después de que el usuario concede permiso.
- **Limpieza determinista:** Al cambiar de pestaña (`visibilitychange`), perder conexión (`offline`), pulsar **Cancelar** o desmontar el componente, se abortan promesas en curso (`AbortController`), se cierra el `WebSocket` y se detienen las pistas del micrófono.
- **Métricas observables:** El componente mide `connectionMs`, `workletMs`, `firstPartialMs`, `sttMs` y reutilización del contexto (`reused`).

### Estado de verificación de voz

- **Pruebas automatizadas y de navegador local:** Pasaron las 32 pruebas de `tests/voice/vark-voice.test.mjs` y las pruebas de `VoiceAudioPool` en `tests/payments/sprint1-intelligence-voice.test.mjs` (verificando carga única del worklet, detención de pistas en `releaseTurn()` y cierre en `dispose()`). En Chromium local (`http://127.0.0.1:3000/app/inteligencia`) se comprobó la precarga HTTP `200 OK` de `/voice/pcm-capture.js` sin solicitar micrófono y la visibilidad del botón **Hablar** habilitado.
- **Pendiente fuera de sandbox:** Captura real con micrófono físico en Chrome de escritorio y móvil, latencia medida en red hacia Cartesia STT y audición en altavoz de respuestas de ElevenLabs TTS.
