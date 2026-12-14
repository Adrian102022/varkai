> **Borrador para validación.** No constituye un aviso vigente ni una declaración aprobada.

# Matriz de tratamiento de datos, cumplimiento y propuesta de consentimiento (VARK AI)

**Fecha de auditoría técnica:** 2026-12-04
**Rama auditada:** `codex/integracion-final` (`D:\Hackathon`)
**Alcance:** Inventario real verificado en migraciones SQL (`supabase/migrations/`), código servidor/cliente (`app/`, `components/`, `lib/`, `public/`), matriz de cumplimiento legal y propuesta técnica de publicación en UI y registro de consentimientos (solo diseño; sin cambios de código en esta entrega).

---

## 1. Inventario de tablas en PostgreSQL (Supabase)

Todas las tablas operativas del esquema `public` y los esquemas privados `vark_ai_private` y `vark_verify_private` fueron auditadas directamente en las 27 migraciones de `supabase/migrations/`.

| Esquema y tabla | Titulares afectados | Datos personales o financieros que contiene | RLS habilitado | Retención actual en código / propuesta |
| --- | --- | --- | --- | --- |
| `auth.users` (Supabase Auth) | Comerciantes, admins, staff | Correo electrónico, hash de contraseña, metadatos de confirmación y sesión. | Administrado por Supabase Auth | Vigencia de cuenta; baja de cuenta creadora bloqueada por FK `businesses.created_by` (`PENDIENTE` política de baja/transferencia). |
| `public.profiles` | Comerciantes, admins, staff | `id`, `full_name`, `created_at`, `updated_at`. | Sí | Vigencia de cuenta (`on delete cascade` desde `auth.users`). |
| `public.businesses` | Comerciantes / negocios | `name`, `created_by`, `owner_membership_id`, `agreement_time_zone`, `reminder_days`. | Sí | Vigencia de negocio (`created_by` con `on delete restrict`). |
| `public.business_members` | Comerciantes, admins, staff | `business_id`, `user_id`, `role` (`owner`, `admin`, `staff`). | Sí | Vigencia de membresía; `owner` de referencia protegido por FK diferida. |
| `public.business_invitations` | Colaboradores invitados | `business_id`, `email`, `role` (`admin`, `staff`), `expires_at`. | Sí | **Implementado:** expira a los 7 días (`now() + interval '7 days'`). Propuesta: depurar invitaciones vencidas a los 30 días. |
| `public.user_preferences` | Comerciantes, admins, staff | `user_id`, `voice_autoplay`. | Sí | Vigencia de cuenta (`on delete cascade`). |
| `public.customers` | Clientes del comercio | `name` (1 a 120 chars), `contact` opcional (teléfono/correo, 1 a 200 chars), `business_id`. | Sí | Sin purga automática. Propuesta: durante relación activa del comercio y hasta supresión/cancelación salvo adeudos o pagos ligados (`on delete restrict`). |
| `public.debts` | Clientes del comercio y usuarios autores | `client_id`, `created_by`, `concept`, `description`, `original_amount` (MXN), `due_date`. | Sí | Sin purga automática. Propuesta: conservación fiscal/comercial definida por el responsable (p. ej. 5 años tras liquidación, sujeto a validación legal). |
| `public.debt_payments` | Clientes del comercio y usuarios autores | `debt_id`, `created_by`, `amount`, `payment_method` (`efectivo`, `transferencia`, `otro`), `reference`, `notes`, `paid_at`, `reversal_of`. | Sí | Registro auditable e inmutable (reversiones enlazadas vía `reversal_of`). Propuesta: igual que `debts`. |
| `public.checkout_operations`, `checkout_items`, `checkout_payments` | Comerciantes y, en crédito/CoDi, clientes | `client_id`, `debt_id`, `modality`, `total_amount`, `notes`, conceptos, cantidades, precios, `received_amount`, `change_amount`, `verification`, `verify_provider`. | Sí | Sin purga automática. Propuesta: conservación operativa/fiscal definida por el responsable. |
| `public.payment_agreements`, `agreement_installments`, `agreement_allocations`, `agreement_history` | Clientes del comercio y usuarios autores | Promesas/planes de pago, notas, fechas, montos, asignaciones e historial (`actor`, `event`, `detail` JSONB). | Sí | Sin purga automática. Propuesta: igual que `debts`. |
| `public.payment_receiving_accounts` | Comerciantes (`owner`) | `api_key_id`, `bank_account_id` (ULID Pey), `codi_status`, `live_enabled`, `authorized_by`, `receiving_mode`, `credential_binding_id`, huellas criptográficas. **Sin CLABE completa ni secretos en claro.** | Sí | Mientras la vinculación esté activa; historial auditable al rotar o revocar. |
| `public.payment_requests`, `payment_request_history` | Comerciantes y clientes/pagadores | `client_id`, `operation_id`, `debt_id`, `sale_amount`, `debt_amount`, `amount`, `currency`, `method`, `provider`, `external_request`, `recipient`, `reference`, `state`, `expires_at`, `confirmed_at`. | Sí | Expiración operativa del QR (360 a 3,600 s); registro histórico conservado para conciliación y auditoría. |
| `public.payment_events` y `public.pey_webhook_events` | Pagadores / conciliación | `transaction_id`, `delivery_id` / `webhook_id`, `event_type`, `amount`, `currency`, `reference` / `bank_reference`, `paid_at`, `outcome`, `reason`. | Sí (acceso privilegiado/controlado) | Conservación para idempotencia (impedir doble aplicación) y auditoría de pagos verificados. |
| `public.pey_qr_attempts` y `public.pey_qr_reconciliation_checks` | Comerciantes / cobros CoDi | `num_ref` (7 dígitos), `concept` (<=40 chars), `codi_qr_id`, `qr_string`, `qr_image`, `http_status`, `error_type`, intentos y resultado de respaldo. | Sí | Conservación vinculada a `payment_requests`. Propuesta: purgar `qr_image` base64 en solicitudes vencidas/antiguas si se desea minimizar almacenamiento. |
| `public.vark_pay_presentations` | Pagadores | `channel` (`qr`, `push`, `link`), `concept`, `phone_last_four` (4 dígitos) y `phone_fingerprint` (SHA-256) solo para `push`. **Nunca guarda celular completo.** | Sí | En cascada con `payment_requests`. |
| `vark_verify_private.pey_poll_leases` | Solo control interno | `request_id`, `token`, `expires_at`. Sin datos personales. | Esquema privado | Efímero (vigencia de reserva de sondeo). |
| `vark_ai_private.sessions` | Comerciantes, admins, staff | `actor`, `auth_session`, `business`, `scope`, `turn`, `slots` JSONB (<=6,000 bytes: turnos recientes, borradores pendientes, contexto), `touched_at`, contadores de ventana. | Sí (esquema privado) | Se sobrescribe por sesión; al cerrar sesión se invalida `auth_session`. Propuesta: tarea programada de depuración para sesiones inactivas >7 días. |
| `vark_ai_private.proposals` | Comerciantes, admins, staff (y datos del cliente/adeudo en borrador) | `kind` (`customer`, `debt`, `payment`, `checkout`), `payload` JSONB (<=3,500 bytes), `digest` SHA-256, `risk`, `expires_at`, `confirmed_at`, `cancelled_at`, `result_id`. | Sí (esquema privado) | **Implementado:** expira a los **5 minutos**. Propuesta: purgar propuestas no confirmadas expiradas tras 30 días. |
| `vark_ai_private.voice_usage` | Comerciantes, admins, staff | Telemetría únicamente: `actor`, `business`, `kind` (`stt`, `batch`, `tts`), `provider`, `model`, `characters_sent`, `provider_characters`, `status`, `error_code`, `latency_ms`. **Sin audio ni texto hablado.** | Sí (esquema privado) | Sin purga automática actual. Propuesta: retención operativa de 90 días y luego agregación/supresión. |

