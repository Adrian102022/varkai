# Cronología verificada de desarrollo (VARK AI)

**Fecha de auditoría:** 2026-12-04
**Fuentes verificadas:** `VARK_AI_documentacion_v3/00_DOCUMENTOS_MAESTROS/VARK_AI_PROYECTO.md`, marcas de tiempo de las 27 migraciones en `supabase/migrations/`, historial cronológico en `docs/CHANGELOG.md` y registro de commits en `.git/logs/HEAD`.

> **Nota sobre trazabilidad de Git y huso horario:**
> 1. Durante los primeros días (27 de noviembre al 1 de diciembre de 2026), el repositorio Git local se mantuvo inicializado en `main` sin commits hasta el primer commit consolidado `90e4d38` del 1 de diciembre de 2026 a las 22:11 (-06:00). El avance día por día de esa etapa está respaldado por las marcas de tiempo de los archivos en `supabase/migrations/` y las entradas fechadas en `docs/CHANGELOG.md` y `docs/CONTEXTO_Y_CONTINUIDAD.md`.
> 2. Algunas entradas del cierre del 4 de diciembre de 2026 en CDMX (`-06:00`) aparecen fechadas `2026-12-05` en UTC (por ejemplo, la migración `20261205031000_vark_voice_remove_monthly_budget.sql` creada localmente el `04/12/2026 09:03 p. m.` `-06:00`).

---

## 1. Antes del Periodo de Construcción (antes del 14 de noviembre de 2026)

| Etapa | Evidencia | Detalle |
| --- | --- | --- |
| Antecedentes conceptuales | `VARK_AI_PROYECTO.md` | Existían únicamente dos ideas previas no desarrolladas del autor (*VarkVoice* y *VarkCollect*). No existía repositorio, código fuente, esquema de base de datos ni integración de pagos. |

---

## 2. Periodo de Construcción oficial (14 de noviembre al 12 de diciembre de 2026)

### 26 de noviembre de 2026: definición y registro del proyecto
- Definición del equipo **Mexvark** y unificación del concepto **VARK AI** (*"Administra tu negocio hablando."*).
- Elaboración del paquete documental `VARK_AI_documentacion_v3/` (`VARK_AI_PROYECTO.md`, maestro de mercado/producto/UX v3 y brief de benchmarking).
- Estado confirmado al cierre del día: proyecto registrado, sin código escrito ni credenciales integradas.

### 27 de noviembre de 2026: base técnica, Supabase multiempresa, Auth, Clientes y Adeudos
- Inicialización de proyecto Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 y prueba inicial de dictado Web Speech API en `/`.
- Conexión verificada a Supabase (`lib/db/supabase/`, `proxy.ts`) y configuración de instancia local Docker (`vark-ai-local`).
- Migraciones SQL creadas y probadas con RLS y JWT locales:
  - `20261128002908_multiempresa_rls.sql` (`profiles`, `businesses`, `business_members`).
  - `20261128004648_alta_negocio_y_proteccion_owner.sql` (`create_business` y protección del `owner`).
  - `20261128043130_alta_inicial_idempotente.sql` (onboarding `/configurar-negocio`).
  - `20261128045223_clientes_multiempresa.sql` (`customers`, `/app/clientes`).
  - `20261128051730_adeudos_abonos.sql` (`debts`, `debt_payments`, `/app/adeudos`).
- Autenticación completa verificada con Mailpit (`/registro`, `/iniciar-sesion`, `/auth/confirm`, `/recuperar-contrasena`, `/actualizar-contrasena`).

### 28 de noviembre de 2026: inicio de integración Pey CoDi, VARK Checkout y VARK Verify
- Inicio formal de la integración con **Pey** desde cero: `app/api/webhooks/pey/route.ts`, `lib/integrations/pey/payment-event.ts`, verificación criptográfica `standardwebhooks` y migración `20261128184203_pey_webhook_events.sql`.
- Rediseño visual del panel y dashboard operativo (`/app`).
- Construcción del Punto de Cobro Universal (**VARK Checkout**, `/app/cobros`) con migración `20261129033524_punto_de_cobro_universal.sql` y sistema de movimiento (`VARK_MOTION_SYSTEM.md`).
- Construcción de **VARK Verify** con migración `20261129041842_vark_verify.sql` (`payment_requests`, `payment_events`, `payment_request_history`).

### 29 de noviembre de 2026: emisor QR CoDi Pey, VARK Intelligence, VARK Confirm y VARK Voice
- Implementación del emisor real de QR CoDi con `https://api.pey.mx/codi/qr` y presentaciones de cobro: migraciones `20261129190000_pey_codi_qr.sql` y `20261129191700_vark_pay_presentations.sql`.
- Implementación de **VARK Intelligence** (`/app/inteligencia`) con migraciones `20261129194337_vark_intelligence.sql` y `20261130003442_ai_supersede_proposals.sql`.
- Implementación de **VARK Confirm** (`20261130050000_vark_confirm.sql`) y registro inicial de voz **VARK Voice** (`20261130060000_vark_voice_usage.sql`).

