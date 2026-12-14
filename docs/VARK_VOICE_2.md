# VARK Voice 2.0 y envío automático del dictado

Prompt 048 · Claude · 14 de diciembre de 2026 · integrado sobre `release/aws-amplify` (`d595ef7e`, conversación continua del Prompt 047) y publicado con GLM como intérprete generalista ([GLM](VARK_GLM_INTEGRATION.md)).

**Resultado.** El dictado se envía solo a VARK Intelligence en cuanto el comerciante termina de hablar, una sola vez y sin clic. La conversación continua escucha, procesa, responde y vuelve a escuchar cuando el audio terminó de verdad. Una pausa a mitad de un importe («cobra trescientos… cincuenta») ya no corta la instrucción, y una autocorrección dudosa («eran 350, no, 320») ahora pregunta en vez de preparar un importe. VARK Confirm sigue siendo el único camino para autorizar: enviar a Intelligence no autoriza nada.

## 1. Auditoría inicial

Revisé `components/voice/vark-voice.tsx`, `lib/voice/`, `lib/ai/`, la reproducción y los adaptadores de Web Speech, Vosk, Cartesia y ElevenLabs.

| Área | Hallazgo | Efecto |
|---|---|---|
| Envío | Cada dictado terminaba en «Revisa el dictado» y requería «Enviar instrucción». `appendDictation` concatenaba dictados repetidos. | Un paso manual por instrucción y riesgo de texto duplicado. |
| Web Speech | `continuous = false`: el navegador cierra en la primera pausa (~650 ms). | En la simulación, solo 33 % de las instrucciones con pausas llegaban completas. |
| Cartesia Ink-2 | El primer `turn.end` terminaba la captura. | Cortaba en pausas de ~1 s («cobra trescientos…»). |
| Ink-Whisper | Escribe miles con punto («1.200»). | Se leería como 1.20. No se usa en producción. |
| Conversación | No había modo continuo, estado de reconexión, detección de micrófono perdido a mitad del turno ni uso de la confianza del reconocedor. | Sin recuperación ni salida controlada. |
| Contexto | «Cobra 320 a Carlos, no, perdón, eran 350» preparaba 320. Las autocorrecciones caían fuera de alcance o cancelaban. | Riesgo de importe equivocado en la propuesta. |
| Comprensión | «¿Cuánto me deben todos mis clientes?» pedía un cliente. «Hazme el resumen de los cobros de hoy» se leía como cobro. | Preguntas de más en consultas frecuentes. |
| Producción | `.env.local` tiene `VARK_AI_MODE=shadow`: la capa determinista resuelve y GLM no se llama en tiempo real. | Decisión previa del proyecto. No la cambié. |

## 2. Arquitectura

### Integración con la conversación continua de producción

El Prompt 047 publicó su propia conversación continua (`lib/voice/continuous.ts`, `components/voice/continuous.tsx`). Tenía un segundo botón y un segundo camino de envío, y quedaba duplicada con la de Voice 2.0. Ahora hay un solo sistema:

- **Un solo ciclo de voz.** La máquina de `lib/voice/conversation.ts` sustituye a `continuous.ts`. Sus garantías pasaron a `tests/voice/conversation.test.mjs`: activación explícita, una reapertura por audio terminado y tickets vencidos que no se entregan.
- **Un solo camino de envío.** El dictado va de `onSubmit` a `submitDictation` y de ahí a `sendTurn(texto, { source: "voice", onAudioFinished })`, con la compuerta de duplicados. `mini-chat.tsx` y `panel.tsx` ya no tienen `continuous.submit` ni un segundo botón.
- **Lo que se conservó de producción:**
  - El aviso de privacidad del micrófono, mostrado una vez con el gesto del usuario. Una reapertura automática nunca lo salta.
  - `isPlaybackActive`, de modo que el audio en pausa o cargando cuenta como turno de VARK.
  - `restartListening`.
  - `onAudioFinished`: si el usuario corta la respuesta con «Detener», la conversación continua se apaga.
  - La regla de que **una propuesta apaga la conversación continua**. VARK Confirm se revisa sin micrófono abierto y cerrarlo no reabre la escucha. La pantalla avisa «Conversación continua en pausa».

### Responsabilidades

