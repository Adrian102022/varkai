# Seguridad de VARK Voice

6 de diciembre de 2026 · Prompt 025

| Riesgo | Control |
| --- | --- |
| Exposición de la API key | `CARTESIA_API_KEY` solo se lee en `lib/voice/server.ts` (`server-only`). Ninguna variable de Cartesia usa `NEXT_PUBLIC_`. Una prueba revisa que los archivos del cliente no la mencionen. |
| Uso directo de Cartesia desde el navegador | Token temporal de 60 s con un solo permiso (`stt`), emitido por una Server Action que exige sesión, membresía en el negocio y `VARK_VOICE_ENABLED=1`. Web Speech y Vosk no solicitan el token ni generan consumo STT de Cartesia. |
| Acceso público a VARK Voice | El flag queda apagado por defecto. El flujo operativo vive en el panel autenticado. |
| Abuso de solicitudes | Límite de 6 sesiones de Cartesia y 12 solicitudes de síntesis por usuario y minuto en `voice_reserve`. Los turnos de STT duran hasta 15 s y el navegador abre una captura a la vez. Las respuestas habladas conservan el límite de 280 caracteres. |
| Síntesis de estados inventados | El servidor compone la frase con `speechFor` a partir de su propia respuesta. No hay endpoint que sintetice texto del navegador. |
| Autorización por voz | La voz usa el mismo intérprete que bloquea «sí», «confirmo» y las autoautorizaciones. Una propuesta suspende el reconocimiento y solo VARK Confirm autoriza. |
| Parciales como instrucciones | Los parciales solo se muestran. El final se entrega una vez al compositor y el usuario pulsa Enviar. Los eventos de un turno cancelado o sustituido se descartan. |
| Registro de datos sensibles | El reconocimiento no almacena grabaciones ni crea un registro adicional de transcripciones. El texto final sigue la política habitual del borrador. La telemetría de Cartesia y ElevenLabs conserva unidades y latencias. |
| Modelo Vosk alterado | La URL fija una revisión y una descarga de 39,748,934 bytes. El código verifica SHA-256 antes de usar el archivo y guarda el comprimido comprobado en la caché del navegador. |
| Captura abierta | El clic del usuario inicia la captura. Cancelar, cambiar de pestaña o desmontar libera las pistas y el worker o el WebSocket del turno. El reconocimiento nativo usa su cancelación propia. |
| Aislamiento multiempresa | La reserva exige membresía en el negocio; el turno de voz pasa por `interpretTurn` y sus RPC con RLS; el registro de consumo solo lo lee `service_role`. |
| Datos reales en pruebas | Se usaron proveedores simulados, voz sintética y registros ficticios de Supabase Local. |

El selector informa el destino del audio antes de usar el micrófono. Web Speech puede enviar el audio al servicio del navegador si el paquete local no está disponible. Vosk procesa el audio dentro del worker y solo descarga el modelo externo en la primera preparación o cuando la caché se elimina. Al seleccionar Cartesia se envía PCM al WebSocket de Ink-2. El envío a Intelligence sigue requiriendo la acción explícita del comerciante.