---

## 2. Inventario de almacenamiento en el navegador del usuario

| Tecnología | Clave exacta en código | Archivo fuente | Contenido | Ciclo de vida |
| --- | --- | --- | --- | --- |
| Cookies HTTP | Cookies de sesión Supabase (`sb-*`) | `lib/db/supabase/server.ts`, `proxy.ts` | Token de sesión autenticada. | Sesión activa; se limpia al cerrar sesión. |
| Cookie de cliente | `vark-theme` | `components/theme/theme-provider.tsx`, `lib/theme/theme.ts` | `"light"`, `"dark"` o `"system"`. | 365 días (`SameSite=Lax`). |
| `localStorage` | `vark-theme` | `components/theme/theme-provider.tsx`, `lib/theme/theme.ts` | `"light"`, `"dark"` o `"system"`. | Persistente en navegador. |
| `sessionStorage` | `vark-draft:v1:<userId>:<businessId>:<form>` | `lib/resilience/drafts.ts` | Borradores editables de formularios (clientes, adeudos, acuerdos, cobros, configuración, preferencias, texto del compositor). Excluye contraseñas, tokens, audio y teléfono CoDi. | TTL de 24 horas, máximo 24,000 bytes; se limpia al cerrar sesión (`clearWorkspaceStorage`) o cerrar la pestaña. |
| `sessionStorage` | `vark-assistant-chat:<userId>:<businessId>` | `components/intelligence/assistant-provider.tsx` | Mensajes visibles de la conversación activa del asistente en la pestaña actual (validados contra `scope` de servidor). | Se limpia al cerrar sesión (`clearWorkspaceStorage`) o cerrar la pestaña. **Nota de riesgo menor:** puede contener nombres de clientes o montos consultados mientras la pestaña siga abierta en un equipo compartido. |
| Cache Storage (Service Worker) | `vark-public-v1` | `public/vark-sw.js` | Exactamente 5 archivos públicos: `/vark-offline.html`, `/vark-offline.js`, `/vark-192.png`, `/vark-512.png`, `/voice/pcm-capture.js`. | Se reemplaza en nuevas versiones del Service Worker. Cero datos privados o financieros. |
| IndexedDB | No existe | Verificado en todo `app/`, `components/`, `lib/`, `public/`. | Ninguno. | No aplica. |