- **STT** convierte audio en texto. Web Speech (predeterminado), Vosk local y Cartesia Ink-2 siguen disponibles. No eliminé ni reemplacé proveedores.
- **Fin de turno** (`lib/voice/endpointing.ts`, adaptadores). Web Speech funciona en modo continuo y cierra tras 1.1 s de silencio después de un resultado final, o 1.9 s si lo último fue un parcial. Ink-2 acumula sus turnos y cierra tras 1.2 s sin voz, medida también con el nivel del micrófono. Si la frase queda abierta («cobra trescientos», «un abono de», «doscientos cincuenta y»), la espera sube a 2.2 s.
- **Conversación** (`lib/voice/conversation.ts`) es una máquina de estados pura: `idle`, `listening`, `processing`, `speaking`, `awaiting_confirmation`, `recovering` y `error`. Acepta una transcripción solo si pertenece al turno vigente y no se entregó antes. Además, descarta repeticiones del mismo texto en 6 s. El micrófono vuelve a abrirse 450 ms después de que la reproducción termina (`onended`), o 900 ms después de una respuesta sin audio o de cerrar VARK Confirm. Nunca escucha mientras VARK habla.
- **Envío** (`assistant-provider.tsx`). Una segunda compuerta descarta un envío de voz idéntico al anterior. Los mensajes dictados llevan `source: "voice"` y muestran «Dictado» con la opción «Corregir texto».
- **Interpretación.** Con `VARK_AI_MODE=glm`, GLM interpreta el habla libre: paráfrasis, muletillas, autocorrecciones, cambios de idea y frases largas. El intérprete local responde solo a lo inequívoco. Ver [GLM](VARK_GLM_INTEGRATION.md). La capa de contexto resuelve las autocorrecciones sobre una propuesta existente. Con dos importes o un cambio dudoso, pregunta. No modifica importes ni clientes en silencio.
- **Autorización.** Sin cambios: VARK Confirm, validación en el servidor y VARK Verify.

Reglas de la conversación continua:

- Se activa solo con «Conversación continua». Se sale con el mismo botón, con Esc, al ocultar la pestaña, sin conexión, al cortar la respuesta o cuando VARK prepara una propuesta.
- Dos turnos vacíos seguidos la apagan con un aviso.
- Un error recuperable reintenta dos veces (800 ms y 1.6 s). Un permiso retirado, la falta de micrófono o de soporte la apagan con un mensaje.
- Si la confianza del reconocedor es menor a 0.5, el texto va a revisión y no se envía.
- «Interrumpir y hablar» corta la respuesta y abre un turno nuevo. No hay interrupción por voz para que VARK no se escuche a sí mismo.
- «Revisar antes de enviar» (preferencia guardada en el navegador) conserva el flujo de revisión anterior para quien lo prefiera.

## 3. Implementación

Archivos nuevos: `lib/voice/conversation.ts`, `lib/voice/endpointing.ts`, `tests/voice/conversation.test.mjs`, `tests/voice/voice2-pipeline.test.mjs`, `scripts/benchmark/voice2-{corpus,eval,audio,stt,browser-stt}.mjs` y `docs/capturas/voice-2/`.

Archivos modificados: `lib/voice/{web-speech,cartesia-recognition,audio-engine,recognition,session}.ts`, `components/voice/vark-voice.tsx`, `components/intelligence/{assistant-provider,mini-chat,panel,message-view,assistant-launcher}.tsx`, `lib/ai/glm-brain.ts` (solo autocorrecciones) y `tests/voice/vark-voice.test.mjs` (un conteo de reproducción automática, de 3 a 4, por el nuevo envío de voz).

No modifiqué CoDi, Pey, VARK Verify, VARK Confirm, RLS, migraciones, variables de producción, la voz Diana ni el modelo `eleven_multilingual_v2`.

## 4. Benchmark antes y después

**Método.** «Antes» es una copia congelada de `lib/` previa a estos cambios (`build/voice2-bench/baseline`). Corpus: 19 instrucciones habladas (los ejemplos del prompt, paráfrasis nuevas, autocorrecciones, importes en palabras), 2 con pausa a mitad, 8 conversaciones de varios turnos y 5 transcripciones con errores deliberados. Todos los datos son ficticios.

### Comprensión de la transcripción (motor determinista, como en producción)