### 30 de noviembre de 2026: VARK Acuerdos
- Implementación de promesas y planes de pago en parcialidades (`/app/acuerdos`) con migración `20261201025621_vark_acuerdos.sql`.

### 1 de diciembre de 2026: publicación inicial en GitHub
- Commit `90e4d38` (`2026-12-01T22:11:53-06:00`, autor `Adrian102022`): `Publicar proyecto VARK AI`. Consolida todo el avance construido del 27 al 30 de noviembre en `https://github.com/Adrian102022/varkai`.

### 2 de diciembre de 2026: pruebas controladas de Pey, GLM 5.3 Flash y ramas funcionales
- Verificación de webhook HTTPS público, prueba controlada con Pey que devolvió HTTP `201` para un QR CoDi de $0.01 MXN, e integración de `z-ai/glm-5.3-flash` vía OpenRouter (`fireworks/flex` con ZDR).
- Migraciones `20261202193000_pey_api_key_default_account.sql` y `20261202203000_pey_credential_binding.sql` para modalidad de cuenta CoDi vinculada a la API key.
- Borradores iniciales de privacidad, retención, términos y revisión de reglas del Hackatón (`docs/AVISO_DE_PRIVACIDAD.md`, `docs/TRATAMIENTO_Y_RETENCION.md`, `docs/TERMINOS_DE_USO.md`, `docs/REVISION_SEGURIDAD_Y_HACKATON.md`).

### 3 de diciembre de 2026: primer pago real CoDi conciliado e integración de PR #1 a #9
- Conciliación exitosa del primer pago real controlado de $0.01 MXN en Supabase Local mediante VARK Verify y respaldo autenticado por GET (`20261203194001_pey_qr_reconciliation_poll.sql`, `20261203195442_pey_verify_delivery_and_watch.sql`, `20261204030614_pey_verify_status_retry.sql`).
- Incorporación secuencial en ramas locales (`codex/pr-1-local` a `codex/pr-9-local`, commits `8841d3f` a `e1354cb`) de:
  - PR #1 (vencimiento dictado), PR #2 (matriz CI Linux/Windows), PR #3 (configuración de negocio, invitaciones y reversión auditable de abonos: `20261203205710` y `20261203205713`), PR #4 (portada y Resumen), PR #5 (evaluación de Intelligence 149/150), PR #6 (seguridad de Auth), PR #7 (VARK Reports y preferencias: `20261204023509`), PR #8 (rendimiento de Resumen: `20261204024559`) y PR #9 (captura PCM y turnos de voz).
- Commit `3fb4ae5` (`2026-12-03T21:24:24-06:00`, `Adrian102022`): `feat: consolida VARK AI y la verificación de pagos CoDi` en `codex/integracion-final`.

### 4 de diciembre de 2026 (y marcas UTC de madrugada del 5 de diciembre): experiencia unificada, GLM principal, VARK Resilient, VARK Dark, ElevenLabs, Acerca de VARK y documentación legal
- **VARK AI Experience:** botón flotante global y mini chat conectado a la misma conversación de `/app/inteligencia`.
- **Comprensión, deslizador móvil y sincronización multidispositivo:** mejoras de dictado decimal, deslizador de VARK Confirm y actualización en tiempo real de cobros CoDi.
- **Activación permanente de GLM 5.3 Flash** (Prompt 022) y transición automática de VARK Confirm a QR CoDi sin pasos redundantes (Prompt 023). Commit `16253ea` (`2026-12-04T14:15:05-06:00`, `Adrian102022`, PR #10).
- **Rediseño evolutivo, política de alcance y VARK Resilient:** migraciones `20261204205900_ai_domain_gate.sql` y `20261204212900_workspace_operation_outcome.sql`, PWA (`app/manifest.ts`, `public/vark-sw.js`) y borradores `sessionStorage`.
- **VARK Dark y migración TTS a ElevenLabs:** modo claro/oscuro/automático (`vark-theme`), migración de síntesis de voz a ElevenLabs (`eleven_multilingual_v2`, voz Diana) conservando Cartesia para STT, eliminación del límite artificial de 1,000 créditos (`20261205031000_vark_voice_remove_monthly_budget.sql`), corrección de continuidad conversacional, generación de biblioteca de 3 audios MP3 en `public/audio/vark-voice/phrases/` y creación de `/app/acerca-de`.
- **Consolidación en Git:** commit `e04ad82` (`2026-12-04T22:10:26-06:00`, `Adrian102022`): `feat: consolida el panel, VARK Resilient y la voz de VARK`.
- **Preparación de documentación legal y declaración de componentes:** creación de `docs/legal/` y `docs/hackathon/` sin alterar código funcional ni migraciones.

---

## 3. Hitos pendientes antes del cierre oficial (12 de diciembre de 2026)

1. Completar los datos del responsable y validar los avisos de privacidad antes de publicar en producción.
2. Confirmar el despliegue público definitivo en nube y el enlace de video demo para la entrega en el portal.
3. Realizar verificación física de micrófono, audio y tema en dispositivos móviles reales.
4. Confirmar licencia del repositorio, lista oficial de integrantes en el portal y estatus de participación en *Bounties*, y enviar la declaración definitiva (`DECLARACION_COMPONENTES_PORTAL.txt`).
