> **Borrador para validación.** No constituye un aviso vigente ni una declaración aprobada.

# Declaración oficial de componentes previos y de terceros (VARK AI)

**Evento:** Hackatón México 2026 (`https://hackatonmexico.com/reglas`, Sección 9 y requisito de entrega 10.1.5)
**Fecha de auditoría técnica:** 2026-12-04
**Rama auditada:** `codex/integracion-final` (commit `e04ad82`)

---

## 1. Identificación del proyecto

- **Nombre del proyecto:** VARK AI
- **Lema:** *"Administra tu negocio hablando."*
- **Repositorio de código:** `https://github.com/Adrian102022/varkai`
- **URL pública del producto:** `[PENDIENTE DE DESPLIEGUE PRODUCTIVO: INGRESAR URL AL PUBLICAR]`
- **URL de demostración / video:** `[PENDIENTE DE GRABACIÓN Y PUBLICACIÓN]`

---

## 2. Identificación del equipo

- **Nombre del equipo (nombre comercial):** Mexvark (operado por persona física; no constituye una persona moral ni sociedad mercantil).
- **Titular / Integrante principal documentado en el repositorio:** Roberto Adrian Espinal Leaños (`Adrian102022`, cuenta GitHub `129440379+Adrian102022@users.noreply.github.com`), de acuerdo con `VARK_AI_documentacion_v3/00_DOCUMENTOS_MAESTROS/VARK_AI_PROYECTO.md` y `.git/logs/HEAD`.
- **Verificación pendiente en el portal:** `[CONFIRMAR SI EXISTEN INTEGRANTES ADICIONALES REGISTRADOS EN EL PORTAL DEL HACKATÓN]`

---

## 3. Periodo de Construcción oficial y ventana real de desarrollo

- **Periodo de Construcción del Hackatón México 2026:** del **14 de noviembre de 2026** al **12 de diciembre de 2026**.
- **Inicio real del desarrollo de VARK AI:**
  - **26 de noviembre de 2026:** definición del concepto unificado VARK AI, documentación maestra v3 y registro del proyecto (sin código escrito).
  - **27 de noviembre al 4 de diciembre de 2026:** construcción completa del código fuente, esquema PostgreSQL (27 migraciones SQL), integración con Pey CoDi, VARK Verify, VARK Intelligence, VARK Voice, VARK Confirm, VARK Acuerdos, VARK Reports, VARK Resilient, VARK Dark y pruebas automatizadas.

Toda la base de código verificable en el repositorio fue creada íntegramente **dentro** del Periodo de Construcción. El detalle cronológico con marcas de tiempo de migraciones, bitácora y commits se encuentra en [CRONOLOGIA_DE_DESARROLLO.md](CRONOLOGIA_DE_DESARROLLO.md).

---

## 4. Descripción técnica y funcional del proyecto

VARK AI es una aplicación web (Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4 y PostgreSQL/Supabase con Row Level Security) diseñada para que pequeños comercios mexicanos administren clientes, adeudos, abonos, acuerdos de pago y cobros digitales CoDi mediante voz o texto en español de México.

Principios de arquitectura verificados en el código:
- La inteligencia artificial interpreta lenguaje natural, pero el servidor conserva autoridad absoluta sobre permisos, saldos, validaciones y ejecuciones.
- Toda operación de escritura o emisión de cobro exige autorización humana explícita mediante **VARK Confirm** (huella SHA-256 y expiración de 5 minutos).
- Ningún pago digital se da por liquidado sin evidencia verificada de **Pey** (webhook firmado con `standardwebhooks` y/o consulta autenticada de transacción en **VARK Verify**).
- El POS completo (inventarios complejos, facturación CFDI, cajas múltiples) y el envío automatizado de WhatsApp/SMS quedan fuera del alcance del MVP.

---

## 5. Componentes propios previos al Periodo de Construcción (anteriores al 14 de noviembre de 2026)