| Métrica | Antes | Después |
|---|---|---|
| Intención correcta | 87.5 % | 91.7 % |
| Autocorrecciones resueltas o preguntadas | 50 % | 100 % |
| Importes inventados o equivocados en una propuesta | 1 | 0 |
| Importe exacto | 85.7 % | 85.7 % |
| Nombre exacto | 92.9 % | 92.9 % |
| Latencia p95 | 8.1 ms | 4.8 ms |

Con GLM real (`--live`, OpenRouter) la precisión fue la misma y el p95 subió a 4.7 s. Dos frases siguen sin resolverse con ninguno de los dos motores (sección 7).

### Toma de turnos (Web Speech simulado como Chrome)

| Métrica | Antes | Después |
|---|---|---|
| Instrucciones completas con pausas | 33.3 % | 83.3 % |
| Instrucciones truncadas | 4 | 1 (pausa de 2.5 s) |
| Envíos duplicados | 0 | 0 |
| Pasos manuales por instrucción | 1 | 0 |
| Fin de turno | 650 ms y luego clic | ~1.8 s, sin clic |

### Reconocimiento con audio real

Las mismas 40 grabaciones para todos los proveedores: 19 limpias, 19 con ruido y 2 con pausa. Las generó ElevenLabs con la voz Diana (1,061 caracteres). La comprensión se calificó con el motor nuevo.

| Proveedor | WER | Comprendidas | Importe | Nombre | Importes equivocados | Latencia |
|---|---|---|---|---|---|---|
| Cartesia Ink-Whisper (lote) | 0.176 | 90 % | 58.3 % | 83.3 % | 3 | 260 ms por solicitud (mediana) |
| Cartesia Ink-2 sin cambios | 0.114 | 87.5 % | 66.7 % | 70.8 % | 3 | corta en pausas |
| Cartesia Ink-2 con VARK Voice 2.0 | **0.052** | **92.5 %** | 75 % | **83.3 %** | **0** | fin de turno 1.2 s (mediana) |
| Vosk local | 0.073 | 90 % | 75 % | 54.2 % | 0 | ~1.7 s de proceso, 1.1 s de carga del modelo |

Con la espera de frase abierta, Ink-2 con VARK Voice 2.0 recibió completa la grabación real «cobra trescientos… cincuenta pesos a Carlos con CoDi» (pausa real de ~1.4 s). Antes de esa espera bajaba a WER 0.080, 75 % de nombres y 1 importe equivocado. La otra grabación con pausa («Anótale a Juan Pérez una deuda. … de mil doscientos») sigue partida porque la primera mitad suena completa.

Web Speech no se pudo medir con audio real. El micrófono simulado de Chrome no entrega resultados al servicio de voz (`no-speech`), así que hace falta un micrófono físico.

## 5. Resultados de pruebas

**Integración y publicación (Prompt 048, sobre `d595ef7e`):**

- Suite completa `node --test`: 244 aprobadas, 0 fallidas, 9 omitidas por requerir Supabase con JWT.
- Esas 9 se ejecutaron aparte contra Supabase Local (`vark-ai-local`): 28 de 29 aprobadas, incluidas las de aislamiento entre negocios, RLS, idempotencia y Verify. Falló «Supabase local impide el alta directa sin aceptación vigente» porque Supabase Local no tiene la migración legal `20261214053638`, ya aplicada en producción. No toca este cambio.
- `node --test tests/voice/*.test.mjs`: 53/53. `tests/payments/glm-generalist.test.mjs`: 12/12.
- TypeScript y ESLint limpios. `next build --webpack` correcto.
- Evaluaciones:
  - `intelligence23 --strict`, principal y ciego: 0 fallas.
  - `intelligence22 --strict` y `sprint1`: 0 fallas.
  - `glm-current`: 149/150, la base conocida, con 0 errores críticos.
  - Con GLM real en modo `glm`: `intelligence23`, principal y ciego, con 0 fallas y 0 errores críticos. `voice2-eval --live` con 100 % de intención, 100 % de nombres y 0 importes inventados.
- En Windows, los archivos congelados de `action-engine2` deben estar con fin de línea LF. Con CRLF fallan por el hash, no por el código.

**Primera versión (sobre `e04ad828`, antes de integrar):**