---

## 3. Flujos de datos hacia terceros y encargados

| Destino / Endpoint real | Archivo fuente | Dirección | Carga exacta enviada o recibida | Clasificación LFPDPPP |
| --- | --- | --- | --- | --- |
| **Pey API** (`https://api.pey.mx/codi/qr`, `/transaction/codi/qr/{id}`, `/transaction/api-key`, `/bank-account/{id}`) | `lib/integrations/pey/client.ts` | Salida HTTPS + Entrada webhook (`app/api/webhooks/pey/route.ts`) | Envía `amount`, `concept` (<=40 chars), `expiration`, `numRef`, `metadata.varkRequest`, opcional `bankAccountId`. Recibe QR, `transactionId`, `amount`, `datePaid`, `numRef`, `concept`, estado CoDi y hasta `clabeLast4` en consulta administrativa. | Remisión a **encargado** (Koshi, S.A. de C.V., Cláusula 9 Términos del API). |
| **OpenRouter -> Fireworks AI (`fireworks/flex`)** (`https://openrouter.ai/api/v1/chat/completions`, `/key`, `/credits`, `/models/.../endpoints`) | `lib/ai/openrouter.server.mjs`, `lib/ai/glm-brain.ts` | Salida HTTPS servidor | Envía instrucción en lenguaje natural, fecha, contexto acotado de turno y esquema JSON estricto, con `provider.zdr: true`, `provider.data_collection: "deny"`, `only: ["fireworks/flex"]`, `allow_fallbacks: false`. | Remisión internacional a encargado (OpenRouter) y subencargado (Fireworks AI). `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`. |
| **Cartesia** (`https://api.cartesia.ai/access-token`, `/stt`, `wss://api.cartesia.ai/stt/turns/websocket`) | `lib/voice/cartesia.ts` | Servidor solicita token 60 s; navegador transmite audio WSS directo a Cartesia | Audio PCM 16 kHz capturado tras clic del usuario; devuelve texto transcrito. Clave API nunca llega al navegador. | Remisión internacional a encargado. `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`. |
| **ElevenLabs** (`https://api.elevenlabs.io/v1/text-to-speech/{voiceId}`, `/v1/user/subscription`) | `lib/voice/elevenlabs.ts`, `app/api/voice/tts/route.ts` | Salida HTTPS servidor | Envía texto de respuesta aprobado por servidor (<=280 chars), `model_id: "eleven_multilingual_v2"`, `voice_id: "LgkUduUnNELIv0NBU2rV"`. Recibe audio `audio/mpeg`. Frases frecuentes se sirven desde `public/audio/vark-voice/phrases/*.mp3` sin llamar a ElevenLabs. | Remisión internacional a encargado. **Riesgo detectado:** planes no Enterprise entrenan por defecto salvo opt-out explícito (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| **Supabase** (`NEXT_PUBLIC_SUPABASE_URL`) | `lib/db/supabase/*` | Salida HTTPS/WSS | Autenticación, consultas PostgREST con RLS y eventos Realtime filtrados por `business_id`. En desarrollo actual corre en Docker local (`vark-ai-local`). | Remisión a encargado (al desplegar en nube Supabase). `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` región y DPA. |
| **WhatsApp (`https://wa.me/...`)** | `components/agreements/reminder.tsx`, `components/checkout/codi-qr-panel.tsx` | Enlace externo manual abierto por el usuario | Texto precargado editable (recordatorio o enlace/datos de cobro) y teléfono si existe en la ficha. Sin API ni envío automático desde VARK AI. | Acción directa del usuario comerciante fuera de los servidores de VARK AI. |

---

## 4. Matriz de cumplimiento (Parte 5)

### 4.1 Aviso de privacidad y cumplimiento LFPDPPP (2025) / Pey

| Requisito | Estado | Evidencia / Hallazgo real |
| --- | --- | --- |
| Identidad y domicilio real del responsable | `COMPLETO` | Confirmado: **Roberto Adrian Espinal Leaños** (persona física, nombre comercial **Mexvark**, sin constituir como persona moral), con domicilio autorizado en `[domicilio reservado para la versión validada]` (colonia y C.P. opcionales pendientes de confirmación si se requieren). |
| Correo y canal real de privacidad / ARCO | `COMPLETO` | Confirmado: `[canal ARCO reservado para la versión validada]` con asunto sugerido `Solicitud de derechos ARCO - VARK AI`. |
| Aviso de privacidad integral redactado con base en auditoría real | `REQUIERE_REVISION_LEGAL` | Redactado en `docs/legal/AVISO_PRIVACIDAD_INTEGRAL.md` conforme a LFPDPPP 2025 (SABG) y código real; requiere validación por abogado mexicano y llenado de marcadores. |
| Aviso de privacidad simplificado redactado y coherente | `REQUIERE_REVISION_LEGAL` | Redactado en `docs/legal/AVISO_PRIVACIDAD_SIMPLIFICADO.md`; coherente con el integral, pendiente de marcadores y URL definitiva. |
| Distinción clara de finalidades primarias y secundarias | `COMPLETO` | Documentado en ambos avisos; confirmado en código que no hay marketing ni perfilamiento comercial. |
| Consentimiento expreso para datos financieros o patrimoniales | `PENDIENTE` | Regla documentada, pero la UI y la base de datos aún no capturan ni registran evidencia de consentimiento (`ver sección 5`). |
| Delimitación de roles con Pey / Koshi (Cláusula 9) y no aval (Regla 16.3) | `COMPLETO` | Verificado en `pey.mx/legal/terminos-api` (24 h integrador -> Koshi, 72 h Koshi -> integrador) y `hackatonmexico.com/reglas`; reflejado en ambos avisos. |
| Transparencia de IA (GLM 5.3 Flash / OpenRouter / Fireworks) y supervisión humana | `COMPLETO` | Verificado `zdr: true`, `data_collection: "deny"`, VARK Confirm y VARK Verify en código; derecho de oposición a decisiones automatizadas incluido (LFPDPPP 2025). |
| Transparencia de Voz (Cartesia STT, ElevenLabs TTS, sin biometría ni audio en BD) | `COMPLETO` | Verificado en `lib/voice/*` y `20261205031000_vark_voice_remove_monthly_budget.sql`. |
| Verificación de opt-out de entrenamiento en ElevenLabs y ZDR/DPA de proveedores | `NO_VERIFICADO` | No existe constancia contractual o captura de configuración de cuenta para ElevenLabs, Cartesia, OpenRouter, Fireworks ni Supabase en producción. |
| Plazos definitivos de retención y flujo de baja de cuenta creadora | `PENDIENTE` | Existen TTL efímeros (5 min, 7 días, 24 h), pero faltan plazos aprobados por el responsable y solución al `on delete restrict` de `businesses.created_by`. |
| Publicación visible de avisos en la interfaz web | `PENDIENTE` | No existen aún rutas `/privacidad` ni enlaces visibles en `/registro`, `/app/negocio` o pie de página. |

### 4.2 Declaración de componentes y cumplimiento Hackatón México 2026

| Requisito | Estado | Evidencia / Hallazgo real |
| --- | --- | --- |
| Declaración formal de componentes previos y de terceros (Sección 9 y Entrega 10.1.5) | `COMPLETO` | Redactada en `docs/hackathon/DECLARACION_COMPONENTES_PREVIOS_Y_TERCEROS.md` y versión de portal en `DECLARACION_COMPONENTES_PORTAL.txt`. |
| Separación entre trabajo previo al 14 nov 2026 y Periodo de Construcción (14 nov al 12 dic 2026) | `COMPLETO` | Verificado en `VARK_AI_PROYECTO.md`, `CHANGELOG.md` y `.git/logs/HEAD`: solo conceptos previos (*VarkVoice* y *VarkCollect*); todo el código nació entre el 27 nov y el 4 dic 2026. |
| Integración CoDi / Pey creada íntegramente durante el Periodo de Construcción | `COMPLETO` | Migraciones `20261128184203_pey_webhook_events.sql` a `20261204030614_pey_verify_status_retry.sql` y código en `lib/integrations/pey/`, `lib/payments/`. |
| Inventario verificado de dependencias directas y transitivas con licencias | `COMPLETO` | Auditado en `package.json` y `package-lock.json` (484 paquetes transitivos; 0 GPL/AGPL; 27 weak copyleft LGPL-3.0-or-later / MPL-2.0 documentados). |
| Declaración de APIs externas, modelos de IA y audios pregrabados | `COMPLETO` | Documentados Pey, Supabase, OpenRouter, Fireworks AI, GLM 5.3 Flash (MIT), Cartesia, ElevenLabs y los 3 MP3 de `public/audio/vark-voice/phrases/`. |
| Declaración voluntaria de herramientas de IA usadas en desarrollo | `COMPLETO` | Documentado el uso asistido de Codex, Antigravity (Gemini), Kimi, Command Code y ChatGPT conforme a `CHANGELOG.md` y `.git/logs/HEAD`. |
| Confirmación de licencia propia del repositorio VARK AI | `PENDIENTE` | `package.json` tiene `"private": true` sin campo `license` y no existe archivo `LICENSE` en la raíz. |
| Confirmación de integrantes reales en el Portal y participación en Bounties | `NO_VERIFICADO` | Documentación indica 1 integrante (`Adrian102022` / Mexvark), pero debe confirmarse contra el registro oficial en el portal del Hackatón y si se postula a algún Bounty. |

---

## 5. Propuesta técnica de publicación en interfaz y captura de consentimiento (Parte 6)

> **Nota:** Esta sección es únicamente una recomendación de diseño técnico y UX. No se modificó ningún archivo de código ni de migraciones en esta tarea.

### 5.1 Puntos de publicación recomendados en la app (reutilizando rutas existentes)
1. **Rutas públicas nuevas sugeridas (estáticas, accesibles sin sesión y enlazables desde el portal del Hackatón):**
   - `/privacidad` -> renderiza el Aviso de Privacidad Integral (con fecha de versión y descarga/impresión limpia).
   - `/privacidad/simplificado` -> renderiza el Aviso de Privacidad Simplificado con enlace directo a `/privacidad`.
2. **Antes de crear cuenta (`/registro`):**
   - Mostrar un bloque compacto del Aviso de Privacidad Simplificado debajo del formulario de alta en `app/registro/RegisterForm.tsx`, con enlace externo/pestaña nueva a `/privacidad`.
   - Incluir una casilla **sin preseleccionar** (`checked={false}` por defecto) para confirmar lectura del Aviso de Privacidad y otorgar consentimiento expreso para el tratamiento de datos de cuenta y datos financieros/comerciales que se administren en la plataforma.
3. **Antes de iniciar sesión o en portada pública (`/` e `/iniciar-sesion`):**
   - Enlace discreto **Aviso de privacidad** en el pie de página de `app/page.tsx` y `components/auth/auth-frame.tsx`.
   - En el componente de prueba de voz de la portada (`components/voice-input.tsx`), mantener el aviso breve de que el dictado usa el servicio de voz del navegador únicamente al activar el micrófono.
4. **Antes de configurar el negocio o vincular cobros CoDi (`/configurar-negocio`, `/app/negocio`, `/app/cobros`):**
   - Recordatorio visible al propietario (`owner`) de su responsabilidad de informar a sus clientes finales cuando captura sus datos de contacto o emite cobros CoDi, con enlace al Aviso de Privacidad Integral y a los términos aplicables de Pey.
5. **Dentro del panel autenticado (`/app/preferencias`, `/app/acerca-de` y menú secundario):**
   - Añadir enlace **Aviso de privacidad** junto a **Acerca de VARK** o dentro de `/app/preferencias` (donde el usuario ya gestiona tema y voz), mostrando además el canal ARCO y la versión del aviso aceptada por su cuenta.
6. **Antes de activar el micrófono en VARK Voice (primer uso por sesión o cuenta):**
   - Mostrar microtexto informativo claro: *"Tu voz se envía a Cartesia para transcribirla a texto editable. No guardamos grabaciones ni creamos huella vocal."*

### 5.2 Diseño recomendado para registro auditable de consentimientos (futura migración)
Para acreditar el consentimiento expreso exigido por la LFPDPPP sin depender de suposiciones en cliente, se recomienda crear en una etapa posterior una tabla inmutable (solo `INSERT` y `SELECT` del propio usuario con RLS; sin `UPDATE` ni `DELETE` desde el cliente):

```sql
-- PROPUESTA DE DISEÑO (NO APLICADA EN ESTA TAREA)
create table public.privacy_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  business_id uuid references public.businesses(id) on delete restrict,
  notice_version text not null, -- p. ej. '1.0-2026-12-10'
  purpose_scope text not null check (purpose_scope in (
    'account_and_primary_service',
    'financial_and_codi_data',
    'voice_processing',
    'secondary_optional'
  )),
  consent_type text not null check (consent_type in ('express_opt_in', 'revocation')),
  accepted boolean not null,
  channel text not null check (channel in ('web_registro', 'web_onboarding', 'web_preferencias', 'web_cobros', 'web_voz')),
  evidence_text_hash text not null, -- SHA-256 del texto exacto mostrado al titular
  occurred_at timestamptz not null default now()
);
```

**Reglas operativas recomendadas para la captura:**
- Ninguna casilla debe aparecer premarcada (`defaultChecked={false}`).
- El servidor debe registrar `occurred_at` con `now()` en PostgreSQL (nunca confiar en el reloj del navegador) y validar `notice_version` vigente antes de completar el alta o la activación de cobros.
- Separar siempre el consentimiento de finalidades primarias/financieras de cualquier finalidad secundaria futura (si algún día existiera), permitiendo revocar la secundaria desde `/app/preferencias` sin bloquear la cuenta.
- En pruebas y demos del Hackatón México 2026, utilizar exclusivamente datos ficticios y nunca teléfonos, correos o adeudos reales de terceros sin su consentimiento expreso.