- **Código fuente previo reutilizado:** **Ninguno (0 archivos de código).**
- **Antecedentes conceptuales declarados por transparencia:** Como consta en `VARK_AI_PROYECTO.md`, VARK AI integró dos ideas previas no desarrolladas del autor (*VarkVoice*, enfocada en comandos de voz, y *VarkCollect*, enfocada en control de cobranza) en un solo concepto el 26 de noviembre de 2026. No se importó código base, base de datos, diseño ni integración de pagos anteriores al 14 de noviembre de 2026.
- **Documentación v3 (`VARK_AI_documentacion_v3/`):** Paquete de investigación, benchmarking y maestros de producto elaborado para este proyecto el 26 de noviembre de 2026 (dentro del Periodo de Construcción).

---

## 6. Componentes desarrollados durante el Periodo de Construcción (14 nov al 12 dic 2026)

### 6.1 Implementados y verificados localmente (pruebas automatizadas, SQL y navegador)
1. **Núcleo multiempresa, autenticación y aislamiento RLS (`supabase/migrations/20261128002908` a `20261203205710`, `app/registro`, `app/iniciar-sesion`, `app/auth/confirm`, `app/configurar-negocio`, `app/app/negocio`, `app/invitaciones`):** registro, confirmación por correo, recuperación, creación atómica de negocios (`create_business`), roles `owner`/`admin`/`staff`, invitaciones con vigencia de 7 días y políticas RLS en todas las tablas.
2. **Directorio de clientes, cartera de adeudos, abonos y reversiones (`app/app/clientes`, `app/app/adeudos`, `lib/domain/customers`, `lib/domain/debts`):** alta, búsqueda, filtros, cálculo exacto de saldos en PostgreSQL, abonos manuales y reversiones auditables enlazadas por `reversal_of`.
3. **Integración CoDi con Pey, construida 100 % desde cero en el Periodo de Construcción (`lib/integrations/pey/`, `lib/payments/`, `app/api/webhooks/pey/route.ts`, `app/app/cobros`):**
   - **VARK Pay:** punto de cobro universal (efectivo, fiado y CoDi), emisión real de QR CoDi vía `POST https://api.pey.mx/codi/qr` (en modo cuenta explícita y `api_key_default`), sincronización multidispositivo en tiempo real (`app/api/pay/active`) y transición directa desde VARK Confirm hacia el QR CoDi.
   - **VARK Verify:** recepción de webhooks firmados con `standardwebhooks`, idempotencia por `transaction_id` y `delivery_id`, corroboración autenticada vía `GET /transaction/codi/qr/{id}` y conciliación de respaldo con reservas (`pey_poll_leases`). Validado con pruebas automatizadas y un pago real controlado de $0.01 MXN conciliado en Supabase Local el 3 de diciembre de 2026.
4. **VARK Intelligence y Action Engine (`lib/ai/`, `app/app/inteligencia`, `components/intelligence/`):** acceso global mediante botón flotante y mini chat persistente, integración permanente con `z-ai/glm-5.3-flash` vía OpenRouter (`fireworks/flex`, `zdr: true`, `data_collection: "deny"`) más intérprete determinista de respaldo, política de alcance, continuidad conversacional y herramientas de consulta/borrador.
5. **VARK Confirm (`components/confirm/`, `supabase/migrations/20261130050000_vark_confirm.sql`):** autorización humana obligatoria mediante deslizador/control táctil accesible, `digest` SHA-256, expiración de 5 minutos y validación final en servidor.
6. **VARK Voice (`lib/voice/`, `app/api/voice/tts/route.ts`, `components/voice/`, `public/voice/pcm-capture.js`, `public/audio/vark-voice/phrases/`):** reconocimiento de voz en tiempo real vía Cartesia (`ink-2` con token temporal de 60 s y adaptador `ink-whisper`), síntesis de voz vía ElevenLabs (`eleven_multilingual_v2`, voz Diana), biblioteca local de 3 frases MP3 pregrabadas para respuestas frecuentes, telemetría en `vark_ai_private.voice_usage` y alternativa permanente de texto editable.
7. **VARK Acuerdos (`app/app/acuerdos`, `lib/domain/agreements/`, `supabase/migrations/20261201025621_vark_acuerdos.sql`):** promesas y planes de pago en parcialidades, reprogramación auditable, avisos internos de cobranza y borradores editables con enlace manual `wa.me` hacia WhatsApp.
8. **VARK Reports (`app/app/reportes`, `app/app/reportes/csv/route.ts`):** resúmenes de cobranza, cartera y movimientos con exportación CSV e impresión PDF desde el navegador.
9. **VARK Resilient y PWA (`lib/resilience/`, `app/api/connection`, `app/api/recovery`, `app/manifest.ts`, `public/vark-sw.js`):** monitoreo de conexión, borradores en `sessionStorage` con vigencia de 24 horas, verificación de resultado de operaciones interrumpidas y caché pública del Service Worker sin datos privados.
10. **VARK Dark y Acerca de VARK (`lib/theme/`, `components/theme/`, `app/app/preferencias`, `app/app/acerca-de`, `lib/ecosystem/catalog.ts`):** modo claro, oscuro y automático con contraste WCAG AA y vista explicativa del ecosistema con estado real de cada módulo.

