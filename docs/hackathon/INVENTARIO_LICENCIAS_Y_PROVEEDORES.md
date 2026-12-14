# Inventario de licencias, dependencias, proveedores y activos (VARK AI)

**Fecha de auditoría:** 2026-12-04
**Fuentes inspeccionadas:** `package.json`, `package-lock.json`, `public/`, `app/layout.tsx`, `lib/integrations/pey/`, `lib/ai/`, `lib/voice/`, `components/`.

---

## 1. Licencia propia del proyecto VARK AI

- **Nombre de paquete:** `vark-ai` (`0.1.0`, `engines.node: ">=22.0.0"`).
- **Campo `private` en `package.json`:** `true`.
- **Campo `license` en `package.json`:** no definido (`undefined`).
- **Archivo `LICENSE` en raíz:** no existe.
- **Acción pendiente:** El titular debe definir la licencia del código fuente de VARK AI (propietaria o abierta, p. ej. MIT o Apache-2.0) y añadir el archivo `LICENSE` y el campo `license` en `package.json` si decide publicarlo bajo licencia open source.

---

## 2. Dependencias directas de producción (`dependencies`)

| Paquete | Rango `package.json` | Versión instalada (`package-lock.json`) | Licencia verificada | Uso en VARK AI |
| --- | --- | --- | --- | --- |
| `@supabase/ssr` | `0.12.7` | `0.12.7` | **MIT** | Clientes SSR y refresco de cookies de sesión en `proxy.ts` y App Router. |
| `@supabase/supabase-js` | `2.119.2` | `2.119.2` | **MIT** | Cliente PostgreSQL, Supabase Auth y Supabase Realtime para sincronización de cobros. |
| `next` | `16.4.6` | `16.4.6` | **MIT** | Framework principal (App Router, Server Actions, Route Handlers, PWA manifest). |
| `qrcode` | `1.5.4` | `1.5.4` | **MIT** | Generación local de imágenes QR de respaldo/presentación en VARK Pay. |
| `react` | `^19.2.0` | `19.3.1` | **MIT** | Biblioteca de interfaz de usuario. |
| `react-dom` | `^19.2.0` | `19.3.1` | **MIT** | Renderizado web de React. |
| `standardwebhooks` | `1.3.0` | `1.3.0` | **MIT** | Verificación criptográfica de firmas de webhooks de Pey (`POST /api/webhooks/pey`). |

---

## 3. Dependencias de desarrollo (`devDependencies`)

| Paquete | Rango `package.json` | Versión instalada | Licencia verificada | Uso |
| --- | --- | --- | --- | --- |
| `@tailwindcss/postcss` | `^4.3.0` | `4.3.5` | **MIT** | Integración PostCSS de Tailwind CSS v4. |
| `@types/dom-speech-recognition` | `^0.0.7` | `0.0.7` | **MIT** | Tipos TypeScript para Web Speech API. |
| `@types/node` | `^24.0.0` | `24.19.4` | **MIT** | Tipos de Node.js. |
| `@types/qrcode` | `1.5.6` | `1.5.6` | **MIT** | Tipos de `qrcode`. |
| `@types/react` | `^19.0.0` | `19.3.3` | **MIT** | Tipos de React. |
| `@types/react-dom` | `^19.0.0` | `19.3.0` | **MIT** | Tipos de React DOM. |
| `eslint` | `^9.0.0` | `9.39.5` | **MIT** | Análisis estático de código. |
| `eslint-config-next` | `16.4.6` | `16.4.6` | **MIT** | Reglas ESLint para Next.js y accesibilidad (`jsx-a11y`). |
| `tailwindcss` | `^4.3.0` | `4.3.5` | **MIT** | Sistema de utilidades CSS. |
| `typescript` | `^5.9.0` | `5.9.3` | **Apache-2.0** | Compilador y verificación de tipos. |

---

