# Seguridad de VARK Voice

29 de noviembre de 2026 · Prompt 020.1

| Riesgo | Control |
| --- | --- |
| Exposición de la API key | `CARTESIA_API_KEY` solo se lee en `lib/voice/server.ts` (`server-only`). Ninguna variable de Cartesia usa `NEXT_PUBLIC_`. Una prueba revisa que los archivos del cliente no la mencionen. |
| Uso directo desde el navegador | Token temporal de 60 s con un solo permiso (`stt`), emitido por una Server Action que exige sesión, membresía en el negocio y `VARK_VOICE_ENABLED=1`. |
| Acceso público a la voz experimental | Apagada por defecto. Sin sesión no se emite token. |
| Abuso de solicitudes | Límite de 6 aperturas de micrófono y 12 solicitudes TTS por usuario y minuto en `voice_reserve`; turnos STT de 15 s; respuestas TTS de hasta 280 caracteres; deduplicación concurrente en `lib/voice/server.ts` y control de concurrencia en navegador. ElevenLabs y Cartesia aplican la cuota real de cada cuenta sin tope mensual interno. |
| Síntesis de estados inventados | El servidor compone la frase con `speechFor` a partir de su propia respuesta. No hay endpoint que sintetice texto del navegador. |
| Autorización por voz | La voz usa el mismo intérprete que bloquea «sí», «confirmo» y las autoautorizaciones. Una propuesta suspende el reconocimiento y solo VARK Confirm autoriza. |
| Parciales como instrucciones | Solo `turn.end` produce un envío; lo comprueban pruebas de la máquina de estados y del lector de eventos. |
| Registro de datos sensibles | No se guardan audio, transcripciones ni texto sintetizado. El registro de consumo guarda unidades, créditos y latencias. `lib/voice` no escribe en la consola. |
| Aislamiento multiempresa | La reserva exige membresía en el negocio; el turno de voz pasa por `interpretTurn` y sus RPC con RLS; el registro de consumo solo lo lee `service_role`. |
| Datos reales en pruebas | Todas las pruebas usan mocks y datos ficticios. No se envió información a Cartesia. |

En producción, la transcripción de una instrucción real sí viaja a Cartesia para reconocerse y la respuesta del servidor se envía para sintetizarse. Antes de habilitar la voz para comerciantes hay que revisar las condiciones de retención y uso de datos de Cartesia y avisarlo en la interfaz.