### 6.2 Implementados parcialmente o pendientes de validación final en producción
- **Despliegue público en nube:** la aplicación opera y fue verificada en entorno local (Next.js + Supabase Local Docker + túnel ngrok para pruebas controladas de webhook). El despliegue público definitivo en nube y el enlace de producción están pendientes.
- **Pruebas en dispositivo físico real:** el dictado con micrófono físico en teléfonos reales, la instalación nativa PWA y el cambio de tema del sistema operativo en móvil quedan pendientes de verificación física (se validaron en Chromium con simuladores y vistas de 390, 768 y 1,440 px).
- **Interfaz web de privacidad y registro de consentimiento:** los borradores legales ya están documentados en `docs/legal/`, pero aún no se publican las rutas `/privacidad` ni la tabla de consentimientos en la UI (requiere datos del responsable y revisión legal).
- **Modalidades CoDi Push y Enlace en Pey:** la interfaz de demostración soporta presentaciones `qr`, `push` y `link` en modo local/simulado, pero la emisión real conectada a Pey está implementada específicamente para **CoDi QR** (`POST /codi/qr`).

### 6.3 Fuera del alcance del MVP (no implementados)
- Envío automático de mensajes por WhatsApp Business API o SMS (solo existen borradores editables con enlace manual `https://wa.me/...`).
- POS completo, control de inventarios, lectores de código de barras y facturación electrónica CFDI.
- Transferencia de propiedad de negocio y baja automatizada de cuenta creadora.

---

## 7. Componentes de terceros integrados

VARK AI integra únicamente componentes de terceros legítimamente licenciados o accedidos por API documentada:
- **Frameworks y librerías de código abierto** instaladas vía `npm` (Next.js, React, Tailwind CSS, Supabase JS/SSR, `qrcode`, `standardwebhooks`, TypeScript, ESLint).
- **Servicios gestionados y APIs externas:** Pey (Koshi, S.A. de C.V.), Supabase, OpenRouter, Fireworks AI, Cartesia y ElevenLabs.
- **Modelo de lenguaje de pesos abiertos:** `z-ai/glm-5.3-flash` (Z.ai, licencia MIT) ejecutado vía API en Fireworks AI a través de OpenRouter.
- **Activos multimedia generados con servicio de terceros:** 3 archivos MP3 de frases fijas generados con ElevenLabs (`public/audio/vark-voice/phrases/`).

---

## 8. Dependencias, librerías y licencias

El inventario completo verificado sobre `package.json` y `package-lock.json` obra en [INVENTARIO_LICENCIAS_Y_PROVEEDORES.md](INVENTARIO_LICENCIAS_Y_PROVEEDORES.md). Resumen de auditoría al 4 de diciembre de 2026:

- **7 dependencias directas de producción:** todas bajo licencia **MIT** (`@supabase/ssr`, `@supabase/supabase-js`, `next`, `qrcode`, `react`, `react-dom`, `standardwebhooks`).
- **10 dependencias de desarrollo:** 9 **MIT** y 1 **Apache-2.0** (`typescript`).
- **484 paquetes transitivos en `package-lock.json`:**
  - **0 paquetes bajo GPL o AGPL.**
  - 457 paquetes bajo licencias permisivas (`MIT`, `Apache-2.0`, `ISC`, `0BSD`, `BSD-2-Clause`, `BSD-3-Clause`, `BlueOak-1.0.0`, `Python-2.0`, `CC-BY-4.0`, `CC0-1.0`, `Unlicense`).
  - **27 paquetes bajo licencias copyleft débil** sin modificación de código fuente: `LGPL-3.0-or-later` (binarios opcionales `@img/sharp-*` usados por Next.js para optimización de imágenes) y `MPL-2.0` (`lightningcss` en compilación CSS de Tailwind v4 y `axe-core` en herramientas de desarrollo).
- **Tipografías e iconos:** se usa la pila tipográfica nativa del sistema operativo (sin fuentes descargadas de terceros) e iconos SVG propios escritos dentro del proyecto (`components/ui/workspace-glyph.tsx`, `components/ecosystem/module-icons.tsx`) más dos iconos PNG propios (`public/vark-192.png`, `public/vark-512.png`).

---

## 9. APIs, proveedores externos, modelos y activos