## 4. Resumen de licencias transitivas (`package-lock.json`: 484 paquetes)

| Licencia | Cantidad de paquetes | Clasificación | Obligaciones principales |
| --- | ---: | --- | --- |
| `MIT` | 377 | Permisiva | Conservar aviso de copyright y texto de licencia en distribuciones. |
| `Apache-2.0` | 34 | Permisiva | Conservar avisos de licencia y `NOTICE` cuando existan. |
| `ISC` | 23 | Permisiva | Conservar aviso de copyright y licencia. |
| `MPL-2.0` | 13 | Copyleft débil (nivel archivo) | Si se modifican archivos propios del paquete, liberar solo esos archivos bajo MPL-2.0. VARK AI **no modifica** ningún archivo de estos paquetes. |
| `LGPL-3.0-or-later` | 10 | Copyleft débil (biblioteca) | Uso sin modificación mediante enlace dinámico/binario opcional no obliga a licenciar VARK AI bajo LGPL; conservar avisos de licencia. |
| `0BSD` | 7 | Permisiva (sin atribución obligatoria) | Sin restricciones de atribución. |
| `BSD-2-Clause` | 7 | Permisiva | Conservar aviso de copyright y licencia. |
| `Apache-2.0 AND LGPL-3.0-or-later` | 3 | Compuesta (permisiva + copyleft débil) | Conservar avisos de ambas licencias; sin modificación de fuentes. |
| `BlueOak-1.0.0` | 3 | Permisiva | Conservar aviso de licencia. |
| `BSD-3-Clause` | 2 | Permisiva | Conservar aviso y no usar nombre del autor para aval. |
| `Apache-2.0 AND LGPL-3.0-or-later AND MIT` | 1 | Compuesta | Conservar avisos de licencia; sin modificación de fuentes. |
| `Python-2.0` | 1 | Permisiva | Conservar aviso de licencia. |
| `CC-BY-4.0` | 1 | Atribución (datos/documentación) | Mantener atribución del paquete correspondiente en distribución. |
| `Unlicense` | 1 | Dominio público | Sin restricciones. |
| `CC0-1.0` | 1 | Dominio público | Sin restricciones. |
| **GPL / AGPL / SSPL / Propietaria** | **0** | Ninguna | **Ningún paquete detectado.** |

### Detalle de los 27 paquetes transitivos con copyleft débil
- **Familia `@img/sharp-*` (14 paquetes, `LGPL-3.0-or-later` y compuestas con `Apache-2.0` / `MIT`):** `@img/sharp-libvips-*` (`1.3.4`), `@img/sharp-win32-*` y `@img/sharp-wasm32` (`0.35.5`). Son dependencias opcionales de plataforma arrastradas por Next.js (`sharp`) para optimización de imágenes. No se modifican ni se enlazan estáticamente al código propio de VARK AI.
- **Familia `lightningcss` (12 paquetes, `MPL-2.0`, `1.33.0`):** `lightningcss` y sus binarios nativos por sistema operativo, usados en tiempo de compilación por Tailwind CSS v4 (`@tailwindcss/postcss`). No se redistribuyen en el bundle cliente ni se modifican.
- **`axe-core` (1 paquete, `MPL-2.0`, `4.14.1`):** dependencia de desarrollo usada para auditoría de accesibilidad (`eslint-config-next` / pruebas). No forma parte del código de producción ejecutado por el usuario final.

---

## 5. APIs externas, modelos de IA e infraestructura