- `node --test tests/voice/*.test.mjs`: 51/51. La base anterior tenía 44.
- La prueba «una instrucción dictada llega a GLM una sola vez y sin intervención manual» usa `VARK_AI_MODE=glm` y un GLM simulado que registra cada llamada, con la frase nueva «Oye, ¿me haces favor de ver cuánta lana me deben entre todos?». También repite eventos finales y lanza una segunda captura. Resultado: un envío, una llamada a GLM, modo `glm`, operación `receivables`.
- Intelligence y Action Engine: 90 de 92 pruebas pasaron (`vark-intelligence*`, `vark-glm`, `action-engine*`) y ninguna falló. Las 2 omitidas requieren Supabase local con JWT, y no lo levanté para no tocar el stack de Codex. `sprint1-intelligence-voice` 5/5.
- Evaluaciones sin regresión: `intelligence23 --strict` sin fallas (conjunto ciego incluido), `intelligence22 --strict` idéntico a `main` salvo tiempos, `sprint1` sin fallas y `glm-current` 149/150, igual que la base.
- TypeScript sin errores y ESLint limpio en voz, Intelligence, `glm-brain`, benchmarks y pruebas.

## 6. Evidencia visual

Capturas en [`docs/capturas/voice-2/`](capturas/voice-2/), repetidas sobre la versión integrada. El aviso de privacidad apareció una sola vez en todo el recorrido y no hubo envíos duplicados. Salen del compositor real (`useVarkVoice`) en una página de laboratorio temporal, ya eliminada, con un reconocedor y un Intelligence simulados. No hubo red, cobros ni datos reales. `estados.json` registra la fase de voz, la fase de conversación y el conteo de envíos en cada captura.

| Captura | Estado | Envíos |
|---|---|---|
| 01 | Disponible | 0 |
| 02 | Escuchando, con texto parcial | 0 |
| 03 | Procesando: el dictado se envió solo | 1 |
| 04 | Respondiendo | 1 |
| 05 | Respuesta terminada | 1 |
| 06 | Conversación continua: pausa de 1.6 s tras «Cobra trescientos» sin corte | 1 |
| 07 | Esperando confirmación en VARK Confirm ($350.00) | 2 |
| 08 | Tras cerrar VARK Confirm, la conversación continua queda en pausa (regla de producción) | 2 |
| 08b | El usuario la reactiva y vuelve a escuchar | 2 |
| 09 | Reconectando tras un corte de red | 2 |
| 10 | Permiso retirado: error y salida de la conversación continua | 2 |
| 11 | «Revisar antes de enviar»: el texto queda editable y no se envía | 2 |

## 7. Limitaciones restantes

- GLM añade unos 5 s en p95 a los turnos que interpreta. Las instrucciones inequívocas no lo esperan.
- Sin GLM (modo determinista o presupuesto agotado), «Hazme el resumen de los cobros de hoy» (ej-5) y una paráfrasis de abono (pa-2) siguen sin entenderse. Con GLM ambas se resuelven.
- Una pausa de más de ~2.2 s con la frase abierta, o de ~1.2 s con la frase cerrada, sigue partiendo la instrucción. La segunda parte llega como turno nuevo y la recuperación es una pregunta de aclaración.
- No hay interrupción por voz mientras VARK habla, solo el botón. Así se evita que el micrófono capte la respuesta.
- El TTS no se transmite por partes. La voz Diana y el modelo no cambiaron porque no hubo una comparación documentada que lo justificara.
- El audio del benchmark es sintético. Falta medir con voces reales de comerciantes, ruido de tienda y Web Speech con micrófono físico.
- Vosk acierta 54 % de los nombres. Ink-Whisper escribe «1.200». El normalizador corrige el formato de miles inequívoco y deja lo dudoso para que Intelligence pregunte.

## Reproducir

```powershell
node --test tests/voice/*.test.mjs
node --no-warnings scripts/benchmark/voice2-eval.mjs --before=build/voice2-bench/baseline --out=build/voice2-bench/eval.json
node --no-warnings --env-file=.env.local scripts/benchmark/voice2-audio.mjs
node --no-warnings --env-file=.env.local scripts/benchmark/voice2-stt.mjs --dir=build/voice2-bench --browser=build/voice2-bench/browser-stt.json
```

`voice2-eval.mjs --live`, `voice2-audio.mjs` y `voice2-stt.mjs` consumen créditos de OpenRouter, ElevenLabs y Cartesia. Usan solo frases ficticias.