| Servicio / Recurso | Proveedor | Uso en VARK AI | Licencia / Términos |
| --- | --- | --- | --- |
| Pey API (`https://api.pey.mx`) | Koshi, S.A. de C.V. | Emisión de QR CoDi, consulta de transacciones y recepción de webhooks. | Términos del API de Pey (`pey.mx/legal/terminos-api`). |
| Supabase (PostgreSQL, Auth, Realtime) | Supabase Pte. Ltd. | Base de datos, autenticación, RLS y sincronización de cobros. | Stack open source (Apache-2.0 / PostgreSQL) y términos de servicio de Supabase en nube. |
| OpenRouter (`https://openrouter.ai/api/v1`) | OpenRouter, Inc. | Enrutador de inferencia con `zdr: true` y `data_collection: "deny"`. | Términos de servicio de OpenRouter (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| Fireworks AI (`fireworks/flex`) | Fireworks AI, Inc. | Infraestructura de inferencia para `z-ai/glm-5.3-flash`. | Términos de servicio de Fireworks AI (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| Modelo `z-ai/glm-5.3-flash` | Z.ai (Zhipu AI) | Interpretación estructurada de lenguaje natural. | Licencia **MIT** (pesos abiertos de la familia GLM-5). |
| Cartesia (`ink-2`, `ink-whisper`) | Cartesia, Inc. | Reconocimiento de voz (STT) vía token temporal de 60 s. | Términos de servicio de Cartesia (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| ElevenLabs (`eleven_multilingual_v2`, voz Diana) | ElevenLabs, Inc. | Síntesis de voz (TTS) en servidor y generación única de 3 MP3 estáticos. | Términos de servicio de ElevenLabs (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` derechos comerciales del plan y opt-out de entrenamiento). |
| Web Speech API | Navegador del usuario | Alternativa local de dictado en la portada pública (`/`). | API estándar del navegador, sujeta al fabricante. |

---

## 10. Declaración voluntaria sobre herramientas de inteligencia artificial en el desarrollo

Para máxima transparencia ante el jurado, se distingue expresamente entre:

1. **IA en tiempo de ejecución (parte del producto):** `z-ai/glm-5.3-flash` (interpretación conversacional), Cartesia `ink-2`/`ink-whisper` (STT) y ElevenLabs `eleven_multilingual_v2` (TTS).
2. **Herramientas de IA utilizadas como asistencia durante el desarrollo del código y documentación:** De acuerdo con el historial trazable en `docs/CHANGELOG.md`, `docs/CONTEXTO_Y_CONTINUIDAD.md` y `.git/logs/HEAD`, el equipo Mexvark utilizó asistentes de programación basados en IA (**OpenAI Codex**, **Antigravity / Gemini**, **Kimi**, **Command Code** y **ChatGPT**) para generación asistida de código, pruebas, documentación y auditorías técnicas.

Toda arquitectura, decisión de producto, configuración de credenciales, pruebas con el entorno de Pey, integración de ramas y validación final fue dirigida, revisada y controlada por el integrante humano del equipo Mexvark.

---

## 11. Contribuciones y trazabilidad en Git

La auditoría de `.git/logs/HEAD` y `.git/config` al 4 de diciembre de 2026 muestra:

- **Cuenta titular del repositorio:** `Adrian102022` (`https://github.com/Adrian102022/varkai.git`).
- **Commits registrados en la rama `codex/integracion-final`:**
  - `90e4d38` (2026-12-01 22:11 -06:00, `Adrian102022`): publicación inicial consolidada del proyecto construido entre el 27 nov y el 1 dic 2026.
  - `8841d3f`, `c69b0d8`, `0f04654`, `717c4b8`, `6506240`, `a9cd214`, `9f59192`, `c25f33f`, `29d627e`, `e1354cb` (2026-12-03, autor local `Codex <codex@local>` en ramas `codex/pr-1-local` a `codex/pr-9-local`): incorporación local de mejoras, pruebas CI, seguridad de Auth, operación de negocio, evaluación IA, portada, reportes, rendimiento y voz.
  - `3fb4ae5` (2026-12-03 21:24 -06:00, `Adrian102022`): consolidación de VARK AI y verificación de pagos CoDi.
  - `16253ea` (2026-12-04 14:15 -06:00, `Adrian102022`): publicación de experiencia unificada VARK AI y CoDi (PR #10).
  - `e04ad82` (2026-12-04 22:10 -06:00, `Adrian102022`): consolidación del panel, VARK Resilient y voz de VARK.
- **Otros colaboradores humanos y Pull Requests:** en el historial Git local de `codex/integracion-final` no existen otros autores humanos registrados ni contratos de cesión con terceros. Sin embargo, la confirmación general del responsable sobre derechos de la convocatoria no debe interpretarse como prueba automática de titularidad sobre contribuciones de terceros: el **PR #11** (abierto en GitHub como propuesta separada) y cualquier posible contribución externa quedan marcados como **`PENDIENTE DE VERIFICACIÓN DE TITULARIDAD Y AUTORIZACIÓN`** (confirmar si el autor es integrante oficial en el Portal o colaborador externo con licencia suficiente antes de integrarlo).

---

## 12. Propiedad intelectual y titularidad

- Conforme a las reglas oficiales del Hackatón México 2026, el equipo Mexvark conserva la titularidad y propiedad intelectual del código fuente, diseños, esquemas SQL y documentación original creados para VARK AI, otorgando a los organizadores únicamente la licencia no exclusiva de exhibición y difusión prevista en el reglamento.
- **Estado de licencia del repositorio:** actualmente `package.json` declara `"private": true` sin campo `license` y no existe un archivo `LICENSE` en la raíz del proyecto. La elección de licencia definitiva (propietaria o abierta compatible) queda pendiente de decisión del titular (`[DEFINIR LICENCIA DEL REPOSITORIO]`).

---

## 13. Cumplimiento de reglas del Hackatón y estado de Bounties

- **Integración CoDi/Pey genuina y nueva:** la integración con `https://api.pey.mx` y el receptor de webhooks firmados fueron desarrollados desde cero durante el Periodo de Construcción.
- **Cumplimiento de restricciones de API Pey:** VARK AI no revende acceso a la API de Pey, no opera como pasarela subcontratada para terceros desarrolladores ni suplanta identidad bancaria.
- **Independencia institucional (Regla 16.3):** VARK AI no se presenta como banco, entidad financiera ni producto avalado o certificado por Koshi, S.A. de C.V. (pey®) ni por el Banco de México.
- **Estado de participación en Bounties:** `[CONFIRMAR SI VARK AI PARTICIPA EN ALGÚN BOUNTY; EN CASO AFIRMATIVO, REVISAR LAS REGLAS PARTICULARES DE PROPIEDAD INTELECTUAL Y CESIÓN DEL PATROCINADOR CORRESPONDIENTE]`.

---

## 14. Fecha y suscripción

**Declaración preparada el:** 2026-12-05
**Fecha de entrega oficial:** `[FECHA DE ENTREGA]`
**Responsable / Representante del equipo Mexvark:** Roberto Adrian Espinal Leaños (persona física)