| Proveedor / Herramienta | Tipo | Uso verificado en VARK AI | Licencia / Estatus contractual |
| --- | --- | --- | --- |
| **Pey (Koshi, S.A. de C.V.)** | API de pagos CoDi (`https://api.pey.mx`) | Generación de QR CoDi, consulta de transacciones y recepción de webhooks. | Servicio propietario bajo `https://pey.mx/legal/terminos-api`. |
| **Supabase** | Plataforma BaaS / PostgreSQL 17.12, Auth, PostgREST, Realtime | Base de datos y autenticación. En desarrollo corre vía Docker + Supabase CLI (`3.4.0`). | Motor open source (Apache-2.0 / PostgreSQL License); nube sujeta a términos y DPA de Supabase (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| **OpenRouter** | API enrutadora (`https://openrouter.ai/api/v1`) | Enrutamiento hacia Fireworks Flex con `zdr: true` y `data_collection: "deny"`. | Servicio propietario (`https://openrouter.ai/privacy`, `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| **Fireworks AI** | Proveedor de inferencia (`fireworks/flex`) | Ejecución del modelo `z-ai/glm-5.3-flash`. | Servicio propietario (`https://fireworks.ai/privacy-policy`, `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| **Z.ai (`z-ai/glm-5.3-flash`)** | Modelo de lenguaje (pesos abiertos) | Clasificación de intenciones, extracción de campos y redacción grounded. | Licencia **MIT** (pesos abiertos de la familia GLM-5; verificado en documentación de Z.ai al 2026-12-04). |
| **Cartesia** | API de reconocimiento de voz (`https://api.cartesia.ai`, `wss://api.cartesia.ai/stt/turns/websocket`) | Transcripción en vivo (`ink-2`) y por archivo (`ink-whisper`). | Servicio propietario (`https://www.cartesia.ai/privacy`, `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`). |
| **ElevenLabs** | API de síntesis de voz (`https://api.elevenlabs.io`) | Generación TTS (`eleven_multilingual_v2`, voz Diana `LgkUduUnNELIv0NBU2rV`). | Servicio propietario (`https://elevenlabs.io/privacy-policy`, `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` plan comercial y opt-out de entrenamiento). |
| **Docker Desktop / ngrok** | Herramientas de desarrollo local | Ejecución local de `vark-ai-local` y túnel temporal HTTPS para pruebas de webhook Pey. | Herramientas de desarrollo local; no forman parte de la arquitectura productiva final. |

---

## 6. Activos visuales, tipográficos y de audio

| Activo / Ruta | Origen | Licencia / Derechos | Notas de cumplimiento |
| --- | --- | --- | --- |
| Tipografía de la aplicación (`app/globals.css`, `app/layout.tsx`) | Pila de fuentes nativas del sistema operativo | Sin descargas ni licencias de fuentes externas | No se usa Google Fonts ni CDN tipográfico. |
| Iconos vectoriales (`components/ui/workspace-glyph.tsx`, `components/ecosystem/module-icons.tsx`) | SVG propios creados en el Periodo de Construcción | Obra propia del equipo Mexvark | No se instaló ninguna librería externa de iconos. |
| Iconos PWA (`public/vark-192.png`, `public/vark-512.png`) | Generados para VARK AI en el Periodo de Construcción | Obra propia del equipo Mexvark | Declarados en `app/manifest.ts` y cacheados en `public/vark-sw.js`. |
| Pantalla offline y captura PCM (`public/vark-offline.html`, `public/vark-offline.js`, `public/vark-sw.js`, `public/voice/pcm-capture.js`) | Código propio creado en el Periodo de Construcción | Obra propia del equipo Mexvark | Sin dependencias de terceros. |
| Audios pregrabados (`public/audio/vark-voice/phrases/codi_qr_generated.mp3`, `payment_confirmed.mp3`, `scope_outside_vark.mp3`) | Generados el 4 y 5 de diciembre de 2026 vía `scripts/voice/generate-phrase-library.mjs` usando la API de **ElevenLabs** (`eleven_multilingual_v2`, voz Diana) | Sujeto a los Términos de Servicio de ElevenLabs | **`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`:** confirmar que la cuenta de ElevenLabs con la que se generaron cuenta con plan de pago que otorgue derechos de uso comercial; en plan gratuito de ElevenLabs suele exigirse atribución y se restringe el uso comercial. |
