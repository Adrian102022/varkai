# VARK AI y continuidad del proyecto

**Último relevo (14 de diciembre de 2026).** Claude integró VARK Voice 2.0 con la conversación continua del Prompt 047 y activó GLM como intérprete generalista (`VARK_AI_MODE=glm`). [Prompt 048](#2026-12-14--claude--prompt-048--vark-intelligence-generalista-y-vark-voice-20) · [GLM](VARK_GLM_INTEGRATION.md) · [Voice 2.0](VARK_VOICE_2.md)

**Relevo del 9 de diciembre de 2026.** Codex corrigió la confirmación y el reenvío de Auth en producción. El flujo se validó en Chrome y Mailpit. Las plantillas de Supabase esperan autorización. [Incidente y SMTP](AUTH_AMPLIFY.md)

**Último relevo del 9 de diciembre de 2026.** Las 29 migraciones de Supabase se aplicaron tras verificar el respaldo. El catálogo remoto coincide con el local. [Auditoría de Supabase](SUPABASE_REMOTE_READINESS.md)

**Último relevo (9 de diciembre de 2026).** Codex auditó las variables de Amplify Gen 3 y preparó la plantilla de producción en el checkout de `release/aws-amplify`. [Matriz de configuración](AWS_AMPLIFY_DEPLOYMENT.md#variables-de-entorno)

**Relevo del 6 de diciembre de 2026.** Codex amplió el asistente flotante de `codex/integracion-final` y añadió el acceso directo al micrófono con revisión del dictado. [Asistente flotante](#2026-12-06--codex--asistente-flotante-y-micrófono-directo).

En el relevo anterior, Codex incorporó Web Speech y Vosk a VARK Voice, con Cartesia como opción configurada. [Prompt 025](#2026-12-06--codex--prompt-025--reconocimiento-de-voz).

**Relevo del 5 de diciembre.** Codex reorganizó la captura de Cobros en `codex/integracion-final`. La interfaz reutiliza las acciones y validaciones de efectivo, fiado y CoDi. [Captura en Cobros](#2026-12-05--codex--captura-en-cobros).

En el relevo anterior, Codex incorporó las cinco paletas autenticadas y la preferencia por cuenta. La migración se aplicó únicamente en Supabase Local. [Apariencia por cuenta](#2026-12-05--codex--apariencia-por-cuenta).

**Relevo del 5 de diciembre, 14:45 CDMX.** Claude completó el Sprint 1 de VARK Customers 2.0: la ficha del cliente es un expediente 360° con indicadores desde PostgreSQL, línea de tiempo sin duplicados, notas privadas con RLS y un directorio con búsqueda sin acentos, filtros y orden. Migración aditiva aplicada solo en Supabase Local, sin commits. Detalle en [VARK Customers 2.0](#2026-12-05--claude--sprint-1--vark-customers-20-expediente-comercial-360) y [VARK_CUSTOMERS.md](VARK_CUSTOMERS.md). Antes, Claude completó VARK Intelligence 2.3: el cobro «0.01 con CoDi con concepto reparación» se extrae completo desde el primer mensaje, un cobro de varios turnos ya no pierde al cliente y el corpus de 409 instrucciones pasó de 62.96 % de cobertura con el motor 2.2 a 100 %, con 0 preguntas redundantes (antes 89). Detalle en [Intelligence 2.3](#2026-12-05--claude--vark-intelligence-23). Antes, Claude completó VARK Intelligence 2.2 sin commits, push ni despliegue. «registra a juan con un adeudo de 200 pesos» ya prepara un adeudo: las plantillas de oración completa no reconocían la frase y el respaldo respondía con una pregunta genérica de consulta. Una capa de marco semántico (`lib/ai/semantics.ts`) separa consulta y escritura, extrae cliente, importe, concepto y vencimiento, y pide aclaraciones según lo entendido. El alta coordinada cliente → adeudo usa dos confirmaciones. Corpus nuevo de 220 casos: 100 % de cobertura válida y 0 errores críticos; conjunto ciego 22/30 en su primera corrida y 29/30 después de corregir. Sin regresiones en los corpus históricos. Detalle en [Intelligence 2.2](#2026-12-05--claude--vark-intelligence-22). Estado anterior: la auditoría confirmó que el PR #10 es la rama de integración. Sobre esa base, Antigravity completó el Sprint 1 (VARK Intelligence 2.1 + rendimiento de Intelligence y VARK Voice): amplió la comprensión de español mexicano con clasificación de 7 estados y coincidencia aproximada de clientes con confirmación humana, mantuvo GLM 5.3 Flash y Action Engine en shadow con ejecución determinista prioritaria, redujo consultas redundantes por turno y en `/app/inteligencia`, optimizó el ciclo de vida del micrófono con precarga segura de `pcm-capture.js` y reutilización de `AudioContext`, y validó un corpus independiente de 240 casos (240/240, 0 errores críticos financieros, 0 falsos rechazos), 162 pruebas automatizadas con JWT locales, 5 suites SQL y verificación en navegador local. El PR #11 continúa abierto como propuesta separada. Consulta [Sprint 1: Intelligence 2.1 y rendimiento de voz](#2026-12-05--antigravity--sprint-1--intelligence-21--voice-performance).

## 1. Identidad y objetivo

VARK AI es el proyecto del equipo Mexvark para el Hackatón México 2026. Su objetivo es facilitar la cobranza cotidiana de pequeños comercios mexicanos. El lema es **Administra tu negocio hablando.**

### Fuentes del proyecto

- [Documento maestro del proyecto](../VARK_AI_documentacion_v3/00_DOCUMENTOS_MAESTROS/VARK_AI_PROYECTO.md) para el alcance y el calendario.
- [Maestro de mercado, producto y UX/UI v3](../VARK_AI_documentacion_v3/00_DOCUMENTOS_MAESTROS/VARK_AI_DOCUMENTO_MAESTRO_MERCADO_PRODUCTO_UX_v3.md) para la dirección de producto y diseño.
- [Brief de benchmarking](../VARK_AI_documentacion_v3/02_CONTEXTO/contexto_benchmark_pos.md) para el método de investigación y la trazabilidad de evidencia.

## 2. Resumen funcional

El MVP busca que un comerciante registre un adeudo, consulte el saldo, solicite un cobro CoDi y vea la confirmación verificada mediante Pey. El flujo admite voz y texto. La base del Día 1 permite comprobar el dictado y corregir el texto en la pantalla. El POS completo queda fuera del MVP.

## 3. Tecnologías y arquitectura

- Next.js App Router, React, TypeScript, Tailwind CSS con PostCSS y ESLint. npm gestiona dependencias y el archivo de bloqueo.
- El inicio es estático. `components/voice-input.tsx` contiene el estado local y se comunica con la Web Speech API desde el navegador. La transcripción final se agrega al texto existente y sigue editable.
- Los clientes de Supabase para navegador y servidor viven en `lib/db/supabase/`. El `proxy.ts` de Next.js sincroniza las cookies de las sesiones existentes. El inicio sigue abierto al público.
- El núcleo PostgreSQL de `profiles`, `businesses` y `business_members` está preparado en dos migraciones locales. `create_business(p_name)` crea un negocio y su primer `owner`. Una clave foránea diferida protege al propietario de referencia. Los flujos de Supabase Auth están diseñados con `getUser()` en el servidor. Más adelante, la IA interpretará la solicitud y el backend validará permisos, importes y confirmaciones. Los saldos provendrán de PostgreSQL. El backend confirmará pagos con evidencia verificada de Pey.

## 4. Estructura actual

```text
app/                      Inicio, layout y estilos
components/               Prueba de voz y texto
lib/ai/                   Adaptador de IA previsto
lib/payments/             Integración de cobros prevista
lib/db/supabase/          Clientes para App Router y configuración pública
lib/domain/               Reglas de negocio previstas
supabase/migrations/      Esquema, RLS, alta y protección del owner
supabase/config.jsonc     Configuración del stack local vark-ai-local
tests/sql/                Pruebas de aislamiento, permisos y propiedad
tests/supabase/           Prueba HTTP con Auth y PostgREST locales
docs/                     Continuidad, historial, diseño multiempresa y UX/UI
proxy.ts                  Renovación de cookies de sesión
VARK_AI_documentacion_v3/  Maestros y paquete de investigación original
```

## 5. Registro de los primeros hitos

Base técnica del Día 1 disponible en `D:\Hackathon`. Git local está inicializado en `main`, que aún no tiene commits ni remotos configurados. El paquete original de documentación y su ZIP se conservan en la raíz. El README explica cómo ejecutar la aplicación en local.

La conexión de la aplicación a `vark-ai-dev` está verificada. Supabase aceptó la Publishable Key con HTTP `200` y devolvió la referencia `[referencia de proyecto reservada]`. `.env.local` contiene la URL y la clave pública fuera de Git. Los clientes y el proxy están configurados.

El Prompt 003 dejó lista una propuesta de migración y la probó en PostgreSQL en memoria. Los flujos de autenticación están diseñados y pendientes de implementación. La rama `main` de Supabase está marcada como `PRODUCTION` y requiere autorización antes de cualquier escritura. [Diseño multiempresa](DISENO_DATOS_MULTIEMPRESA.md)

El Prompt 004 auditó el SQL original. El Prompt 005 añadió el alta atómica y la protección del `owner` en una migración incremental. En el Prompt 006 se validaron ambas migraciones en Supabase local y se probó el aislamiento por PostgREST con JWT emitidos por Auth. Se conservó el volumen local tras detener el stack. La aplicación en `main` queda pendiente de comprobación remota en solo lectura y autorización. [Diseño multiempresa](DISENO_DATOS_MULTIEMPRESA.md) · [Auditoría inicial](#anexo-de-auditoría-multiempresa)

En el Prompt 008 se arrancó `vark-ai-local` con el volumen original y Docker Desktop en **Localhost by default**. Las publicaciones efectivas quedaron en `127.0.0.1` y `::1`. Se detuvo el stack con el volumen conservado porque este hito exige exclusivamente `127.0.0.1`. [Validación del reinicio](#prompt-008--reinicio-y-verificación-de-puertos)

En el Prompt 009 el usuario aceptó `127.0.0.1` y `::1` como direcciones válidas. El stack se reinició con el volumen original, los cinco puertos publicados quedaron solo en loopback y pasaron las comprobaciones de PostgreSQL, Auth, PostgREST y Studio, el historial de migraciones, el catálogo y la prueba de aislamiento con JWT reales. El stack quedó en ejecución. [Validación final](#prompt-009--inicio-seguro-y-validación-final)

El Prompt 010 añadió las rutas de autenticación de Next.js. El Prompt 011 corrigió el callback y verificó el flujo de correo con Supabase Local y Mailpit. El panel privado reconoce la sesión al llegar desde el enlace de confirmación. [Verificación del Prompt 011](#prompt-011--confirmación-y-recuperación-por-correo)

El Prompt 012 añadió el onboarding y el panel por negocio. `/app` abre el negocio accesible, ofrece un selector cuando hay más de uno o dirige a `/configurar-negocio` para dar de alta el primero. La migración de alta inicial quedó registrada en Supabase Local. [Diseño del espacio de negocio](DISENO_DATOS_MULTIEMPRESA.md#incorporación-y-negocio-activo)

El prompt adjunto de clientes añadió el directorio de cada negocio en `/app/clientes`. La cuarta migración quedó aplicada únicamente en Supabase Local. [Diseño del directorio](DISENO_DATOS_MULTIEMPRESA.md#directorio-de-clientes)

El prompt adjunto de adeudos habilitó `/app/adeudos`, el historial del cliente y los indicadores del panel. La quinta migración quedó aplicada en Supabase Local. [Diseño financiero](DISENO_DATOS_MULTIEMPRESA.md#adeudos-abonos-y-saldos)

El Prompt 013 añadió `POST /api/webhooks/pey`. El receptor verifica entregas CoDi y conserva los eventos recibidos con estado `pending` para su conciliación posterior. La sexta migración quedó aplicada en Supabase Local. [Contrato de webhooks de Pey](https://docs.pey.mx/docs/webhooks/introduction/)

El rediseño visual añadió navegación por negocio para Resumen, Clientes y Adeudos. El panel destaca el saldo pendiente y los adeudos próximos o vencidos. El acceso, el alta de negocio y el dictado usan la misma marca y los mismos controles. [Sistema visual](DESIGN_SYSTEM.md)

El Prompt 019 añadió el emisor real de QR CoDi de Pey, apagado por defecto. El Prompt 019.1 aplicó `20261129190000_pey_codi_qr.sql` y `20261129191700_vark_pay_presentations.sql` en Supabase Local, preservando el volumen. VARK Pay ofrece QR, celular y enlace de prueba en **Cobros → CoDi**. La primera operación real sigue pendiente de verificar la cuenta receptora y obtener autorización expresa. [VARK Pay](VARK_PAY.md) · [Integración con Pey](PEY_INTEGRATION.md)

El Prompt 023 verificó la autenticación en producción con `GET /transaction/api-key` y `HTTP 200`. Falta verificar por API el estado CoDi de la cuenta receptora y validar la primera entrega real al webhook. [Primera conexión de solo lectura](PEY_INTEGRATION.md#primera-conexión-de-solo-lectura)

El Prompt 024 confirmó la migración QR aplicada y auditó los controles de Pay y Verify. La consulta de cuenta sigue pendiente del ULID de `pruebas`. Supabase Local carece de una vinculación de piloto y los cobros están apagados por defecto. [Validación de cuenta y piloto](PEY_INTEGRATION.md#validación-de-la-cuenta-y-estado-del-piloto)

El Prompt 025 confirmó que el webhook público de pruebas llegaba al receptor por HTTPS y rechazaba firmas inválidas. El túnel de esa prueba tenía activa la inspección local de encabezados y cuerpos.

El Prompt 026 confirmó que el túnel ahora activo tiene la inspección local desactivada y que Next.js tiene un secreto de webhook cargado. El usuario informó que el webhook ya está registrado. Queda pendiente comprobar la URL registrada contra el nuevo dominio del túnel y verificar una entrega auténtica. [Estado del webhook](PEY_INTEGRATION.md#estado-del-receptor-tras-el-registro)

El Prompt 027 comprobó que el POST público sigue llegando al verificador sin sesión y que la credencial administrativa configurada tiene acceso a la tabla de eventos en Supabase Local. Las 14 pruebas del receptor volvieron a pasar. El historial local carece de eventos persistidos fuera de la suite de pruebas. La entrega auténtica sigue pendiente de verificación.

El Prompt 020 añadió VARK Intelligence en `/app/inteligencia`. Usa un intérprete determinista para emitir intenciones y lee información de los servicios del negocio. Las escrituras pasan por tarjetas de autorización. Los cobros pasan al punto de cobro existente y las confirmaciones digitales provienen de VARK Verify. [VARK Intelligence](VARK_INTELLIGENCE.md)

El Prompt 020.2 comparó cinco arquitecturas de interpretación locales con Qwen3.5-0.8B y Laya Multilingual. La evaluación recomienda conservar el intérprete determinista A. Las dos arquitecturas con Qwen como único decisor obtuvieron cero casos completamente correctos y la variante con validación E evitó errores críticos a costa de abstenerse de las 77 propuestas de escritura esperadas. [Resultados del benchmark](VARK_MODEL_BENCHMARK.md)

## 6. Funcionalidades terminadas

- Pantalla inicial en español de México con diseño adaptable y acceso directo al dictado.
- Campo editable que admite escritura y transcripción de voz. El micrófono se abre al pulsar el botón. Se puede cancelar la apertura o detener el dictado.
- Mensajes para dictado en curso, finalización, silencio, permisos bloqueados, fallo del servicio y navegador incompatible.
- Protocolo de relevo para futuras IA, documentación de diseño provisional y comandos de instalación, desarrollo y validación.
- Clientes de Supabase para navegador y servidor, proxy para refrescar cookies y verificación de la conexión al proyecto de desarrollo.
- Propuesta local de tres tablas relacionadas con `auth.users`, seis políticas RLS y pruebas de aislamiento ejecutadas en PostgreSQL en memoria.
- RPC de alta con identidad de `auth.uid()`, primer `owner` en la misma transacción y clave foránea que protege al propietario de referencia al confirmar.
- Stack Supabase local configurado y validado con Docker. Confirmados el alta con primer `owner`, el aislamiento y el bloqueo de escalamiento de roles con JWT reales locales. El Prompt 009 repitió la validación completa con el stack en ejecución y puertos publicados únicamente en `127.0.0.1` y `::1`.
- Registro, confirmación por correo, inicio y cierre de sesión y recuperación de contraseña de Next.js verificados con cuentas ficticias. El callback establece la cookie antes de devolver una redirección relativa. El panel privado valida al usuario con `getUser()`.
- Configuración del primer negocio y visualización del espacio activo con la identidad y rol de la cuenta. El panel muestra indicadores de adeudos. Cobros y asistente indican su estado pendiente.
- Directorio del negocio activo con alta, lista, búsqueda, ficha, edición y eliminación confirmada para `owner` y `admin`. El panel enlaza al directorio del mismo negocio.
- Registro y consulta de adeudos por cliente, búsqueda y filtros, vencimientos, abonos manuales e historial con saldo calculado en PostgreSQL.
- Recepción de webhooks CoDi QR y push, con verificación de firma y registro idempotente en una tabla de acceso privilegiado.
- VARK Pay con tres modalidades de prueba, QR de mostrador, descarga PNG, revisión de destinatario, enlace ficticio, seguimiento y comprobante conciliado por VARK Verify.
- VARK Intelligence con consultas verificadas, conversación acotada, confirmación explícita para clientes, adeudos y abonos, y borradores que se continúan en Cobros.

## 7. Pendientes

- Preparar la configuración de correo, URL del sitio y redirecciones de cada entorno alojado cuando se autorice su validación. El flujo de correo está comprobado en Supabase Local.
- Antes de autorizar la aplicación en `main`, comprobar en solo lectura su historial, versión, propiedad de tablas, permisos efectivos y si hay negocios existentes sin `owner`. Los cambios de roles y la transferencia quedan para administración, y la baja de cuentas creadoras requiere una decisión de retención.
- Las etapas posteriores incluyen solicitudes de cobro, confirmaciones verificadas, reversión auditable de abonos, recordatorios, modelo de IA y despliegue.
- Falta configurar el endpoint y su secreto en un entorno autorizado por Pey y verificar una entrega de ese entorno. La vinculación de eventos pendientes con adeudos corresponde al hito de conciliación.
- Probar dictado con audio y permisos reales en los navegadores y dispositivos que se usarán en la demo. Quedan pendientes la verificación del reglamento vigente y una revisión de accesibilidad con lectores de pantalla.

## 8. Archivos creados o modificados

| Área | Archivos creados |
| --- | --- |
| Interfaz | `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `components/voice-input.tsx` |
| Conexión Supabase | `lib/db/supabase/client.ts`, `lib/db/supabase/server.ts`, `lib/db/supabase/env.ts`, `proxy.ts` |
| Migración y pruebas | `supabase/migrations/20261128002908_multiempresa_rls.sql`, `supabase/migrations/20261128004648_alta_negocio_y_proteccion_owner.sql`, `tests/sql/multiempresa_aislamiento.sql`, `tests/supabase/local-auth.mjs` |
| Configuración | `.gitignore`, `.env.example`, `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.mjs`, `postcss.config.mjs`, `supabase/config.jsonc`, `supabase/.gitignore` |
| Directorios reservados | `.gitkeep` en `lib/ai`, `lib/db`, `lib/domain`, `lib/payments`, `supabase/migrations` y `tests` |
| Documentación | `README.md`, `AGENTS.md`, `docs/CONTEXTO_Y_CONTINUIDAD.md`, `docs/CHANGELOG.md`, `docs/DESIGN_SYSTEM.md`, `docs/UX_UI_GUIDELINES.md`, `docs/DISENO_DATOS_MULTIEMPRESA.md` |

La instalación y compilación generaron `node_modules/`, `.next/` y `next-env.d.ts`, que Git ignora. La documentación original no recibió cambios.

En el Prompt 002 se creó `.env.local`, que Git ignora, y se actualizaron `.env.example`, `docs/CONTEXTO_Y_CONTINUIDAD.md` y `docs/CHANGELOG.md`.

La integración con App Router actualizó `.env.local`, `package.json`, `package-lock.json`, `README.md`, este documento y `docs/CHANGELOG.md`.

El Prompt 003 creó la migración, la suite SQL y `docs/DISENO_DATOS_MULTIEMPRESA.md`. Actualizó este documento y `docs/CHANGELOG.md`.

El Prompt 004 actualizó únicamente este documento y `docs/CHANGELOG.md`. Se verificó la integridad de la migración y de la suite de aislamiento mediante hashes antes y después de la auditoría.

El Prompt 005 creó la migración incremental, adaptó los datos de prueba y añadió casos a `tests/sql/multiempresa_aislamiento.sql`. Actualizó este documento, `docs/CHANGELOG.md` y `docs/DISENO_DATOS_MULTIEMPRESA.md`. La migración base se conservó byte por byte.

El Prompt 006 creó `supabase/config.jsonc`, `supabase/.gitignore` y `tests/supabase/local-auth.mjs`. Actualizó este documento, `docs/CHANGELOG.md` y `docs/DISENO_DATOS_MULTIEMPRESA.md`. Se verificaron los hashes de las dos migraciones y de `.env.local`.

El Prompt 007 actualizó este documento y `docs/CHANGELOG.md`. Los hashes SHA-256 de `supabase/config.jsonc`, `.env.local` y las dos migraciones coincidieron antes y después.

El Prompt 008 actualizó este documento y `docs/CHANGELOG.md`. Se compararon los hashes SHA-256 de `supabase/config.jsonc`, `.env.local` y las dos migraciones antes y después del reinicio.

El Prompt 009 actualizó este documento, `docs/CHANGELOG.md` y `docs/DISENO_DATOS_MULTIEMPRESA.md`. Los hashes SHA-256 de `supabase/config.jsonc`, `.env.local` y las dos migraciones coincidieron antes y después del arranque. En este entorno el ejecutable de Git no estuvo disponible; el estado de la rama se leyó directamente de `.git` (`main` sin commits ni remotos).

El Prompt 011 reemplazó `app/auth/confirm/{ConfirmClient.tsx,page.tsx,metadata.ts}` con `app/auth/confirm/route.ts` y `app/auth/confirm/error/page.tsx`. Ajustó `app/actualizar-contrasena/{page.tsx,UpdatePasswordClient.tsx}`, `lib/db/supabase/server.ts`, `proxy.ts`, `confirmation.html`, `recovery.html` y sus copias en `supabase/templates/`. Añadió `next.config.ts` para omitir del registro de Next.js la URL del callback y los argumentos de las acciones de servidor. Actualizó este documento y `docs/CHANGELOG.md`. Git confirmó que `main` sigue sin commits.

El Prompt 012 añadió `app/configurar-negocio/{page.tsx,BusinessForm.tsx}`, `components/workspace-header.tsx`, `lib/businesses/{server.ts,actions.ts}` y `supabase/migrations/20261128043130_alta_inicial_idempotente.sql`. Actualizó `app/app/page.tsx`, `tests/supabase/local-auth.mjs`, este documento, `docs/CHANGELOG.md` y `docs/DISENO_DATOS_MULTIEMPRESA.md`. Git seguía en `main` sin commits.

El módulo de clientes añadió `app/app/clientes/{page.tsx,loading.tsx}`, `components/business-selector.tsx`, `components/customers/customer-forms.tsx`, `lib/domain/customers/{rules.ts,store.ts,actions.ts}`, `supabase/migrations/20261128045223_clientes_multiempresa.sql` y `tests/sql/clientes_aislamiento.sql`. Actualizó `app/app/page.tsx`, `lib/businesses/server.ts`, `tests/supabase/local-auth.mjs`, este documento, `docs/CHANGELOG.md` y `docs/DISENO_DATOS_MULTIEMPRESA.md`. Git seguía en `main` sin commits.

La auditoría 011.1 modificó `proxy.ts` y `app/globals.css`, amplió `tests/supabase/local-auth.mjs` y añadió `tests/ui/focus-contrast.mjs`. Actualizó este documento y `docs/CHANGELOG.md`. Git seguía en `main` sin commits.

El módulo financiero añadió `app/app/adeudos/{page,loading}.tsx`, `components/debts/{financial-form,debt-display,customer-debts}.tsx`, `lib/domain/debts/{actions,store,rules}.ts`, `supabase/migrations/20261128051730_adeudos_abonos.sql` y `tests/sql/adeudos_integridad.sql`. Adaptó `app/app/page.tsx`, `app/app/clientes/page.tsx`, `components/business-selector.tsx`, `lib/businesses/server.ts`, `proxy.ts` y `tests/supabase/local-auth.mjs`. Actualizó los tres documentos de continuidad, historial y diseño multiempresa.

El Prompt 013 añadió `app/api/webhooks/pey/route.ts`, `lib/integrations/pey/payment-event.ts`, `lib/db/supabase/admin.ts`, `supabase/migrations/20261128184203_pey_webhook_events.sql` y `tests/webhooks/pey-local.mjs`. Actualizó `.env.example`, `package.json`, `package-lock.json`, este documento y `docs/CHANGELOG.md`. Git seguía en `main` sin commits.

El rediseño añadió `components/workspace-shell.tsx`, siete componentes de `components/ui/` y `components/auth/{auth-frame,auth-field}.tsx`. Modificó `app/globals.css`, `app/layout.tsx`, `app/page.tsx`, `app/app/page.tsx`, las páginas y estados de carga de Clientes y Adeudos, las pantallas y formularios de acceso, registro, recuperación, actualización de contraseña, configuración de negocio y error de confirmación. También ajustó `components/workspace-header.tsx`, `components/business-selector.tsx`, `components/voice-input.tsx`, `components/customers/customer-forms.tsx`, `components/debts/{customer-debts,debt-display,financial-form}.tsx` y `tests/ui/focus-contrast.mjs`. Actualizó la continuidad, el historial y el sistema visual. Git seguía en `main` sin commits.

El dashboard operativo actualizó `app/app/page.tsx` y añadió `components/dashboard/collection-panels.tsx` y `lib/domain/debts/dashboard.ts`. Actualizó este documento y `docs/CHANGELOG.md`. Git seguía en `main` sin commits.

La revisión de Clientes y Adeudos actualizó las dos páginas privadas y `components/customers/customer-forms.tsx`, `components/debts/customer-debts.tsx`, `components/debts/debt-display.tsx` y `components/debts/financial-form.tsx`. Añadió `components/ui/active-filters.tsx` y `components/ui/record-heading.tsx`. Git seguía en `main` sin commits.

El Prompt 017 añadió `app/app/cobros/page.tsx`, `components/checkout/{checkout-form,operation-records}.tsx`, `lib/domain/checkout/{rules,store,actions}.ts`, `supabase/migrations/20261129033524_punto_de_cobro_universal.sql`, `tests/sql/checkout_atomicidad.sql` y `docs/VARK_CHECKOUT.md`. Actualizó el dashboard, la navegación, los tipos de enlace del selector y la sesión, `tests/supabase/local-auth.mjs` y los documentos de continuidad, historial y diseño multiempresa. Git seguía en `main` sin commits.

El Prompt 017.1 añadió `app/motion.css`, `components/motion/{feedback,dashboard-skeleton,navigation-progress}.tsx` y `docs/VARK_MOTION_SYSTEM.md`. Actualizó los estilos globales, la barra de navegación, Dashboard, Adeudos, formularios, Cobros y el indicador visual del dictado. Sustituyó los dos archivos `loading.tsx` de Clientes y Adeudos por progreso en el enlace para conservar la vista anterior mientras se carga la ruta. Actualizó el sistema visual, la guía de UX, continuidad e historial. Git seguía en `main` sin commits.

El Prompt 018 añadió `components/checkout/{verify-draft,verify-records}.tsx`, `lib/payments/{actions,providers,pey,requests}.ts`, `scripts/verify-local.mjs`, `tests/sql/vark_verify.sql` y la octava migración. Actualizó `app/app/cobros/page.tsx`, `components/checkout/{checkout-form,operation-records}.tsx`, `lib/domain/checkout/store.ts`, el receptor y normalizador Pey, `tests/webhooks/pey-local.mjs`, `.env.example` y los documentos de continuidad, historial, Cobros y diseño multiempresa. Añadió tres documentos de arquitectura y seguridad. Git seguía en `main` sin commits.

## 9. Últimos cambios

El panel abre con el nombre del negocio activo y cuatro métricas. El saldo pendiente y los vencidos provienen de `debt_overview`. El conteo de clientes deduplica por cliente con saldo positivo y el de abonos cubre los últimos siete días. Por cobrar separa hasta tres vencidos y tres próximos vencimientos, con enlaces para abrir el adeudo o registrar un abono. Actividad reciente combina hasta cinco altas de adeudos y abonos manuales en orden cronológico inverso. Todas las lecturas usan la sesión existente y el negocio validado en servidor. Iniciar cobro figura como pendiente de CoDi. [CHANGELOG.md](CHANGELOG.md)

Clientes separa el directorio de la ficha y la edición. El nombre abre la ficha, la búsqueda existente por nombre o contacto queda visible como filtro removible, y la ficha reúne contacto, saldo, historial y acciones. Adeudos conserva los filtros por concepto, cliente y estado al regresar desde una ficha. Las filas muestran saldo, estado, vencimiento y acceso a Abonar cuando hay saldo. El estado `pagado` se presenta como **Liquidado**. La captura deja los campos opcionales plegados. El historial conserva los datos de cada abono y agrupa la información secundaria en un detalle desplegable.

**Nuevo cobro** abre `/app/cobros` desde el resumen y la navegación. La operación conserva conceptos libres, total exacto y un comprobante interno. Efectivo guarda una recepción manual. Fiado vincula un adeudo del mismo negocio y consulta su saldo en el historial. CoDi sigue en preparación. [Punto de cobro](VARK_CHECKOUT.md)

El sistema de movimiento centraliza duraciones y curvas. El dashboard presenta métricas escalonadas y un skeleton dentro del panel. En Cobros, las líneas entran y salen con foco conservado y el importe se actualiza de inmediato. Las variantes de verificación y voz reciben estados explícitos y responden a la preferencia de movimiento reducido. [VARK Motion System](VARK_MOTION_SYSTEM.md)

## 10. Decisiones técnicas y motivos

- El proyecto vive en la raíz junto a los documentos fuente. La instalación manual de Next.js permitió crear los archivos del proyecto sin sustituir los que ya estaban.
- El código de voz se concentra en un componente cliente porque depende de APIs del navegador. Se aceptan el constructor estándar y el prefijado. El texto queda en memoria de la página durante la prueba.
- Los directorios de capas futuras contienen marcadores vacíos. Las implementaciones entrarán en el hito que les corresponda.
- El sistema visual usa crema y papel para la operación diaria, azul petróleo para navegación y verde para acciones. La tipografía del sistema evita descargas externas. [Sistema visual](DESIGN_SYSTEM.md)
- La URL y la Publishable Key son las únicas variables que usan los clientes. La prueba remota utiliza el endpoint de salud, que permite validar la clave sin depender de una tabla.
- Next.js 16 ejecuta el refresco en `proxy.ts`. Se propagan los cambios de cookies a la solicitud y a la respuesta. El proxy conserva los encabezados de caché de Supabase en escrituras sucesivas. [Guía SSR de Supabase](https://supabase.com/docs/guides/auth/server-side/creating-a-client)
- Las versiones de Supabase quedaron fijadas en npm. La versión instalada de `@supabase/supabase-js` requiere Node.js 22 o posterior, por lo que el proyecto declara ese mínimo.
- `profiles.id`, `businesses.created_by` y `business_members.user_id` referencian `auth.users`. `business_members.business_id` liga usuarios con negocios y el par de referencias es único. Los roles se guardan en esa tabla y `created_by` conserva la autoría.
- RLS permite que el usuario autenticado lea y edite su perfil, lea sus membresías y consulte los negocios a los que pertenece. Los roles `owner` y `admin` pueden renombrar su negocio. Las seis políticas conservan su alcance y la dependencia de `businesses` a `business_members` carece de ciclos.
- `create_business` es la única función `SECURITY DEFINER`. Verifica `auth.uid()` e `is_anonymous`, valida el nombre, fija el rol `owner` y devuelve un UUID. Su `search_path` está vacío y solo `authenticated` tiene `EXECUTE` entre los roles de la API. La creación y la asignación inicial confirman o revierten juntas.
- La FK diferida `(id, owner_membership_id)` apunta a una clave única que solo existe para miembros `owner`. Protege eliminaciones y degradaciones del `owner` de referencia sin cambiar los permisos de actualización. La incorporación de otros miembros, el borrado y la transferencia carecen de endpoints. [Operaciones administrativas](DISENO_DATOS_MULTIEMPRESA.md#alta-atómica-y-protección-del-owner)
- Los `GRANT` existentes limitan la escritura de perfil a `id` y `full_name` al insertar y a `full_name` al actualizar. En negocios se actualiza solo `name`. Las escrituras directas de membresías quedan bloqueadas. Los triggers siguen controlando `updated_at`.
- Los enlaces de registro usan `type=email` con `token_hash` y llegan a `/app`. El callback acepta `type=signup` de correos previos y lo verifica como `email`. Los enlaces de recuperación conservan `type=recovery` y llegan a `/actualizar-contrasena`, que comprueba la sesión en el servidor. Los destinos son relativos para conservar el host del enlace. [Auth con contraseña en Supabase](https://supabase.com/docs/guides/auth/passwords)
- El negocio activo se expresa en `/app?negocio=<id>`. En visitas a `/app` sin selector previo en la URL se usa la membresía más antigua. El servidor valida el ID contra las membresías visibles al usuario. El bloqueo de alta se toma por usuario y se libera al terminar la transacción. La cabecera de onboarding restringe la RPC a la primera membresía. [Diseño del espacio de negocio](DISENO_DATOS_MULTIEMPRESA.md#incorporación-y-negocio-activo)
- El directorio acepta nombres duplicados y contacto opcional. Las acciones de servidor revalidan identidad, negocio y rol. RLS protege el acceso directo y los GRANT impiden mover fichas entre negocios. Los módulos que referencien clientes para historial deberán usar una FK restrictiva por negocio. [Diseño del directorio](DISENO_DATOS_MULTIEMPRESA.md#directorio-de-clientes)

## 11. Problemas y límites conocidos

- El acceso al registro de npm y la comunicación con el proceso de PostCSS requirieron permisos ampliados en el entorno de ejecución. La compilación de producción pasó al permitir esa comunicación. Un aviso de lint en la exportación de PostCSS se corrigió.
- npm informó que ESLint 9 quedó fuera de soporte. Se usó la versión 9 porque los plugins `react`, `jsx-a11y` e `import` instalados por `eslint-config-next` declaran compatibilidad con versiones hasta esa rama.
- La disponibilidad del dictado depende del soporte, permisos, contexto seguro y servicio de voz del navegador. El texto se mantiene disponible durante los errores.
- El acceso al proyecto desde el plugin de administración de Codex quedó sin confirmar en el Prompt 002. La aplicación verificó su conexión directamente con la clave pública proporcionada después.
- En los prompts anteriores faltaba Docker operativo y las pruebas usaron PGlite. En el Prompt 006 el sandbox denegó el canal de Docker Desktop. Fuera del sandbox, `docker version` y `docker info` confirmaron que el motor Linux estaba activo.
- La CLI 3.4.0 admite `--network-id` para elegir la red Docker y expone puertos numéricos en `supabase/config.jsonc`. La CLI y el esquema carecen de una opción para fijar `HostIp` en las publicaciones de `supabase start`. La guía propone fijar `com.docker.network.bridge.host_binding_ipv4=127.0.0.1`, que en este equipo conservó la escucha comodín. `supabase stack` es experimental y usa datos separados del volumen del arranque habitual. [Guía local de Supabase](https://supabase.com/docs/guides/local-development) · [Esquema de configuración](https://supabase.com/schemas/config/v1.json) · [Stacks experimentales](https://supabase.com/docs/guides/local-development/running-multiple-local-projects)
- La confirmación y recuperación de correo quedan fuera de la validación de Auth del Prompt 006.
- Vector ya reiniciaba antes del Prompt 011 y seguía reiniciando al cierre. Next.js, Auth local y Mailpit respondieron y completaron las pruebas de correo.
- La referencia a `businesses.created_by` restringe la baja de la cuenta creadora. Se requiere una decisión sobre dicha baja y sobre transferencia de propiedad antes de habilitar esas operaciones.
- El esquema incremental bloquea perder al `owner` de referencia. Para migrar datos previos sin propietario, un operador debe revisar y corregir ese negocio antes de volver a intentar la aplicación. El relleno usa las membresías existentes y puede actualizar `businesses.updated_at` mediante su trigger.
- El historial remoto sigue sin confirmar. Las pruebas con JWT reales y los permisos efectivos de la RPC se verificaron en la instancia local. El entorno de destino deberá comprobarse en modo de solo lectura cuando se autorice esa revisión.

## 12. Pruebas ejecutadas

- `npm run lint`. Pasó sin avisos tras corregir la configuración de PostCSS.
- `npm run build`. Pasó en Windows y generó `/` como ruta estática. El intento inicial dentro del sandbox falló en el proceso PostCSS de Turbopack.
- Chrome en modo sin ventana, con la compilación de producción y la Web Speech API simulada. Se verificaron teclado, activación manual, detención, cancelación, reconocimiento en `es-MX`, transcripción sin duplicados y edición. También pasaron los casos de silencio, permisos bloqueados, fallo del servicio y navegador sin la API.
- Se verificaron seis anchos entre 320 y 1,440 píxeles CSS sin desbordamiento horizontal, áreas de interacción de al menos 48 píxeles y contraste de los pares principales. Se revisaron capturas de móvil y escritorio. Quedan pendientes el audio real y la revisión con lector de pantalla.
- `git check-ignore` confirmó que `.env.local`, `node_modules/` y `.next/` se ignoran y que `.env.example` se puede versionar.
- Se comprobaron los directorios solicitados, los enlaces Markdown locales y las 18 secciones de este documento.

### Prompt 002 · Conexión de Supabase

- El servidor MCP oficial respondió `401` a una solicitud sin credenciales.
- `GET /auth/v1/health` sin clave respondió `401` y devolvió `sb-project-ref: [referencia de proyecto reservada]`. En ese momento se confirmó el host y quedó pendiente probar la clave.
- El cargador de entorno de Next.js leyó la URL desde `.env.local`. Git confirmó que el archivo se ignora y está fuera del índice. `.env.example` pasó la comprobación de nombres y valores ficticios.

### Integración con App Router

- `GET /auth/v1/health` con la Publishable Key respondió HTTP `200`. El encabezado `sb-project-ref` coincidió con `[referencia de proyecto reservada]`.
- `npm run lint` y `npm run build` pasaron. La compilación registró el proxy y mantuvo `/` como página estática.
- Se verificó que el cargador de entorno de Next.js obtiene ambas variables y que los clientes se crean para el proyecto esperado. En pruebas del proxy con cookies simuladas se conservaron las cookies actualizadas, la expiración y los encabezados contra almacenamiento en caché. El proxy dejó pasar solicitudes anónimas y solicitudes sin configuración.
- El servidor local de producción respondió `200` en `/` con la interfaz de dictado, sin redirección ni cookie de sesión para la visita anónima.

### Prompt 003 · Propuesta multiempresa

- Supabase CLI `3.4.0`, obtenida temporalmente con npm, confirmó que `migration new` es local y generó `20261128002908_multiempresa_rls.sql`. El identificador conserva la fecha y hora generadas por la CLI.
- La migración se ejecutó en PostgreSQL `19.0` en memoria con PGlite `0.6.1`. Se verificaron tres tablas con RLS, seis políticas para `authenticated`, `USING` y `WITH CHECK` para `UPDATE`, índices, permisos por columna y ausencia de funciones con `SECURITY DEFINER`.
- Pasaron los cinco grupos de `tests/sql/multiempresa_aislamiento.sql`: integridad, A, B, roles y acceso `anon`. A y B vieron sus propios negocios, A no pudo acceder ni modificar registros ajenos, y `staff` no pudo elevar el rol mediante escritura ni metadatos. El `ROLLBACK` dejó la base de prueba sin datos de prueba.

### Prompt 004 · Auditoría estática

- Se comprobó por lectura y verificación estática que el archivo contiene seis políticas, tres tablas con RLS, permisos por operación, claves y triggers de marca de tiempo. Esta etapa no ejecutó SQL.
- PostgreSQL en memoria conserva la evidencia histórica del Prompt 003. Supabase local y Supabase remoto siguen sin pruebas de esta migración. El HTTP `200` remoto de los primeros prompts corresponde a conectividad de Auth.

### Prompt 005 · Correcciones y auditoría posterior

- Supabase CLI 3.4.0 generó `20261128004648_alta_negocio_y_proteccion_owner.sql`. Se verificó por SHA-256 que la migración original mantuvo su contenido.
- En PostgreSQL 19.0 en memoria con PGlite 0.6.1 se aplicaron ambas migraciones y pasaron los nueve grupos de la suite. Se verificaron el alta y su rollback, las denegaciones por identidad y rol, las escrituras directas y columnas bloqueadas, el aislamiento y las operaciones de propietario.
- También pasaron las comprobaciones de catálogo y permisos, el relleno con datos previos, el rechazo de `COMMIT` al borrar al `owner` de referencia y la reversión de la migración si hay negocios anteriores sin `owner`.
- `npm run lint` y `npm run build` pasaron. Supabase local queda pendiente porque Docker no respondió. Auth y JWT se simularon en las pruebas en memoria. No se ejecutó la migración ni la suite contra Supabase remoto.

### Prompt 006 · Supabase local con Docker

- Docker Desktop 4.98.0, motor 29.9.2 y CLI 3.4.0 disponible mediante npm. Faltaban `config.toml` y `config.jsonc`. `supabase init` generó JSONC y el proyecto se identificó como `vark-ai-local`.
- PostgreSQL 17.12, Auth v2.198.0, PostgREST v16.6, Kong, Studio, Postgres Meta y Mailpit se levantaron. El arranque aplicó ambas migraciones y `migration list` las confirmó con destino local `127.0.0.1:54322`. El aviso de `seed.sql` se debe a que aún no hay datos semilla.
- Pasaron la comprobación de catálogo y los nueve grupos de la suite SQL sobre el PostgreSQL local. En la suite SQL los roles y claims se fijan por SQL. La prueba HTTP separada registró e inició sesión con dos cuentas ficticias, verificó sus JWT contra Auth y confirmó alta con primer `owner`, lectura propia, denegación de acceso cruzado y permisos de PostgREST. El identificador de la ejecución fue `3b343855`.
- `npm run lint` y `node --check tests/supabase/local-auth.mjs` pasaron. Se conservaron el volumen local y las filas ficticias de la prueba HTTP. El SQL de la suite se revirtió al finalizar. El stack está detenido por la publicación comodín de puertos. La ejecución se limitó al stack local.

### Prompt 007 · Publicación de puertos en Windows

Docker Desktop 4.98.0 y el motor Linux 29.9.2 respondieron. `docker ps -a` no encontró contenedores de Supabase, incluidos los detenidos. `docker volume inspect` confirmó que el volumen `supabase_db_vark-ai-local` sigue presente y `Get-NetTCPConnection` no encontró escuchas de Windows en `54321` a `54324`. `supabase config validate` aprobó `supabase/config.jsonc`, que es el archivo activo de la CLI 3.4.0. [Configuración JSONC en Supabase CLI 3.4.0](https://supabase.com/changelog/supabase-init-config-jsonc-default)

La siguiente tabla recoge la evidencia del arranque del Prompt 006, ya que sus contenedores se retiraron al detener el stack.

| Servicio | Puerto del host → contenedor | `HostConfig.PortBindings` | Publicación observada |
| --- | --- | --- | --- |
| Kong (API) | `54321` → `8000/tcp` | `HostIp` vacío | `0.0.0.0` y `::` en `NetworkSettings.Ports` |
| PostgreSQL | `54322` → `5432/tcp` | `HostIp` vacío | `0.0.0.0` y `::` en `NetworkSettings.Ports` |
| Studio | `54323` → `3000/tcp` | Sin registro de inspección individual | `0.0.0.0` y `::` en `docker ps` |
| Mailpit (`supabase_inbucket`) | `54324` → `8025/tcp` | Sin registro de inspección individual | `0.0.0.0` y `::` en `docker ps` |

Windows registró escuchas en `::`, `::1` y `127.0.0.1` para esos cuatro puertos. Auth, PostgREST y Postgres Meta tenían solo puertos internos de Docker (`9999`, `3000` y `8080`). Auth y PostgREST eran accesibles mediante Kong. Que `supabase status` muestre URLs con `127.0.0.1` indica una dirección de conexión. El alcance de la escucha se comprueba en Docker y en Windows.

Se compararon dos publicaciones de un servidor HTTP desechable en la misma red bridge configurada con `host_binding_ipv4=127.0.0.1`. Ambas respondieron HTTP `200` en localhost. La prueba terminó sin contenedores ni redes de diagnóstico y mantuvo Supabase detenido. La conexión a direcciones no loopback se probó desde el propio equipo Windows. [Publicación de puertos en Docker Desktop](https://docs.docker.com/desktop/features/networking/#how-exposed-ports-work)

| Publicación de la prueba | `HostConfig.PortBindings` | `NetworkSettings.Ports` | Escuchas de Windows | IPv4 no loopback alcanzables |
| --- | --- | --- | --- | --- |
| Sin IP explícita | `HostIp` vacío | `0.0.0.0`, `::` | `::`, `::1`, `127.0.0.1` | 4 de 4 |
| IP explícita `127.0.0.1` | `HostIp` = `127.0.0.1` | `127.0.0.1` | `127.0.0.1` | 0 de 4 |

### Prompt 008 · Reinicio y verificación de puertos

- `docker info` confirmó Docker Desktop con motor Linux 29.9.2. El ajuste era `portBindingBehavior=default-local-port-binding` y al inicio no había contenedores del proyecto. El volumen `supabase_db_vark-ai-local` tenía la misma fecha de creación que en el Prompt 007. Se consultó la ayuda de `start`, `stop`, `status` y `migration list` de la CLI 3.4.0 antes del arranque.
- `supabase start` informó que inició la base desde el respaldo y el contenedor montó el volumen existente. Se iniciaron Kong, PostgreSQL, Studio, Mailpit, Auth, PostgREST, Postgres Meta, Realtime, Storage, Edge Runtime, Vector y Analytics.

| Servicio | Puerto del host → contenedor | `HostConfig.PortBindings` | `NetworkSettings.Ports` | Escuchas de Windows |
| --- | --- | --- | --- | --- |
| Kong | `54321` → `8000/tcp` | `HostIp` vacío | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` |
| PostgreSQL | `54322` → `5432/tcp` | `HostIp` vacío | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` |
| Studio | `54323` → `3000/tcp` | `HostIp` vacío | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` |
| Mailpit | `54324` → `8025/tcp` | `HostIp` vacío | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` |
| Analytics | `54327` → `4000/tcp` | `HostIp` vacío | `127.0.0.1`, `::1` | Solo inspección de Docker durante el arranque |

- La inspección encontró solo direcciones loopback, sin `0.0.0.0` ni `::`. La presencia de `::1` incumplió el criterio de IPv4 exclusiva. `supabase stop --project-id vark-ai-local` terminó con código `0`. Se comprobó que los contenedores se retiraron, que Windows dejó de escuchar en los cinco puertos y que el volumen conserva su fecha de creación.
- Las comprobaciones funcionales de PostgreSQL, Auth, PostgREST, Studio y Mailpit, el historial de migraciones y la prueba de aislamiento no se ejecutaron en este reinicio. La última validación funcional sigue siendo la del Prompt 006.

### Prompt 009 · Inicio seguro y validación final

- Docker Desktop con motor Linux 29.9.2 y `portBindingBehavior=default-local-port-binding` (Localhost by default). Sin contenedores del proyecto ni escuchas previas en los cinco puertos. El volumen `supabase_db_vark-ai-local` conservó su fecha de creación original (2026-11-28T01:08:06Z). Se consultó la ayuda de `start`, `stop`, `status` y `migration list` de la CLI 3.4.0. Los hashes SHA-256 de `supabase/config.jsonc`, `.env.local` y las dos migraciones se registraron antes del arranque y coincidieron al final.
- `supabase start` informó "Starting database from backup" y montó el volumen existente, sin resets ni migraciones nuevas. El requisito del Prompt 009 acepta `127.0.0.1` y `::1`, y prohíbe `0.0.0.0`, `::` y direcciones externas.

| Servicio | Puerto del host → contenedor | `NetworkSettings.Ports` | Escuchas de Windows | Criterio |
| --- | --- | --- | --- | --- |
| Kong (API) | `54321` → `8000/tcp` | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` | Cumplido |
| PostgreSQL | `54322` → `5432/tcp` | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` | Cumplido |
| Studio | `54323` → `3000/tcp` | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` | Cumplido |
| Mailpit | `54324` → `8025/tcp` | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` | Cumplido |
| Analytics | `54327` → `4000/tcp` | `127.0.0.1`, `::1` | `127.0.0.1`, `::1` | Cumplido |

- `HostConfig.PortBindings` conserva `HostIp` vacío y Docker Desktop aplica el enlace a loopback. No se detectó `0.0.0.0`, `::` ni interfaz externa en ningún puerto, por lo que no se aplicó la detención de emergencia.
- Comprobaciones funcionales: Auth (`/auth/v1/health`, GoTrue v2.198.0) y PostgREST (`/rest/v1/`) respondieron HTTP `200` en Kong; Studio respondió HTTP `200` en `54323`; PostgreSQL reportó 17.12. `supabase migration list` y `supabase_migrations.schema_migrations` confirman `20261128002908` y `20261128004648` aplicadas en local.
- Catálogo: `profiles`, `businesses` y `business_members` con RLS activo; las seis políticas (`profiles_insert_own`, `profiles_select_own`, `profiles_update_own`, `businesses_select_member`, `businesses_update_owner_or_admin`, `business_members_select_own`) siguen presentes. `create_business` es la única función `SECURITY DEFINER` de `public` y la FK `businesses_owner_membership_fkey` sigue diferida.
- `tests/supabase/local-auth.mjs` pasó con código `0` y JWT reales emitidos por Auth local (ejecución `d105ad1a`): registro e inicio de sesión de A y B con `getUser()`, alta de dos negocios con primer `owner`, lecturas cruzadas vacías, escrituras cruzadas sin efecto, denegación `42501` de alta, cambio y baja directa de membresías y del cambio de `owner_membership_id`, rechazo `PGRST202` de parámetros de identidad o rol ajenos, protección de la baja del último `owner` y acceso anónimo denegado.
- Los datos de prueba del Prompt 006 persistieron en el volumen; la base local registra cuatro negocios, cuatro perfiles y cuatro membresías ficticias de prueba (dos por ejecución). `node --check` del script pasó. El stack `vark-ai-local` quedó **en ejecución**. La ejecución se limitó al stack local; no se tocó el proyecto remoto.

### Prompt 011 · Confirmación y recuperación por correo

- Se reprodujo la pantalla de carga en Chrome en modo desarrollo con una cuenta ficticia. Auth local devolvió HTTP `200` al usar `type=email` con el hash real recibido de Mailpit, pero el callback siguió mostrando «Verificando tu correo» después de 6.5 segundos. La limpieza del efecto de React desactivaba `isMountedRef` y cancelaba el temporizador. `hasStartedRef` impedía reiniciar el efecto. El navegador descartaba el resultado aunque el OTP se hubiera consumido.
- La URL y la Publishable Key que cargó Next.js coincidieron con `supabase status -o env`. Auth local respondió HTTP `200` con esa clave. `SiteURL` apunta a `http://127.0.0.1:3000` y las redirecciones locales ya estaban permitidas. Una prueba del nuevo handler detectó que una redirección absoluta podía cambiar el host a `localhost`; la respuesta final usa un `Location` relativo.
- Supabase CLI 3.4.0 reinició solo `vark-ai-local` para recargar los archivos de las plantillas que monta Kong desde la raíz. La base arrancó desde el respaldo y conservó el volumen original. Las publicaciones quedaron solo en loopback. Los hashes de `.env.local` y ambas migraciones coincidieron antes y después.
- En Chrome sin ventana, con Next.js de desarrollo y Supabase Local, pasaron el registro, la llegada del correo a Mailpit con `type=email`, la confirmación, la cookie de sesión, el acceso al panel con `getUser()`, el cierre, el bloqueo del panel sin sesión y el nuevo acceso. También pasaron la recuperación mediante Mailpit con `type=recovery`, el cambio de contraseña y el acceso posterior con la contraseña nueva.
- Un token inválido y un enlace reutilizado terminaron en un mensaje visible para `otp_expired`. Un enlace incompleto mostró su propio error. Una prueba adicional confirmó la compatibilidad con un enlace en formato `type=signup` y la renovación de la cookie por el proxy al marcar como vencida la sesión del navegador de prueba.
- `npm run lint`, `npm run build` y `npx --no-install tsc --noEmit` pasaron. Se aplicaron las guías de Supabase, Humanizer y UI/UX Pro Max para el flujo SSR y los textos de recuperación.

### Prompt 012 · Onboarding y espacio de negocio

- La CLI 3.4.0 aplicó solo `20261128043130_alta_inicial_idempotente.sql` en `127.0.0.1:54322` y el historial local confirmó las tres versiones. Se conservaron el volumen original y los hashes de `.env.local`, `supabase/config.jsonc` y las dos migraciones anteriores.
- En Chrome local se confirmó una cuenta ficticia por Mailpit y se verificó su redirección a `/configurar-negocio`. Pasaron la validación de un nombre de solo espacios, la normalización del nombre, el doble clic con un único negocio creado y la coincidencia de la membresía `owner` con el usuario y el negocio. Cerró sesión, volvió al mismo negocio y recibió el panel al intentar volver a la configuración.
- Con dos negocios propios, el selector cambió el encabezado y el ID activo. Una segunda cuenta creó un negocio ajeno. El ID ajeno devolvió HTTP `404` en la app y PostgREST devolvió cero filas para la primera cuenta. Al marcar una sesión de prueba como vencida y usar un token de renovación inválido, las dos rutas privadas redirigieron al inicio de sesión.
- La suite HTTP con Auth real y Mailpit (`2ffc75c9`) obtuvo un alta exitosa y un `409` en dos solicitudes simultáneas. Un reintento adicional devolvió `409`. Pasaron las comprobaciones de aislamiento, permisos por rol y protección del propietario. Los nueve bloques de la suite SQL existente pasaron y terminaron con `ROLLBACK`.
- Pasaron `npm run lint`, `npm run build` y `npx --no-install tsc --noEmit`. Se usaron Supabase y Supabase Postgres Best Practices para revisar la RPC y su bloqueo, y UI/UX Pro Max y Humanizer para el formulario y las pantallas. Se comprobó el formulario a 390 px y el selector a 1280 px.

### Módulo de clientes · Prompt adjunto 011

- La CLI 3.4.0 aplicó `20261128045223_clientes_multiempresa.sql` a `127.0.0.1:54322`. El historial local confirmó las cuatro migraciones. Se verificaron el volumen original y los hashes de configuración, `.env.local` y migraciones anteriores.
- La suite HTTP con JWT reales (`4908ee7d`) confirmó altas y lecturas para A y B, nombre duplicado, contacto opcional, rechazo de nombre vacío, baja propia, denegación a `anon` y bloqueo de lectura, edición, baja e inserción en un negocio ajeno. B conservó su ficha.
- La suite SQL de clientes pasó sus cuatro bloques con claims de prueba. Comprobó permisos por rol, rechazo del traslado de fichas, actualización de fechas y bloqueo de baja con una FK restrictiva de prueba. La suite anterior pasó sus nueve bloques. Ambas terminaron con `ROLLBACK`.
- Chrome y Mailpit verificaron sesión requerida, acceso desde el panel, lista vacía, alta, normalización, fecha, búsqueda por nombre y contacto con caracteres literales, estado sin resultados, detalle, edición, cancelación y confirmación de baja, rechazo de UUID ajenos y cambio de negocio. Se revisó el formulario sin desborde a 390 px y el selector a 1280 px.
- Una instancia temporal de Next.js simuló una falla de red solo en la API de clientes. Con Auth y membresías reales, el directorio mantuvo su estructura, mostró el mensaje de conexión y omitió la lista. El servicio temporal se cerró al terminar.
- Pasaron `npm run lint`, `npm run build` y `npx --no-install tsc --noEmit`. Se usaron las skills de Supabase, Supabase Postgres Best Practices, UI/UX Pro Max y Humanizer.

### Prompt 011.1 · Auditoría del directorio de clientes

- **APROBADO en Supabase Local.** El catálogo confirmó las cuatro políticas de `customers` y RLS habilitado. `SELECT` y `DELETE` tienen `USING`, `INSERT` tiene `WITH CHECK` y `UPDATE` aplica ambos. Para `authenticated`, las columnas editables son nombre y contacto. `business_id` se admite al insertar bajo RLS. Solo `create_business` aparece como `SECURITY DEFINER` en `public`.
- La suite HTTP `ca5c8e64` pasó con JWT reales. A y B solo vieron fichas de su negocio y las escrituras cruzadas se rechazaron. Pasaron el bloqueo cruzado por UUID en ambos sentidos, el traslado de negocio denegado, las cuatro operaciones anónimas rechazadas y la protección de roles. Las dos suites SQL pasaron y terminaron con `ROLLBACK`. Con claims de prueba se confirmó que los tres roles consultan, crean y editan y que solo `owner` y `admin` eliminan. El esquema local actual carece de FK entrantes a clientes. Se comprobó una dependencia restrictiva temporal para el requisito de conservar historial.
- En Chrome a 390 y 1280 px se verificaron CRUD, validación, búsqueda literal, cambio de negocio, doble clic con una sola alta, teclado y foco, rechazo de un identificador de negocio ajeno y respuesta a una falla de conexión simulada. La acción de alta rechazó un formulario abierto con otra cuenta sin membresía. Se revisaron las capturas de ambas pantallas.
- **MEDIO, corregido.** Con el formulario abierto tras perder la sesión, el proxy enviaba el POST al inicio de sesión y el navegador seguía en el formulario. El POST de la acción de clientes ahora llega a su comprobación de identidad y devuelve al navegador la redirección de Next.js. La regresión en Chrome confirmó la llegada al login y que la ficha no se creó. Para repetirla, abre una ficha nueva, cierra sesión en otra pestaña y vuelve a enviar el primer formulario.
- **BAJO, corregido.** El foco sobre azul petróleo pasó de 2.46:1 a 10.41:1 con el menta existente. El contraste sobre crema fue 5.44:1. Pasaron la comprobación en Chrome y la prueba `node tests/ui/focus-contrast.mjs`.
- Pasaron lint, build y TypeScript tras las correcciones. Se verificaron las huellas de `.env.local`, la configuración y las cuatro migraciones, además del volumen original. La comprobación de referencias de adeudos y pagos reales corresponde a esos módulos cuando se implementen.

### Módulo de adeudos · Prompt adjunto 012

- La CLI 3.4.0 aplicó solo `20261128051730_adeudos_abonos.sql` al stack local y el historial confirmó cinco migraciones. PostgreSQL confirmó RLS en ambas tablas, vista con `security_invoker=true` y FKs restrictivas. El volumen original se conservó.
- La suite HTTP con JWT reales probó filtros por concepto, estado y cliente, rechazo de cero, negativos y fracciones de centavo, abono parcial, reintento idempotente, abonos sucesivos, saldo de 1,000 sobre importe 2,000 y liquidación concurrente con una respuesta exitosa y un `409`. También verificó que un rechazo conserva el saldo, que el historial es inmutable para la API y que A y B tienen acceso aislado en ambas direcciones.
- La ejecución adicional `b70b22a9` preparó un negocio ficticio compartido con una cuenta `owner` y otra `staff`. Dos JWT distintos intentaron liquidar el mismo adeudo a la vez. Se comprobó un solo movimiento, su autor y un rechazo `409`.
- Las tres suites SQL pasaron con `ROLLBACK`. La nueva comprobó FKs compuestas, la protección de clientes con historial, los roles `staff` y `admin` y el cálculo exacto de 0.30 con abonos de 0.10 y 0.20.
- Chrome comprobó denegación sin sesión, acceso desde el panel, alta con cliente preseleccionado, sobrepago rechazado, parcial con referencia e historial, liquidación, búsqueda literal, filtros, el historial desde la ficha y el panel. La ficha se comprobó a 390 px.
- El primer build detectó que faltaba extender el tipo del selector y que el objetivo de TypeScript no acepta literales de `BigInt`. Tras corregirlos se ejecutaron nuevamente lint, build, TypeScript y la regresión de contraste.
- Los abonos manuales usan la fecha del servidor. El historial muestra la cuenta propia y el UUID de otros autores porque los perfiles ajenos están restringidos. Las referencias de pago son informativas y una corrección futura requiere reversión auditable.

### Prompt 013 · Receptor de webhooks Pey

- `standardwebhooks` 1.3.0 verifica bytes originales, tres encabezados de firma y una ventana de cinco minutos. El límite de cuerpo es de 64 KiB. El receptor valida los esquemas QR y push después de verificar la firma. Convierte `datePaid` de segundos Unix a fecha y guarda el importe exacto en `numeric` y `numRef` como referencia. Conserva solo identificadores, tipo, importe, fechas, referencia y estado. [CoDi QR](https://docs.pey.mx/docs/webhooks/codi/qr/) · [CoDi push](https://docs.pey.mx/docs/webhooks/codi/pn/)
- Una inserción confirmada responde `200` y queda `pending`. Las colisiones de entrega o de transacción se reconocen con `200` sin insertar otra fila. Otros tipos firmados reciben `204`. Una falla de persistencia o configuración devuelve `503`, y las solicitudes inválidas se rechazan antes de la inserción.
- Docker Desktop no estaba activo al inicio. Se inició desde la instalación del usuario y se confirmó el volumen original y la publicación en loopback. La CLI 3.4.0 aplicó `20261128184203_pey_webhook_events.sql` exclusivamente al stack local. El catálogo confirmó RLS activa, dos restricciones únicas y permisos de lectura e inserción por columna solo para `service_role`.
- La suite de Next.js y PostgREST pasó sus 11 casos con entregas ficticias. Incluyó QR, push, firma sobre el cuerpo original, firma incorrecta, encabezados faltantes, timestamps vencidos y futuros, JSON y estructura inválidos, duplicados concurrentes por cada clave, límite de tamaño, falla de PostgREST y ausencia de configuración. Verificó que las entregas inválidas no se guardaron y que un reintento tras recuperar la persistencia insertó una sola fila. Los conteos de adeudos y abonos coincidieron antes y después.
- Pasaron `npm run lint`, `npm run build` y `npx --no-install tsc --noEmit`. Se conservaron `.env.local`, la configuración de Supabase y las cinco migraciones anteriores. La suite dejó eventos ficticios identificables por el prefijo `msg_vark_test_`. El endpoint sigue pendiente de validación con el entorno autorizado del proveedor.

Para repetir la suite, compila Next.js y usa la clave del stack local solo en el proceso de prueba. El script inicia instancias temporales de Next.js en loopback y genera sus propias firmas ficticias.

```powershell
$local = ((npm.cmd exec --offline --yes --package=supabase@3.4.0 -- supabase status -o json) -join "`n") | ConvertFrom-Json
if ($local.API_URL -ne 'http://127.0.0.1:54321') { throw 'Se requiere el stack local' }
$env:VARK_TEST_SUPABASE_SERVICE_ROLE_KEY = $local.SERVICE_ROLE_KEY
try { node --test tests/webhooks/pey-local.mjs }
finally { Remove-Item Env:VARK_TEST_SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue }
```

### Rediseño visual · Panel y flujos del negocio

- Pasaron `npm run lint`, `npm run build` y `npx --no-install tsc --noEmit`. La compilación de Next.js mantuvo las rutas públicas y privadas existentes.
- `node tests/ui/focus-contrast.mjs` verificó el contraste de foco en superficies claras y oscuras, con relaciones de 5.39:1 y 10.41:1. También comprobó textos, estados y el borde de los campos.
- Chrome con Supabase Local y Mailpit verificó la página pública y el dictado editable, la redirección sin sesión, registro, confirmación por correo, alta de negocio con membresía `owner`, cambio de negocio activo, estado vacío, búsqueda y formulario de Clientes, saldo e historial de abonos, cierre y nuevo acceso. A 390 y 1440 px verificó navegación, foco por teclado y ausencia de desbordamiento horizontal en las tres pantallas privadas. Clientes y Adeudos también se revisaron a 320 px con el negocio visible en la cabecera móvil.
- El directorio de Clientes mantuvo los encabezados alineados y las tres acciones en una fila a 1280 y 1440 px. Se comprobó que no hay desplazamiento horizontal a 320, 390, 1024, 1280 y 1440 px.
- `node tests/supabase/local-auth.mjs` pasó con JWT locales reales en el recorrido `59810432`. Cubrió alta idempotente, perfiles, clientes, adeudos, abonos y aislamiento entre negocios. Las verificaciones usaron datos de prueba locales.
- Los hashes de `.env.local`, la configuración local, las seis migraciones y la ruta del webhook de Pey coincidieron antes y después del rediseño. Las pruebas se ejecutaron en loopback con el volumen local existente.

### Dashboard operativo · Resumen de cobranza

- Pasaron `npm run lint`, `npm run build`, `npx --no-install tsc --noEmit` y `node tests/ui/focus-contrast.mjs`.
- Chrome con Supabase Local verificó el acceso autenticado y el cambio a una sucursal vacía. Tres adeudos de dos clientes y un abono mostraron saldo pendiente de $1,025.00 MXN, dos clientes con saldo, un abono reciente y un adeudo vencido. Se comprobó el orden de los movimientos, el acceso al formulario de abono y el rechazo de un negocio ajeno.
- Una prueba del conteo con una consulta simulada confirmó que un cliente con 265 adeudos se cuenta una sola vez al cruzar el límite de una página.
- Se revisaron capturas del panel y la ausencia de desbordamiento horizontal a 320, 390, 768, 1280 y 1440 px. Los datos se crearon solo como registros ficticios en Supabase Local.
- Coincidieron los hashes de las seis migraciones, el proxy y la ruta del webhook de Pey.

### UX de Clientes y Adeudos

- Pasaron `npm run lint`, `npm run build`, `npx --no-install tsc --noEmit` y la prueba de contraste de foco, campos y estados.
- Chrome con Supabase Local comprobó el alta y edición de clientes, la búsqueda y el regreso al directorio con el filtro aplicado, el saldo en la ficha y los estados vacíos. En Adeudos comprobó los filtros de cliente y estado, el regreso desde el detalle, el alta con descripción, el registro de un abono con referencia y el paso de Parcial a Liquidado con saldo de $0.00 MXN. Ambos módulos rechazaron un negocio ajeno.
- Se revisaron los directorios y las fichas a 320, 390, 768, 1280 y 1440 px. La prueba comprobó que el contenido no se desborda horizontalmente.
- Coincidieron los hashes de las migraciones, las reglas, las consultas, las acciones de clientes y adeudos, el servidor de negocios y el proxy. Los registros usados en Chrome fueron ficticios y se crearon en Supabase Local.

### Prompt 017 · Punto de cobro universal

- Supabase CLI 3.4.0 generó y aplicó `20261129033524_punto_de_cobro_universal.sql` a `127.0.0.1:54322`. El historial local registró la séptima migración y los asesores locales devolvieron cero advertencias o errores. Coincidieron los hashes de las seis migraciones previas, el webhook de Pey y `.env.local`.
- Pasaron `npm run lint`, `npm run build`, `npx --no-install tsc --noEmit` y la prueba de contraste. Pasaron las cuatro suites SQL con rollback. La nueva prueba forzó un fallo al insertar un concepto y comprobó la reversión del adeudo y la operación, más el reintento válido como `staff`.
- La suite HTTP `473fff5c` usó JWT reales para comprobar Auth, Clientes, Adeudos y el nuevo módulo. Verificó centavos exactos, efectivo sin cliente, cambio, fiado sin recepción ni abono, reintentos concurrentes, rechazo de importes inválidos, bloqueo de escrituras directas y aislamiento entre negocios. También pasó la suite aislada del receptor de Pey con sus once casos y entregas ficticias.
- Chrome comprobó edición y eliminación de líneas, cálculo de $60.40 MXN y cambio de $39.60, revisión con foco por teclado, confirmación, comprobante e historial. El fiado de $450 MXN abrió un adeudo pendiente del cliente seleccionado. CoDi indicó integración pendiente y los folios ajenos fueron rechazados. El formulario mantuvo reflujo a 320, 390, 768, 1280 y 1440 px.
- La primera ejecución de TypeScript detectó el target sin literales BigInt y el tipo escalar de la RPC. Se corrigieron ambos. La primera prueba HTTP nueva pasó el cliente anónimo al helper equivocado y se corrigió la llamada. Las ejecuciones finales pasaron. Todos los casos usaron datos locales ficticios.

### Prompt 017.1 · VARK Motion System

- Pasaron `npm run lint`, `npm run build`, `npx --no-install tsc --noEmit` y `node tests/ui/focus-contrast.mjs`. Se comprobó la sintaxis de las suites de Auth y Pey. Las suites SQL y de integración que escriben datos quedan registradas en el Prompt 017. Para este hito la prueba visual usó copias temporales de Next.js y respuestas HTTP ficticias sin conexión a Supabase.
- Chrome comparó Dashboard y Cobros antes y después con los mismos datos a 390 y 1440 px. Se revisaron Clientes, edición y confirmación de eliminación, Adeudos, Abonos y un diálogo nativo de prueba. Se comprobó la espera en el enlace con la vista de origen visible, el indicador activo, el skeleton dentro del panel y el cierre con Escape.
- La prueba de Cobros comprobó el foco al añadir, quitar y volver a editar, el total exacto de $60.40 MXN y el cambio de $39.60 MXN. Con CPU emulada a 4× se revisaron cambios de modalidad, desplegables, procesamiento y comprobante de registro manual. Una prueba aparte con `prefers-reduced-motion` confirmó que las animaciones se desactivan y que se puede añadir y quitar conceptos. Chrome no registró errores de hidratación en los recorridos.
- La comparación inicial en Windows falló porque Webpack resolvía sus entradas de Next.js entre unidades distintas. Se reutilizaron las dependencias en una copia temporal en la misma unidad. Las comprobaciones de eventos esperaron la hidratación y el foco se activó con Tab.
- Comparación del build de producción en bytes sin compresión. JavaScript de chunks estáticos pasó de 683 196 a 698 819 bytes. CSS pasó de 36 217 a 41 506 bytes. Son totales de salida del build y no equivalen a los bytes que descarga cada ruta. El manifiesto de paquetes y su lockfile conservaron sus hashes.
- Coincidieron los hashes de las siete migraciones, las reglas, consultas y acciones de adeudos y cobros, la sesión, el proxy y el webhook de Pey.

### Prompt 017.2 · Compilación de Motion en desarrollo

- El servidor en ejecución devolvía HTTP 500 por `Can't resolve './motion.css'`. El archivo estaba en `D:\Hackathon\app\motion.css`. El cambio movió el import de `app/globals.css` a `app/layout.tsx` y el mismo proceso devolvió HTTP 200. Se conservó `.next` y se actualizó `docs/VARK_MOTION_SYSTEM.md`.
- Pasaron `npm run lint`, `npm run build`, `npx --no-install tsc --noEmit` y contraste. El servidor habitual se reinició con `npm run dev` y quedó escuchando en `127.0.0.1:3000`. Chrome comprobó la redirección de `/app`, el formulario de sesión y la transición CSS computada de 120 ms en esa instancia.
- Con una segunda instancia de Turbopack en el mismo directorio y una API ficticia de loopback, Chrome envió el formulario de sesión y verificó Dashboard, Clientes, Adeudos, Abonos y Cobros. Comprobó el escalonado, la entrada y salida de conceptos y el movimiento reducido. Las rutas y recursos necesarios cargaron sin errores de compilación o hidratación. La petición automática de favicon devolvió 404 y queda fuera del fallo de CSS. La prueba privada queda limitada a la API ficticia.

### Prompt 018 · VARK Verify

- Supabase CLI 3.4.0 aplicó `20261129041842_vark_verify.sql` exclusivamente a `127.0.0.1:54322`. El primer intento se revirtió porque la restricción de procedencia no admitía efectivo anterior. La versión corregida mantuvo esas filas y los asesores locales devolvieron cero advertencias. Se verificaron los hashes de las siete migraciones anteriores y `.env.local`.
- Pasaron lint, build, TypeScript y contraste. Pasaron las cinco suites SQL con rollback. La suite Verify comprobó solicitud pendiente, parcial de $200 MXN sobre saldo de $600 MXN, compuesto de $550 MXN, rechazo de monto, moneda, identidad, cuenta y tiempo, referencia desconocida, reintento, atomicidad y RLS. La guarda del simulador rechazó `NODE_ENV=production` aun con el flag activado.
- Pasó la suite de JWT reales de Supabase Local (ejecución `da0c2092`). Pasaron los 12 casos del receptor Pey, incluido el QR ficticio de $450 MXN firmado y conciliado, una firma inválida que dejó la solicitud pendiente y una carrera de $600 MXN entre webhook y abono manual que registró una sola recepción.
- Con `npm run dev` y Turbopack en `D:\Hackathon`, Chrome verificó Auth local, Dashboard, Clientes, Adeudos, Abonos, Cobros, historial y detalle. Un cobro de $550 MXN dejó el saldo en $375 MXN mientras estaba pendiente. Tras dos entregas concurrentes se obtuvo `confirmed` y `duplicate`, con saldo final $175 MXN. El comprobante mostró $350 MXN de venta, $200 MXN al adeudo y el identificador del evento. Se verificó el check de Motion, el rechazo de un negocio ajeno y la consola sin errores de hidratación. Se capturaron 390 y 1440 px.

### Prompt 019 · Integración real de Pey y CoDi

Entorno: este relevo trabajó en dos espacios Linux sin red de paquetes. Uno es la máquina virtual del escritorio con la carpeta montada y los `node_modules` de Windows. El otro es un contenedor con PostgreSQL 16. Ninguno llega a `127.0.0.1` de Windows, a Supabase Local, a ngrok ni a `api.pey.mx`.

- `node node_modules/typescript/bin/tsc --noEmit --incremental false`: sin errores, en la carpeta del proyecto.
- `node node_modules/eslint/bin/eslint.js --max-warnings=0 .`: sin errores ni avisos.
- `npm run test:pey` (`node --test tests/payments/pey-adapter.test.mjs`): 11 de 11. Cubre el contrato del QR con autenticación Bearer, la respuesta 201 inválida, la API key incorrecta (`400 INVALID_REQUEST`), la cuenta no habilitada, `429`, `503`, timeout, `500` y `502` sin reintento, el proveedor caído antes del envío, la validación previa y el host oficial, que la API key no aparezca en los errores, la consulta de cuenta, la separación entre simulación y pagos reales y las reglas de actualización automática.
- Las seis suites SQL pasaron en PostgreSQL 16 con un shim de `auth` y los roles de Supabase, tras aplicar las siete migraciones en orden. La suite nueva `tests/sql/pey_integration.sql` cubre la cuenta única por negocio, el piloto único, que solo el `owner` vincule, la cuenta pendiente, el actor ajeno, el tope y la vigencia, la reserva sin segunda llamada, el webhook previo al QR, la conciliación válida, la reentrega, el `transactionId` repetido y el segundo pago real (evidencia aparte, un solo ingreso). También cubre importe, cuenta, API key y pago tardío, rechazo y ambigüedad, el IDC repetido, el cobro compuesto de $350 + $200, la separación con solicitudes locales y RLS entre negocios.
- Concurrencia: dos sesiones con la misma clave de solicitud. La segunda esperó el candado y recibió `claimed=false` con el mismo `numRef`. Quedó un solo intento.
- Firma: con `standardwebhooks` del proyecto se verificó el ejemplo documentado de `codi.qr.payment_received`. Se rechazaron un cuerpo alterado, una entrega fuera de la ventana y el evento sin `codiQrId`. El parser produjo `150.00`, el IDC, la API key y la cuenta esperados.
- **No ejecutado:** `npm run build` (Next.js intentó descargar `@next/swc-linux-x64-gnu` sin red), `npm run dev`, `tests/webhooks/pey-local.mjs`, la suite de JWT locales, Chrome en localhost y ngrok, y las capturas del flujo QR. Deben ejecutarse en Windows tras `npx supabase migration up --local`.

### Prompt 019.1 · VARK Pay

- Codex en `D:\Hackathon`, con Docker 29.9.2 y Next.js 16.4.6. Supabase CLI aplicó las dos migraciones pendientes en `127.0.0.1:54322`. El historial local contiene las diez migraciones. Docker conservó el volumen y los puertos publicados siguieron en loopback.
- Se añadieron `lib/payments/presentation.ts`, `lib/payments/qr-image.ts`, `app/api/pay/status/route.ts`, `tests/payments/vark-pay.test.mjs` y la migración de presentaciones. Se actualizaron la captura y el detalle de Cobros, las consultas y acciones de pago, las opciones de clientes, el script de fixtures y las dependencias de QR.
- Pasaron las seis suites SQL sobre PostgreSQL del stack local, Auth y PostgREST con JWT reales, contraste y foco, 11 pruebas del adaptador Pey, 13 pruebas del receptor y conciliación Pey con fixtures firmados y 4 pruebas de VARK Pay. La compilación, ESLint y TypeScript pasaron en Windows.
- Chrome con Turbopack verificó QR, descarga PNG, mostrador a 390 px, cierre por Escape y regreso del foco, ausencia de datos internos en mostrador, recuperación de conexión y comprobante. También verificó teléfono con cliente, copia del enlace y texto de WhatsApp, vencimiento visible y persistido, confirmaciones con fixtures, evidencia tardía en revisión y rechazos cruzados, anónimos y con cabeceras de túnel. Las primeras pruebas de exportación dependían del selector nativo de Chrome. Se añadió descarga directa y se comprobó en el navegador. [Capturas](VARK_PAY.md#validación)
- Una comprobación adicional en Chrome verificó que la animación comienza después de conciliar y respeta movimiento reducido. El build ejecutado en modo producción inició sesión con Auth local, ocultó el formulario de simulación y rechazó el estado simulado con HTTP 404 aun con el flag local activo. Queda pendiente el selector nativo en un teléfono físico.
- Se usaron Humanizer, UI/UX Pro Max y las guías de Supabase y PostgreSQL. Pendientes la cuenta receptora y la autorización para el QR real, la correlación de push, las condiciones y conciliación de enlaces reales, y la transición periódica de solicitudes vencidas. El cierre del hito se limita a fixtures locales.

### Prompt 020 · Núcleo de VARK Intelligence

- Codex trabajó en `D:\Hackathon` sobre `main` sin commits. Añadió `app/app/inteligencia/page.tsx`, `components/intelligence/panel.tsx`, los cinco módulos de `lib/ai/`, `tests/payments/vark-intelligence.test.mjs` y `tests/sql/intelligence_context.sql`. Integró el acceso en Resumen y el menú, el cambio explícito de negocio, las consultas de clientes y adeudos, y el borrador en el formulario de Cobros.
- Aplicó `20261129194337_vark_intelligence.sql` con Supabase CLI 3.4.0 en el stack local `127.0.0.1:54322`. Se conservó el volumen. La migración añade contexto y propuestas privados, caducidad, idempotencia y lectura de ingresos por día. Las migraciones anteriores y el receptor de Pey se conservaron.
- Pasaron lint, build con Next.js 16.4.6 y Turbopack, TypeScript, las siete suites SQL, Auth y PostgREST con JWT locales y contraste. Pasaron cuatro pruebas de Intelligence con JWT locales, cuatro de VARK Pay, once del adaptador Pey y trece del receptor. Sin las variables de prueba de Supabase, pasaron tres pruebas de Intelligence y se omitió la de integración como estaba previsto.
- Chrome verificó escritorio a 1440 px y móvil a 390 px. Se comprobó el flujo de adeudo y abono con confirmación, la anáfora «Cóbrale 200», homónimos, cliente inexistente, importe ambiguo, intento de confirmar por texto, negocio ajeno, cambio de contexto y el borrador compuesto de $550. VARK Pay creó la solicitud local y Verify confirmó la evidencia ficticia y deduplicó su reentrega. Las capturas muestran el corte diario y la tarjeta. Se corrigió el desplazamiento del corte móvil para dar prioridad al total. Para la prueba se reutilizó el proceso Turbopack del proyecto en loopback tras detectar que el puerto ya estaba ocupado.
- Se usaron las guías Build Agents, Supabase, PostgreSQL, UI/UX Pro Max, Humanizer y las listas de React y verificación de Vercel. Sin proveedor comercial configurado, credenciales nuevas ni coste de inferencia. Quedan pendientes una evaluación con un modelo autorizado, la política de retención y la integración posterior de la entrada de VARK Voice. [Guía y capturas](VARK_INTELLIGENCE.md) · [Arquitectura](AI_ARCHITECTURE.md) · [Seguridad](AI_SECURITY.md) · [Herramientas](AI_TOOLS.md)

### Prompt 020.2 · VARK Model Benchmark

- Codex preparó `scripts/benchmark/` con fuente editable, dataset reproducible, adaptadores de loopback, ejecución, medición en frío y resultados en JSON y CSV. El corpus contiene 207 casos ficticios, 22 de desarrollo y 185 de evaluación. Se conservaron las respuestas individuales, 24 repeticiones por arquitectura y 48 propuestas de control para Laya.
- LM Studio usó una instancia temporal Q8_0 en GPU con 4096 tokens, paralelismo 1, temperatura 0 y cero tokens de razonamiento reportados. Laya usó el checkpoint multilingüe de CPU verificado en el OpenAPI, la implementación instalada y la respuesta de salud. Windows reportó Intel Core 5 210H. La carga temporal de Qwen se retiró y los dos servidores originales siguieron disponibles.
- A logró 76 salidas exactas y dos errores críticos. B logró 0 y 26, C logró 0 y 24, D logró 8 y 5 y E logró 34 y 0. A produjo 31 propuestas de escritura correctas entre 77 esperadas. E se abstuvo de todas. Laya registró seis falsos positivos de ocho propuestas correctas y un falso negativo de 40 propuestas alteradas en su prueba de control. [Comparación y errores individuales](VARK_MODEL_BENCHMARK.md)
- Se midieron memoria y latencias en caliente y el primer uso en frío con caché local. El lint general incluyó el entorno Python preexistente y falló en PyTorch. El código se comprobó con el mismo lint excluyendo solo `.venv-laya/**`. Se usó Humanizer en la documentación. El ejercicio usó datos ficticios y sus acciones quedaron limitadas a inferencias y mediciones locales.
- Quedó documentada la clasificación determinista de riesgo de VARK Confirm. El siguiente paso, cuando se solicite, es convertir los dos errores críticos de A en regresiones y usar un corpus independiente antes de reconsiderar un modelo para la operación diaria. [Estrategia de modelos](VARK_AI_MODEL_STRATEGY.md)

### Prompt 020.2.5 · VARK Cloud Model Benchmark

- Codex guardó las variables privadas de FreeLLMAPI en `.env.local` y verificó HTTP 200 para el catálogo autenticado de 87 entradas. El operador confirmó que las cuentas habilitadas eran gratuitas. Se reutilizó el corpus y la rúbrica de 020.2. No se encontró evidencia separada del diagnóstico 020.2.1 en el repositorio ni en los chats recientes.
- Los scripts `scripts/benchmark/cloud.mjs` y `cloud-probe.mjs` producen inventario, sondeos y resultados en JSON y CSV. El benchmark fijó IDs y verificó la ruta devuelta, con caché y compresión desactivadas. Usó solo datos ficticios.
- Qwen 3.8 27B vía Groq completó 22 casos exploratorios y 60 de evaluación tras respetar un 429. Obtuvo 25/60 exactos, cero críticos observados y 0/29 campos de importe. En los mismos casos A obtuvo 26 exactos y B obtuvo cero. GPT-OSS tuvo resultados parciales por 429 con casi dos horas de espera. Gemini y GLM presentaron rechazos o tiempos agotados. [Informe y artefactos](VARK_CLOUD_BENCHMARK.md)
- Qwen queda como candidato a nueva evaluación. Se conserva A como respaldo operacional. Para reconsiderar un modelo para escrituras, hace falta validar importes y esquemas en un corpus independiente. La integración financiera queda fuera de este hito.

### Prompt 020.2.6 · VARK OpenRouter Benchmark

- Codex agregó `scripts/benchmark/openrouter.mjs`, `openrouter-contract.mjs` y `openrouter-contract.test.mjs`. El benchmark conserva el dataset, los 60 IDs de evaluación de FreeLLMAPI y los resultados anteriores. Usa campos nulos explícitos, conversión monetaria exacta y un booleano de criticidad por fila.
- El catálogo confirmó GLM 5.3 Flash, GPT-OSS 120B, DeepSeek V4 Flash 0731 y Qwen3.8 Flash. Cada ruta se fijó desde el catálogo con fallbacks desactivados y compatibilidad obligatoria. El JSON conserva la estimación previa de cada lote y la facturación por llamada. [Resultados, costos y errores individuales](VARK_OPENROUTER_BENCHMARK.md)
- Se completaron 40 solicitudes exploratorias y 120 de evaluación. GLM obtuvo 50/60 aciertos exactos y un crítico por cambiar la modalidad de cobro. GPT-OSS obtuvo 31/60 y 13 críticos. Ambos acertaron 28/29 importes. DeepSeek y Qwen quedaron fuera de la ronda final por truncamientos. El consumo neto de la clave y de la cuenta fue USD 0.011639585. Los reportes por solicitud suman USD 0.011786525.
- Los resultados están en `scripts/benchmark/results/openrouter.json` y `openrouter.csv`. Se verificó la correspondencia de las 160 filas, los casos, los proveedores y los costos. GLM queda como candidato principal y GPT-OSS como alternativa de laboratorio. A sigue como respaldo operativo.
- Pasaron las cinco pruebas del contrato, TypeScript y lint con `.venv-laya/**` excluido. El lint general sigue fallando cuando incluye el código instalado de PyTorch. Se usó Humanizer para revisar el informe.
- La prueba usó datos ficticios y el crédito existente de OpenRouter. `.env.local` se leyó sin escribirlo. Las herramientas financieras, Supabase y el despliegue quedaron fuera de la ejecución.

### Prompt 020.3 · Integración controlada de GLM

- Codex incorporó `lib/ai/openrouter.server.mjs`, `interpretation-schema.mjs`, `risk.ts`, `scripts/benchmark/glm-shadow.mjs` y `tests/payments/vark-glm.test.mjs`. Actualizó la gramática, los contratos de contexto, las acciones, las herramientas y los tests de Intelligence. El panel sigue con el intérprete determinista. El selector mantiene deshabilitado el modo GLM y el laboratorio acepta solo casos ficticios versionados.
- Verificó `tenstorrent/fp8` y el límite acumulado de USD 1 en la clave. Diez inferencias costaron USD 0.000621425. Siete salidas pasaron el contrato y cinco fueron exactas frente a las etiquetas históricas. Los tres rechazos constan en la evidencia. Se añadieron las cuatro variables de VARK a `.env.local` sin cambiar las credenciales. [Integración](VARK_GLM_INTEGRATION.md) · [Costos](VARK_AI_COST_CONTROL.md)
- Aplicó `20261130003442_ai_supersede_proposals.sql` únicamente en Supabase Local. Volumen preservado. Pasaron la invalidación SQL con rollback, cuatro pruebas de Intelligence con JWT reales, siete de GLM, cinco del contrato de benchmark, build, TypeScript y lint con exclusión de `.venv-laya/**`. Se consultaron las guías Build Agents, Supabase y PostgreSQL, y se usó Humanizer para el informe.
- Se agregó a `.env.local` la variable administrativa de Supabase Local que faltaba para emitir tarjetas. La comprobación de Auth se limitó a loopback. Se conservaron los valores existentes y el archivo sigue excluido de Git.
- Queda pendiente una evaluación independiente y la revisión de privacidad aplicable al endpoint antes de autorizar GLM para usuarios. No hubo cobros ni cambios en Supabase remoto.

### Prompt 020.4 · Optimización y evaluación independiente de GLM

- Codex añadió perfiles de optimización y un runner en `scripts/benchmark/`, con corpus, manifiesto, pruebas y resultados. Ajustó el adaptador shadow para evaluar perfiles con reservas por solicitud, cadencia limitada y recuperación de 429. El corpus consta de 150 casos congelados y se compararon ambos perfiles en los mismos 50 casos de referencia.
- El perfil candidato alcanzó 119/150 exactos, 122/150 intenciones admitidas, 58/71 importes exactos y 75/104 de cobertura legítima. Registró 29 críticos de la rúbrica y P95 de 1.96 s. El costo reconciliado fue USD 0.017294325. Se verificó la presencia de la ruta de Tenstorrent en el catálogo ZDR y se documentaron las condiciones de los tres proveedores. [Benchmark, privacidad y evidencia](VARK_GLM_OPTIMIZATION.md)
- Añadió las exclusiones de entornos virtuales a `.gitignore` y `eslint.config.mjs`. Pasaron lint sin argumentos, TypeScript, build y 16 pruebas. Se usaron Build Agents y Humanizer. No se cambió el modo de la aplicación y las pruebas se limitaron a datos ficticios.

### Prompt 020.4.1 · VARK Action Engine

- Codex añadió `semantic-interpreter.mjs`, `action-engine.mjs`, `financial-validator.mjs` y los contratos para voz en `lib/ai/contracts.ts`. Preparó fixtures, pruebas, un corpus de 100 casos y el runner de comparación en `scripts/benchmark/`. GLM y el motor quedan en shadow, aislados de las escrituras de negocio y de la interfaz.
- Pasaron 29 regresiones históricas. En los 100 casos independientes, C obtuvo 89 intenciones semánticas correctas, 44/52 importes, 27/42 conceptos, 59/74 de cobertura y siete críticos admitidos. P95 fue 1.96 s. El gasto total conciliado fue USD 0.011897815.
- Corrigió el reconocimiento del adeudo nombrado seguido de puntuación. El reprocesamiento sin inferencia de esos mismos 100 casos dejó cero críticos y 66/74 de cobertura. La corrida congelada se preservó junto con el código medido. La comprobación posterior queda fuera de las métricas independientes.
- Pasaron lint, build, TypeScript y 54 pruebas, incluidas las de aislamiento con JWT en Supabase Local. Se usaron Build Agents y Humanizer. [Arquitectura, regresiones y resultados](VARK_ACTION_ENGINE.md)

### Prompt 020.4.2 · Validación independiente del Action Engine

- Claude auditó la versión corregida sin ejecutar inferencia. Entorno: dos espacios Linux sin salida a internet, uno en la máquina virtual del escritorio y otro en la nube, ninguno con acceso a `openrouter.ai`, a Supabase Local ni a los procesos de Windows. La clave y la configuración del laboratorio sí están en `.env.local`, así que la corrida con GLM solo requiere ejecutarse en Windows.
- Congeló `action-independent-2.json` con 150 instrucciones inéditas y `action-independent-2.lock.json` con el hash del corpus y de quince archivos de código. Añadió `independent2.mjs` con la auditoría de etiquetas, `action-eval2.mjs` con los modos determinista, ideal, hostil y GLM, y `action-engine2.test.mjs` con diez pruebas.
- Resultados con intérprete ideal: 140/150 planes exactos, 86/92 de cobertura, 92/92 importes admitidos y 77/77 conceptos admitidos correctos, cero críticos, P95 del motor de 0.354 ms. Con 900 envolventes hostiles: cero fallas de evidencia, cero propuestas sobre lecturas, pausas y bloqueos, y una propuesta sobre una instrucción que debía aclararse.
- Pasaron las siete suites anteriores y la nueva: 77 aserciones en total, incluidas las 54 citadas en 020.4.1 y las 29 regresiones históricas. No se ejecutaron `npm run lint`, `npm run build` ni `npx tsc --noEmit` porque el entorno no tenía los módulos de Next.js disponibles para compilar; deben ejecutarse en Windows.
- Siete defectos de extracción documentados por caso, todos con degradación segura. No se modificó el motor: la corrección queda para el siguiente hito para no alterar el artefacto medido.

### Prompts 020.6 y 020.1 · VARK Confirm y VARK Voice

- Entorno: máquina virtual Linux del escritorio con la carpeta montada y un contenedor con PostgreSQL 16, ambos sin internet. No alcanzan Supabase Local, Cartesia, OpenRouter ni Chrome en Windows.
- Pasaron 97 pruebas de Node en 10 archivos: las 77 anteriores, 7 regresiones de 020.4.2 y 13 de voz y Confirm. Pasaron las nueve suites SQL, incluidas `vark_confirm.sql` y `vark_voice_usage.sql`, tras aplicar las catorce migraciones en orden. TypeScript y `eslint --max-warnings=0 .` sin errores.
- **No ejecutado:** `npm run build`, `npm run dev`, Chrome en móvil y escritorio, la suite JWT de Intelligence con Supabase Local, llamadas reales a Cartesia y capturas. Las dos migraciones nuevas no se aplicaron a Supabase Local.
- `tsconfig.json` ahora permite importar archivos `.ts` con extensión, para que los módulos puros de voz se prueben con Node.

## 13. Variables de entorno

| Variable | Estado local |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `.env.local` apunta a `http://127.0.0.1:54321`, la API de Supabase Local. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Coincide con la clave pública que devuelve el estado del stack local y fue aceptada por el endpoint de salud de Auth. |
| `PEY_WEBHOOK_SECRET` | Secreto de firma del webhook, reservado al servidor. Las pruebas generaron uno ficticio. |
| `OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL`, `VARK_AI_PROVIDER`, `VARK_AI_MODEL`, `VARK_AI_MODE`, `VARK_AI_MONTHLY_BUDGET_USD` | Presentes en `.env.local` de Windows. El Prompt 020.4.2 no las usó: sus entornos no alcanzan OpenRouter. |
| `VARK_VOICE_ENABLED`, `CARTESIA_API_KEY`, `CARTESIA_STT_MODEL`, `CARTESIA_TTS_MODEL`, `CARTESIA_LANGUAGE`, `CARTESIA_VOICE_ID`, `VARK_VOICE_CREDIT_BUDGET` | VARK Voice está activo en `.env.local`. Voz Fernanda en español con Sonic 3.6, reconocedor Ink-2 y presupuesto local de 1 000 créditos. [VARK Voice](VARK_VOICE.md) |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave administrativa del proyecto Supabase del mismo entorno, reservada al servidor. La suite la inyectó desde el stack local. |

| `PAYMENT_PROVIDER`, `PEY_LIVE_PAYMENTS_ENABLED` | Ausentes: pagos reales apagados. |
| `PEY_API_KEY`, `PEY_API_KEY_ID`, `PEY_BANK_ACCOUNT_ID`, `PEY_PILOT_BUSINESS_ID` | Ausentes. Se requieren para la primera prueba bancaria. [Configuración](PEY_INTEGRATION.md#configuración) |
| `VARK_DEV_TUNNEL_HOST` | Ausente: Next.js no acepta orígenes de ngrok hasta definir un dominio. |
| `OPENROUTER_API_KEY`, `OPENROUTER_BASE_URL` | Disponibles para el benchmark de servidor. OpenRouter autenticó la clave y respondió a la consulta de saldo. |

`.env.example` conserva ejemplos ficticios. La prueba de dictado sigue funcionando sin conexión a Supabase. [Guía de Supabase para Next.js](https://supabase.com/docs/guides/getting-started/quickstarts/nextjs)

## 14. Dependencias instaladas

Entorno verificado en Windows con Node.js `24.21.0`, npm `11.19.0` y Git `2.56.0.windows.4`. El árbol reproducible se registra en `package-lock.json`.

| Tipo | Versiones resueltas |
| --- | --- |
| Aplicación | `next` 16.4.6, `react` y `react-dom` 19.3.1 |
| Supabase | `@supabase/supabase-js` 2.119.2 y `@supabase/ssr` 0.12.7 |
| Webhooks | `standardwebhooks` 1.3.0 |
| Estilos | `tailwindcss` y `@tailwindcss/postcss` 4.3.5 |
| Herramientas | `typescript` 5.9.3, `eslint` 9.39.5, `eslint-config-next` 16.4.6 |
| Tipos | `@types/node` 24.19.4, `@types/react` 19.3.3, `@types/react-dom` 19.3.0, `@types/dom-speech-recognition` 0.0.7 |

## 15. Skills utilizadas y disponibilidad

- **Humanizer**. Disponible en `C:/Users/adria/.agents/skills/humanizer/SKILL.md`. Se aplicó al revisar los textos de la interfaz, los mensajes de error y esta documentación.
- **UI/UX Pro Max (Design UX/UI)**. Disponible en `C:/Users/adria/.codex/skills/ui-ux-pro-max/SKILL.md`. Se ejecutaron la consulta de sistema de diseño, la de estados anunciados y la guía para Next.js. Se aplicaron la jerarquía de una sola acción, el foco visible, el contraste, las áreas táctiles y el componente cliente acotado. La dirección visual sigue el maestro v3.
- **Supabase**. Disponible en `C:/Users/adria/.codex/plugins/cache/openai-curated-remote/supabase/1.0.0/skills/supabase/SKILL.md`. Se consultaron el changelog y las guías oficiales de MCP, claves y configuración con Next.js. También se usaron Plugin Management para confirmar que el plugin está activo y Computer Use para intentar abrir el Dashboard.
- Para la integración con App Router se reutilizó la skill de Supabase y se verificó la documentación de clientes SSR y la convención `proxy.ts` de Next.js 16.
- Para el rediseño se usó **UI/UX Pro Max** en la jerarquía, densidad, listas adaptables y accesibilidad, y **Humanizer** para los títulos, controles, alertas y estados vacíos en español de México.
- El dashboard operativo aplicó esas dos skills y consultó la guía de **Supabase** para las lecturas con filtros, conteos y paginación.
- Clientes y Adeudos aplicaron **UI/UX Pro Max** para el reflujo, la jerarquía del saldo y las áreas táctiles, y **Humanizer** para etiquetas, filtros y estados vacíos.
- El Punto de cobro usó **Supabase** y **Supabase Postgres Best Practices** para la RPC, los permisos, los índices y la comprobación local. **UI/UX Pro Max** y **Humanizer** guiaron la captura táctil, el total visible y las etiquetas de confirmación.
- El sistema de movimiento aplicó **UI/UX Pro Max** para duraciones, foco y movimiento reducido, **React Best Practices** para limitar los cambios a la vista y **Humanizer** para las etiquetas de estado.
- En el Prompt 003 se aplicaron **Supabase** y **Supabase Postgres Best Practices**. Se consultaron las guías de RLS, privilegios e índices de claves foráneas, además de las referencias vigentes de Auth y la CLI.
- En el Prompt 004 se reutilizaron ambas skills para revisar RLS, privilegios explícitos, índices y restricciones referenciales.
- En el Prompt 005 se aplicaron a la RPC con `SECURITY DEFINER`, sus permisos y la clave foránea diferida.
- En el Prompt 006 se aplicaron a la configuración local y a la revisión de migraciones, catálogo, privilegios y RLS con el stack real.
- En el Prompt 007 se reutilizó **Supabase** para contrastar la ayuda de la CLI 3.4.0 y su esquema con la guía de red y la prueba en Docker Desktop.
- En Intelligence 2.2 se aplicó **Humanizer** a las nuevas aclaraciones del asistente y a esta documentación. No hubo cambios de interfaz visual, así que no se usaron las skills de diseño.

## 16. Siguiente paso

En Windows, completar el recorrido de VARK Voice en Chrome de escritorio y móvil. Usar un negocio ficticio, activar **Hablar** durante una respuesta, dictar en ambos modos y revisar que se reproduzca el audio al enviar el texto editado. Validar un cobro compuesto ficticio hasta VARK Confirm y cancelar. Las migraciones de Confirm y voz ya están registradas en Supabase Local. Queda pendiente investigar el fallo del proceso hijo de PostCSS en el build con Turbopack. También quedan pendientes «y abona», nombres de adeudo con cláusula o paréntesis y nombres mal transcritos. GLM sigue en shadow. [VARK Voice](VARK_VOICE.md)

Del Prompt 020.4.2, en Windows y en este orden: ejecutar la ronda con GLM sobre el corpus congelado con `node --env-file=.env.local scripts/benchmark/action-eval2.mjs --run` y exportarla con `--export live`; el cargo esperado es de unos USD 0.0059 y la reserva por lote de USD 0.013793. Después corregir los siete defectos de extracción documentados y volver a validar en un corpus nuevo. Ejecutar también `npm run lint`, `npm run build` y `npx --no-install tsc --noEmit`, que esta sesión no pudo correr. No habilitar GLM para usuarios reales. [Validación independiente](VARK_ACTION_ENGINE.md#validación-independiente--prompt-0242)

Conservar el intérprete determinista en el panel. GLM y Action Engine siguen en shadow. La corrección de adeudos nombrados requiere otra evaluación inédita. Queda pendiente mejorar la cobertura, la intención y los importes admitidos y confirmar las condiciones de privacidad de la ruta para datos reales. Se mantienen las tarjetas y VARK Verify. [VARK Action Engine](VARK_ACTION_ENGINE.md) · [Diseño de VARK Confirm](VARK_AI_MODEL_STRATEGY.md)

El recorrido de prueba de VARK Pay está documentado y listo para revisar en Supabase Local. Para una futura activación de QR, verificar la cuenta receptora con una consulta de solo lectura y obtener autorización expresa para la primera operación. Siguen pendientes la consulta de transacciones ambiguas y el proceso de expiración periódica. [VARK Pay](VARK_PAY.md) · [Procedimiento de Pey](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

Para publicar el receptor, aplicar la migración en el entorno autorizado y desplegar Next.js con HTTPS en `/api/webhooks/pey`. Configurar la URL y la clave administrativa de Supabase en el servidor de ese entorno. Registrar la URL en la sección Desarrollador de Pey para la API key correspondiente, guardar `PEY_WEBHOOK_SECRET` en el hosting y comprobar la entrega y el acuse en **Webhook Logs**. El proxy de entrada debe reenviar el POST con sus bytes y encabezados originales. [Configuración de Pey](https://docs.pey.mx/docs/tutorials/getting-started/set-up-webhooks/) · [Historial de entregas](https://docs.pey.mx/docs/webhooks/introduction/#historial-de-entregas-de-webhooks)

El siguiente hito de producto debe asociar transacciones pendientes con el negocio y el adeudo mediante evidencia verificada, con controles de conciliación e idempotencia.

Para el siguiente hito visual, revisar los recorridos con lector de pantalla y con un volumen de fichas representativo de un comercio. Validar el lenguaje de los estados y de las acciones rápidas con usuarios del producto.

En Clientes y Adeudos, revisar la lectura de filtros y secciones plegables con lector de pantalla y recorrer un directorio paginado con un historial largo de abonos.

Para VARK Verify, diseñar la correlación entre folio interno, solicitud CoDi e identificador de transacción de Pey. Validar la recepción confirmada en el entorno autorizado antes de habilitar la modalidad. [Preparación](VARK_CHECKOUT.md#preparación-para-vark-verify-y-vark-voice)

El emisor Pey, el mapeo autorizado de cuentas por negocio y el proceso periódico de expiración quedan pendientes. El contrato push requiere una alternativa de correlación validada. [VARK Verify](VARK_VERIFY.md)

Para el movimiento, comprobar la apertura y cierre nativos en Safari y Firefox y probar con un lector de pantalla y un teléfono de gama media. Integrar las variantes del proveedor y del asistente cuando estén disponibles sus estados reales. [VARK Motion System](VARK_MOTION_SYSTEM.md)

Para la demo del panel, preparar un negocio con dos clientes, un adeudo vencido, otro por vencer y un abono parcial. Ensayar el recorrido en el dispositivo de presentación. Si la demo incluye iniciar cobro, completar primero la solicitud CoDi y la confirmación verificable con Pey en un entorno autorizado.

## 17. Última IA

Codex completó la auditoría integral de interfaz y rendimiento. Ajustó la captura, los borradores y el foco de Intelligence, la navegación estrecha, la jerarquía de Resumen y la página de recurso no disponible. La aplicación se comprobó con cuentas ficticias en Supabase Local y el build de Webpack. [Auditoría y evidencias](../AUDIT.md)

Codex implementó y verificó VARK Acuerdos en el Prompt 021. Antes instaló Impeccable, Taste y Emil Design Engineering, adaptó su uso a VARK y auditó `/app/inteligencia`. En el Prompt 020.6.2 corrigió el envío sin voz y verificó Sonic, Ink-2, la demo ficticia con GLM y VARK Confirm. El dictado de extremo a extremo en Chrome sigue pendiente. Claude (Opus 5.5) entregó los Prompts 020.6 y 020.1 con VARK Confirm, cinco correcciones de 020.4.2 y las primeras pruebas de voz con mocks.

Claude (Opus 5) trabajó el Prompt 020.4.2 desde entornos Linux sin red. Preparó y congeló el corpus independiente de 150 casos, midió el motor con intérpretes ideal y hostiles, comprobó las garantías de evidencia, escritura y autorización, y documentó los defectos. Dejó pendiente la ronda de inferencia con GLM y no modificó el motor.

Antes, Codex trabajó el Prompt 020.4.1 en Windows. Separó la interpretación de GLM, la construcción de acciones y la validación. Dejó la evaluación A/B/C, el diagnóstico posterior y los contratos de voz. El panel sigue con su flujo determinista.

Claude (Opus 5.5) trabajó VARK Intelligence 2.2 y 2.3 el 5 de diciembre de 2026 en `D:\Hackathon`. La sección [Intelligence 2.3](#2026-12-05--claude--vark-intelligence-23) tiene el estado más reciente. La sección [Intelligence 2.2](#2026-12-05--claude--vark-intelligence-22) registra lo hecho, lo verificado y lo pendiente.

## 18. Última actualización

5 de diciembre de 2026, 13:55, hora de Ciudad de México.

## Anexo de auditoría multiempresa

Alcance del Prompt 004. Revisión del código de la aplicación, el [diseño](DISENO_DATOS_MULTIEMPRESA.md), la [migración](../supabase/migrations/20261128002908_multiempresa_rls.sql) y la [suite SQL](../tests/sql/multiempresa_aislamiento.sql). La configuración de permisos automáticos desactivados se tomó del estado reportado por el usuario.

Registro histórico. Los resultados posteriores de los prompts 005 y 006 aparecen en [Pruebas ejecutadas](#12-pruebas-ejecutadas) y en el [diseño actualizado](DISENO_DATOS_MULTIEMPRESA.md).

### Críticos

Ninguno identificado en el SQL revisado para las operaciones de `anon` y `authenticated`. La configuración efectiva de `main` queda fuera de la evidencia de esta auditoría.

### Importantes

1. **Alta e incorporación de miembros pendientes.** El código carece de una ruta, RPC o trigger que cree el negocio y su primera membresía. Las únicas inserciones encontradas están en la preparación privilegiada de pruebas y se revierten. Un usuario de la API, incluso con rol de negocio `owner`, carece de permiso para insertar negocios o escribir membresías. Para el MVP, se recomienda una operación administrativa de servidor con autorización explícita. Debe verificar la cuenta creadora, insertar el negocio y su membresía con rol fijo `owner` y confirmar ambas filas en una sola transacción. Si falla la segunda inserción, la primera se revierte. Para incorporar miembros, usar una operación separada que valide actor, negocio, usuario de destino y rol, y reservar los cambios de `owner` para un flujo explícito. Mantener las escrituras fuera de los permisos generales de `authenticated` y usar un rol administrativo de alcance limitado.
2. **El esquema permite negocios sin `owner`.** `created_by` acredita autoría y la política exige una membresía efectiva para entrar. El esquema admite un negocio con cero propietarios o con varios. El test donde A creó el negocio B y B tiene la membresía `owner` confirma la independencia entre autoría y acceso. Una baja de una cuenta `owner` que no sea creadora puede borrar su membresía en cascada y dejar el negocio sin propietario. Acordar si se admiten varios propietarios. Para conservar al menos uno, comprobar el invariante al crear, bajar, degradar o transferir membresías y al programar bajas de cuentas. Serializar los cambios administrativos por negocio para que dos bajas simultáneas preserven la condición.
3. **Validación de la Data API pendiente.** Con un stack local desechable, probar peticiones PostgREST con JWT reales para los roles y operaciones de la matriz. Verificar el esquema expuesto y el `USAGE` efectivo de `authenticated` en `public`. Antes de pedir aprobación para `main`, comprobar en modo lectura la versión de PostgreSQL, el historial, posibles colisiones y los permisos efectivos, incluidos los heredados. [Seguridad de la Data API](https://supabase.com/docs/guides/api/securing-your-api)

### Menores

- Extender la cobertura en una etapa autorizada con `DELETE` denegado en las tres tablas, actualización de columnas fuera de los `GRANT`, y los efectos `RESTRICT` y `CASCADE`. Añadir casos de fallo y reversión del alta y de baja del último `owner` cuando estén implementadas esas operaciones.
- Distinguir el rol PostgreSQL `anon` de una cuenta de Supabase Auth con inicio anónimo, que emplea `authenticated`. Si se habilitan esos inicios y el producto debe excluirlos de la API, verificar el control usando el claim firmado `is_anonymous` y evitar que se les asignen membresías. [RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)

### Correctos

| Tabla | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
| --- | --- | --- | --- | --- |
| `profiles` | Solo el perfil con `id = auth.uid()`. | Solo `id` y `full_name`, con `WITH CHECK` sobre el ID propio. | Solo `full_name` del perfil propio. `USING` y `WITH CHECK` verifican el ID. | Sin permiso ni política. |
| `businesses` | Solo negocios con una membresía propia. | Sin permiso ni política. | Solo `name` y solo con membresía `owner` o `admin`. Ambos predicados verifican la membresía. | Sin permiso ni política. |
| `business_members` | Solo filas con `user_id = auth.uid()`. | Sin permiso ni política. | Sin permiso ni política. | Sin permiso ni política. |

La matriz corresponde a `authenticated`. Las tres tablas habilitan RLS. Los `GRANT` explícitos habilitan operaciones y columnas. RLS restringe las filas. Se revocan los privilegios directos para `PUBLIC`, `anon` y `service_role`, y se ajustan los de `authenticated` a la matriz. La función `SECURITY INVOKER` actualiza marcas de tiempo y queda sin permiso de ejecución directa desde los roles de API. La dependencia de `businesses` hacia `business_members` termina ahí. Ninguna política consulta `user_metadata` ni confía en IDs entregados por el solicitante como prueba de pertenencia.

Las cuatro claves foráneas enlazan perfiles, creadores y miembros con `auth.users`, y también miembros con negocios. `profiles.id`, `businesses.created_by`, el índice de `business_members.user_id` y el índice único que empieza por `business_id` cubren sus búsquedas. La restricción única impide repetir un usuario en un negocio. El catálogo admite `owner`, `admin` y `staff`. La baja de una cuenta elimina su perfil y membresías por cascada, salvo cuando `businesses.created_by` bloquea la baja mediante `RESTRICT`. La eliminación administrativa de un negocio borra sus membresías por cascada. [Restricciones de PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html)

### Evidencia por entorno

| Entorno | Evidencia disponible |
| --- | --- |
| PostgreSQL en memoria | El Prompt 003 ejecutó la migración y los cinco grupos de pruebas en PostgreSQL 19.0 con PGlite. El contexto JWT y `auth.uid()` eran simulados. El Prompt 004 revisó el código y esos resultados. |
| Supabase local | Pruebas de integración con Auth y PostgREST pendientes. |
| Supabase remoto | Pruebas de esta migración pendientes. La única evidencia anterior es el HTTP `200` del endpoint de salud de Auth. |

Conclusión. Lista para revisión. La recomendación de aplicación remota se mantiene pendiente del acuerdo sobre el alta y el último propietario, las pruebas con Supabase local y la inspección de `main` en modo de lectura.

## Anexo histórico de autenticación · Prompt 010

La investigación del Prompt 011 comprobó que `type=email` funciona con la plantilla de registro. Sus resultados y cambios reemplazan el diagnóstico y las indicaciones de esta sección. [Verificación del Prompt 011](#prompt-011--confirmación-y-recuperación-por-correo)

### Estado actual (PostKim i)
Se ha implementado la autenticación completa con los siguientes componentes:

#### Archivos creados
- `app/registro/RegisterForm.tsx` - Formulario de registro con validación
- `app/iniciar-sesion/LoginForm.tsx` - Formulario de login con redirección
- `app/recuperar-contrasena/PasswordResetForm.tsx` - Formulario de recuperación
- `app/actualizar-contrasena/UpdatePasswordClient.tsx` - Actualización de contraseña
- `app/auth/confirm/ConfirmClient.tsx` - Callback de confirmación de email
- `lib/auth/form-state.ts` - Tipos de estado del formulario
- `lib/auth/redirects.ts` - Función de validación de redirecciones
- `lib/auth/actions.ts` - Acciones server de autenticación (register, login, reset, updatePassword, signOut)
- `app/*/metadata.ts` - Metadatos SEO para cada página

#### Archivos modificados
- `proxy.ts` - Actualizado para manejar rutas públicas y redirecciones de login
- `app/registro/page.tsx`, `app/iniciar-sesion/page.tsx`, `app/recuperar-contrasena/page.tsx` - Estructura con Suspense
- `app/auth/confirm/page.tsx`, `app/actualizar-contrasena/page.tsx` - Estructura con Suspense y metadata separado
- `app/globals.css` - Colores de error y éxito agregados

#### Rutas disponibles
- `/registro` - Registro de usuarios (público)
- `/iniciar-sesion` - Login con redirección a `next` o `/app` (público)
- `/recuperar-contrasena` - Solicitud de enlace de recuperación (público)
- `/actualizar-contrasena` - Actualización de contraseña con token (público)
- `/auth/confirm` - Callback de confirmación de email (público)
- `/app` - Panel principal (requiere autenticación)
- `/` - Página principal (público)

#### Verificaciones realizadas
- ✅ Compilación (`npm run build`) sin errores
- ✅ Lint (`npm run lint`) sin errores ni advertencias
- ✅ TypeScript sin errores de tipo

#### Próximos pasos
- Verificar que la autenticación funciona correctamente con Supabase Local
- Probar flujos completos de registro, login, logout y recuperación

#### Estado verificable
- ✅ Build: `npm run build` pasa sin errores
- ✅ Lint: `npm run lint` pasa sin errores ni advertencias
- ✅ TypeScript: Sin errores de tipo
- ✅ Middleware eliminado: `./proxy.ts` es el único middleware
- ✅ Plantillas de correo: `confirmation.html` y `recovery.html` en raíz del proyecto
- ✅ Metadatos SEO: Separados en archivos `metadata.ts` para cada página de auth

#### Corrección de confirmación de correo (Prompt 010 - Problema resuelto)

**Problema:** Al pulsar el enlace de confirmación en `/auth/confirm`, la app se quedaba en "Verificando tu correo..." indefinidamente.

**Causa raíz 1:** En `ConfirmClient.tsx`, el método `verifyOtp()` se llamaba siempre con `type="email"`, pero **Supabase Auth usa `type="signup"` para confirmaciones de registro**, no `type="email"`.

**Causa raíz 2:** Las plantillas de correo (`confirmation.html`) usaban `type=email` en la URL, pero Supabase genera tokens internamente marcados como `type=signup` para confirmaciones de registro.

**Solución implementada:**
1. Modificado `app/auth/confirm/ConfirmClient.tsx`:
   - Detecta dinámicamente el tipo de OTP: `signup` o `email`
   - Si la verificación con `email` falla y el tipo original no era `signup`, reintenta con `signup`
   - Agregado timeout de 10 segundos para evitar estado de carga infinito
   - Mensaje de error claro al usuario si falla
   - Limpieza del timeout en el cleanup del useEffect

2. Actualizada plantilla de confirmación:
   - `confirmation.html` (raíz): cambiado `type=email` a `type=signup`
   - `supabase/templates/confirmation.html`: cambiado `type=email` a `type=signup`

**Archivos modificados:**
- `app/auth/confirm/ConfirmClient.tsx`
- `confirmation.html`
- `supabase/templates/confirmation.html`

**Verificaciones:**
- ✅ Build y lint pasan sin errores
- ✅ Plantillas actualizadas correctamente

### Prompt 018.1 · VARK Verify Refinamiento visual y experiencia de usuario

**Objetivo:** Pulir la experiencia visual de VARK Verify sin agregar funcionalidades nuevas. Mejorar claridad, presentación y usabilidad.

#### Problemas identificados

1. **Bug en línea 75**: `VerifyReceipt` siempre mostraba "Expira el {fecha}" sin diferenciar estados. El componente no usaba `confirmed_at` para mostrar la fecha real de confirmación.

2. **Referencia de pago**: La referencia UUID ocupaba múltiples líneas con `break-all` hardcoded, sin botón de copia ni feedback visual.

3. **Jerarquía visual en escritorio**: Los labels en el `dl` estaban sin color, el título no tenía `tracking-tight`, y la referencia se mostraba sin botón interactivo.

4. **Microinteracciones**: Los botones pequeños no tenían transición de escala en estado activo.

#### Soluciones implementadas

1. **Función `formatPaymentDate(request)`**: Nueva función pura que muestra la fecha correcta según el estado:
   - `pendiente`: "Expira el {fecha_expires_at}"
   - `confirmado`: "Confirmado el {fecha_confirmado}"
   - `fallido`: "Fallido el {fecha_confirmado}"
   - `expirado`: "Expirado el {fecha_expires_at}"
   - Otros estados: devuelve null (la fecha se maneja por estado)

2. **Componente `CopyReference`**: Nuevo componente con:
   - Presentación compacta: `<code>` con `break-all` responsive y `md:break-all`
   - Botón "Copiar" con icono SVG (copia/pegado)
   - Feedback temporal "Copiado" después de 2 segundos
   - Uso de `navigator.clipboard.writeText()` con manejo de errores

3. **Mejoras en `VerifyReceipt`**:
   - Referencia integrada con botón de copia en el header
   - Título con `tracking-tight` para mejor legibilidad
   - Labels en `dl` con `text-muted` para jerarquía clara
   - Importes con `tabular-nums` para alineación consistente

4. **Clases CSS nuevas en `globals.css`**:
   - `ui-button-xs-ghost`: botón extra pequeño para referencia
   - `ui-button-xs-secondary`, `ui-button-xs-primary`, `ui-button-xs-danger`
   - Transiciones `:disabled` con cursor wait

5. **Microinteracción en `motion.css`**:
   - `ui-button-xs-ghost:active` con `scale: 0.98` en `prefers-reduced-motion: no-preference`
   - Respeta el sistema VARK Motion existente

#### Archivos modificados

| Archivo | Cambios |
|---------|---------|
| `components/checkout/verify-records.tsx` | Agregado `"use client"`, nuevo componente `CopyReference`, función `formatPaymentDate`, actualización de `VerifyHistory` y `VerifyReceipt` |
| `app/globals.css` | Nuevas clases `ui-button-xs-*` para botones pequeños |
| `app/motion.css` | Transición de escala para botones pequeños |
| `docs/CHANGELOG.md` | Registro de cambios actualizado |

#### Validaciones ejecutadas

```bash
npm run lint          # ✅ Sin errores ni advertencias
npx tsc --noEmit      # ✅ TypeScript válido
npm run build         # ✅ Producción compilada correctamente
```

#### Pruebas manuales recomendadas

1. Estado "Pendiente": Verificar que muestra "Expira el {fecha}"
2. Estado "Confirmado local": Verificar que muestra "Confirmado el {fecha}"
3. Estado "Confirmado Pey": Verificar fecha real de confirmación
4. Estado "Fallido": Verificar que muestra "Fallido el {fecha}"
5. Estado "Expirado": Verificar que muestra "Expirado el {fecha}"
6. Botón copiar: Verificar que funciona en móvil y escritorio
7. Vista responsive: Verificar que no hay desbordamientos

#### Restricciones respetadas

- ❌ No se modificó lógica financiera (cálculos, saldos, abonos)
- ❌ No se modificó máquina de estados
- ❌ No se modificó integración Pey
- ❌ No se modificó verificación firmas
- ❌ No se modificó idempotencia
- ❌ No se modificó RLS ni migraciones

### Problem: Registration fails via ngrok tunnel

**Symptoms observed:**
- When accessing the app through an ngrok tunnel (e.g., `https://*.ngrok-free.app`)
- Clicking "Crear cuenta" (Create account) appears to do nothing
- No email sent to Mailpit
- No feedback in UI
- Console shows CORS/CSRF errors

**Root Cause Analysis:**

1. **Next.js Server Actions Security:** Next.js 16.4.6 implements CSRF protection for Server Actions by comparing the `Origin` header with the server's `Host` header.

2. **ngrok mismatch:** When using ngrok:
   - Browser sends: `Origin: https://*.ngrok-free.app`
   - Server responds with: `Host: localhost:3000`
   - These don't match → request is rejected

3. **Two configurations needed:**
   - `allowedDevOrigins`: Allows the dev server to serve static assets and endpoints from ngrok origins
   - `experimental.serverActions.allowedOrigins`: Allows Server Actions to accept requests from ngrok origins

**Solution Applied:**

Updated `next.config.ts` with:

```typescript
allowedDevOrigins: [
  "*.ngrok-free.app",
  "*.ngrok.io",
  "*.ngrok.com",
],
experimental: {
  serverActions: {
    allowedOrigins: [
      "*.ngrok-free.app",
      "*.ngrok.io",
      "*.ngrok.com",
    ],
  },
},
```

**Files Modified:**
| Archivo | Cambios |
|---------|---------|
| `next.config.ts` | Agregadas configuraciones `allowedDevOrigins` y `experimental.serverActions.allowedOrigins` para ngrok |

**Security Considerations:**

- ✅ No se expusieron puertos de Supabase a internet
- ✅ No se modificaron políticas RLS
- ✅ No se ejecutaron migraciones ni `db reset`
- ✅ No se modificó el proyecto Supabase remoto
- ✅ No se expusieron claves privadas
- ✅ La protección CSRF sigue activa para otros orígenes
- ✅ Configuración separada de desarrollo y producción

**Configuration Notes:**

According to Next.js documentation for Server Actions:
- `allowedOrigins` matches against the `host` from the `Origin` header (hostname + port)
- Wildcards: `*` = exactly one label, `**` = one or more labels (only at start of pattern)
- The check runs in both development and production
- For deployed apps, the tunnel hostname must be added to `allowedOrigins`
- `allowedDevOrigins` is for dev server assets/endpoints
- `serverActions.allowedOrigins` is for Action invocations specifically

**Testing Required:**

1. Start ngrok: `ngrok http 3000`
2. Access the ngrok URL
3. Test registration flow:
   - ✅ Submit event executes
   - ✅ `registerAction` runs
   - ✅ Supabase Auth receives request
   - ✅ Email arrives in Mailpit
   - ✅ Email confirmation works
   - ✅ Session created
   - ✅ Access to `/app` succeeds
   - ✅ Error messages visible when registration fails
   - ✅ Double-click protection prevents duplicate registration

**Production Note:**

For production deployments:
- Add the production domain to `serverActions.allowedOrigins`
- `allowedDevOrigins` is only used in development mode
- Consider using environment variable for dynamic allowed origins

## Configuración para desarrollo remoto con ngrok

> **Sustituido en el Prompt 019.** Los comodines `*.ngrok-free.app`, `*.ngrok.io` y `*.ngrok.com` se retiraron de `next.config.ts`. Ahora se acepta un único dominio definido en `VARK_DEV_TUNNEL_HOST`. El resto de esta sección queda como registro histórico. [Túnel y webhook](PEY_INTEGRATION.md#registro-manual-del-webhook-en-pey)

### Uso típico

```powershell
# Terminal 1: Iniciar servidor de desarrollo
npm run dev

# Terminal 2: Iniciar túnel ngrok
ngrok http 3000
```

Accede a la URL HTTPS generada por ngrok. El registro y autenticación funcionarán correctamente.

### Orígenes permitidos actualmente

En `next.config.ts` están configurados los siguientes orígenes para desarrollo:

- `*.ngrok-free.app` (planes gratuitos)
- `*.ngrok.io` (dominios alternativos)
- `*.ngrok.com` (planes pagos)

### Agregar un nuevo origen

Edita `next.config.ts` y agrega el patrón al arreglo correspondiente:

```typescript
allowedDevOrigins: [
  "*.ngrok-free.app",
  "*.ngrok.io",
  "*.ngrok.com",
  "*.your-custom-domain.com",  // Agregar aquí
],
experimental: {
  serverActions: {
    allowedOrigins: [
      "*.ngrok-free.app",
      "*.ngrok.io",
      "*.ngrok.com",
      "*.your-custom-domain.com",  // Agregar aquí
    ],
  },
},
```

### Reglas de wildcards

| Patrón | Coincide | No coincide |
|--------|----------|-------------|
| `*.domain.com` | `app.domain.com` | `domain.com` |
| `**.domain.com` | `app.domain.com`, `eu.app.domain.com` | `domain.com` |

Ver documentación oficial de Next.js en [Server Actions](https://nextjs.org/docs/app/api-reference/config/next-config-js/serverActions) y [allowedDevOrigins](https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins).

---

## Estado actual de validación

### Archivos modificados

| Archivo | Estado |
|---------|--------|
| `next.config.ts` | ✅ Actualizado con `allowedDevOrigins` y `serverActions.allowedOrigins` |
| `README.md` | ✅ Agregadas instrucciones para uso con ngrok |
| `docs/CONTEXTO_Y_CONTINUIDAD.md` | ✅ Actualizado con diagnóstico y guía de ngrok |
| `docs/CHANGELOG.md` | ✅ Registro completo de cambios |

### Próximos pasos pendientes

1. **Prueba con ngrok real** - El usuario debe:
   - Instalar ngrok si no lo tiene: https://ngrok.com/download
   - Ejecutar `npm run dev`
   - Ejecutar `ngrok http 3000`
   - Probar el registro a través de la URL HTTPS generada

2. **Verificar en producción** - Después de desplegar:
   - Agregar el dominio de producción a `serverActions.allowedOrigins`
   - Confirmar que el flujo de auth funciona desde el dominio de producción

3. **Documentación adicional** - Opcional:
   - Agregar ejemplos del uso de `NEXT_PUBLIC_ALLOWED_ORIGINS` para configuración dinámica
   - Documentar casos de uso con Azure DevOps, Vercel, o Netlify

## 2026-11-30 · Codex · Skills de Vercel

- Instaló las nueve skills de vercel-labs/agent-skills en el directorio personal de Codex. Adaptó los archivos SKILL.md de web-design-guidelines, writing-guidelines, deploy-to-vercel, vercel-cli-with-tokens y vercel-react-view-transitions. En el proyecto, solo editó este documento y el historial.
- Vinculó la guía publicada de diseño con la skill de auditoría web y verificó el SHA-256 de su copia local contra el valor declarado. Consultó Humanizer, UI/UX Pro Max y las guías de diseño de VARK AI para mantener la adaptación compatible con el proyecto.
- Las nueve skills pasaron el validador de Codex con Python en modo UTF-8. El primer intento dentro del sandbox no pudo abrir Python y el primer intento fuera usó CP1252. Se corrigió también la descripción de React View Transitions para pasar la validación.
- La última entrega de aplicación registrada fue de Claude Opus 5.5 para VARK Confirm y VARK Voice. Se localizaron los módulos y las pruebas en el árbol de trabajo. Pasaron lint y 20 pruebas de voz y regresión, con avisos de Node sobre el tipo de módulo. main aún no tiene commits.
- La detección de las skills puede comprobarse en el siguiente turno. Para la aplicación siguen pendientes el build, la comprobación en navegador y las llamadas reales a Cartesia y OpenRouter de la entrega anterior.

## 2026-11-30 · Codex · Prompt 020.6.2 · VARK Voice Playback

- Se corrigieron dos causas de la falta de audio. El formulario omitía la síntesis para texto escrito o dictado revisado, y el reproductor anterior descartaba los fallos de reproducción. El panel unificó los envíos, añadió controles por respuesta y permite interrumpir el audio al iniciar un turno. Se usan Web Audio y los estados anunciados de voz. VARK Confirm sigue requiriendo autorización humana.
- Se añadió una conversación de demostración con GLM solo en desarrollo, en localhost, con Supabase Local y modo shadow. El servidor envía a GLM únicamente frases y contexto ficticios y una sola petición a la vez. La demo recuerda una ficha ficticia y usa Sonic para hablar. El intérprete operativo, VARK Verify y los controles financieros conservan su recorrido.
- Se verificaron Fernanda y un MP3 real. Cartesia Ink-2 transcribió un saludo sintético por WebSocket. En el navegador integrado se observó reproducción automática y manual, una aclaración y un seguimiento de saldo en cuatro turnos reales con GLM, y la cancelación de un alta de cliente desde VARK Confirm a pantalla completa. La consulta posterior confirmó cero clientes en el negocio ficticio. El registro local contabilizó 353 créditos de seis síntesis de la aplicación. Las llamadas directas breves se documentaron aparte. Chrome local cargó el inicio de sesión y la herramienta de control detuvo la sesión al no poder verificar la URL.
- Supabase CLI 3.4.0 confirmó las dos migraciones existentes de Confirm y voz. Pasaron 20 pruebas de voz y regresión, cuatro de Intelligence con la suite JWT y dos suites SQL con rollback. La suite de voz ahora toma en cuenta el consumo previo de la cuenta para poder ejecutarse con datos conservados. Pasaron lint, TypeScript y el build con Webpack. `npm run build` con Turbopack falló al iniciar el proceso hijo que transforma `app/motion.css`; `npm run dev` con Turbopack sí sirvió la aplicación.
- Archivos de implementación: `components/voice/playback.tsx`, `components/voice/vark-voice.tsx`, `components/intelligence/panel.tsx`, `components/confirm/vark-confirm.tsx`, `lib/voice/{actions,cartesia,demo,session}.ts`. Pruebas: `tests/voice/vark-voice.test.mjs` y `tests/sql/vark_voice_usage.sql`. Documentación: `docs/VARK_VOICE.md`, este archivo y `docs/CHANGELOG.md`. Git seguía en `main` sin commits.
- Skills usadas: UI/UX Pro Max, Humanizer, Vercel Verification, Computer Use y Supabase. Pendiente la prueba física de micrófono, revisión de dictado e interrupción en Chrome. No hubo despliegues, cobros ni cambios de migraciones, `.env.local` o Supabase remoto. [Guía y evidencia](VARK_VOICE.md)

## 2026-11-30 · Codex · Skills de diseño y auditoría inicial

- Instaló `impeccable`, `design-taste-frontend` y `emil-design-eng` desde commits fijados en la carpeta personal `.agents/skills`. Verificó el motor de Impeccable para Windows contra el SHA-256 oficial. Adaptó Taste para Codex tras detectar su hook de Claude en la validación y resolvió dos referencias de coreografía en Emil. La detección local de Codex confirmó una entrada habilitada por nombre y cero errores en estas tres. Los hooks opcionales quedaron fuera de la instalación.
- `AGENTS.md` asigna una responsabilidad a cada skill y resuelve sus solapamientos con UI/UX Pro Max, Humanizer, Web Design Guidelines y React View Transitions. `PRODUCT.md` y `DESIGN.md` describen el producto y el sistema existente. `docs/DESIGN_ENGINEERING.md` registra las fuentes fijadas, el uso y la auditoría. También se actualizó `docs/CHANGELOG.md`. No se editaron archivos de aplicación.
- Pasaron `quick_validate.py`, la carga del contexto y el escaneo estático de Impeccable, el catálogo local de Taste, `npm run lint` y `node tests/ui/focus-contrast.mjs`. Los 14 valores de diseño verificados coinciden con `app/globals.css`. En el navegador integrado se verificaron cuatro ventanas, el foco y la pérdida de borrador al cambiar a la demo. Skills usadas por Codex en esta ronda: Skill Installer, Impeccable, Taste, Emil, UI/UX Pro Max, Humanizer y Computer Use. Git seguía en `main` sin commits.
- Siguiente paso al intervenir la interfaz: acercar el compositor y las consultas rápidas al primer pantallazo en móvil y conservar borradores por modo. Quedan pendientes la revisión con lector de pantalla y las pruebas en móvil real. [Informe de auditoría](DESIGN_ENGINEERING.md)

## 2026-11-30 · Codex · Prompt 021 · VARK Acuerdos

- La ruta `/app/acuerdos` incluye agenda, filtros, fichas, calendario, historial y borradores de recordatorios. Se enlazó desde Resumen, Clientes y Adeudos. La captura reutiliza VARK Confirm para crear, cambiar, cancelar o registrar abonos desde un acuerdo. Intelligence reconoce promesas, planes, agenda, cambio de fecha y recordatorios. Voice comparte el contrato determinista.
- La migración `20261201025621_vark_acuerdos.sql` se generó con Supabase CLI 3.4.0 y se aplicó únicamente al stack `vark-ai-local`, sin reset. Incluye cuatro tablas con RLS, una vista de lectura y asignación de abonos por fecha. Se protege un solo acuerdo abierto por adeudo y se revalidan saldo y versión al confirmar. Los pagos bancarios se reconocen por evidencia existente y se distingue la simulación. Los compromisos quedan fuera del libro de ingresos.
- Cambiaron `app/app/{acuerdos,adeudos}/page.tsx`, `app/app/page.tsx`, `components/{agreements,confirm,debts,ui}`, `components/workspace-shell.tsx`, `lib/domain/agreements`, `lib/domain/debts/actions.ts`, `lib/ai/{actions,contracts,confirm,language,risk,tools}.ts`, `lib/businesses/server.ts` y `lib/voice/speech.ts`. Pruebas nuevas en `tests/sql/vark_agreements.sql` y `tests/payments/vark-agreements.test.mjs`. El detalle técnico vive en `docs/VARK_ACUERDOS.md`.
- Pasaron 93 pruebas automatizadas, Auth de integración local, diez suites SQL con rollback, lint, TypeScript, contraste y build con Webpack. `npm run build` con Turbopack volvió a fallar cuando inició el proceso hijo de PostCSS en Windows. En Chromium integrado se validaron el buscador, el detalle y la edición y copia del recordatorio. Una promesa dictada se probó con una transcripción ficticia. Una instrucción escrita se confirmó en la UI y dejó intacto el saldo. Se observó VARK Confirm a pantalla completa en escritorio y móvil emulado con retorno de foco al cancelar la revisión.
- Skills usadas: Supabase, Supabase Postgres Best Practices, UI/UX Pro Max, Humanizer, React Best Practices, Vercel Verification y Computer Use. GLM sigue en shadow. La validación preservó el volumen y la configuración. Los siguientes pasos son repetir la prueba de dictado en Chrome con presupuesto autorizado y resolver el build de Turbopack. [Diseño, seguridad y pruebas](VARK_ACUERDOS.md)

## 2026-11-30 · Codex · Auditoría integral de producto

- Intelligence muestra primero la captura y conserva borradores e historiales por modo. Una consulta rápida conserva el borrador activo. El acceso directo al historial recibe el foco por teclado y, al salir de VARK Confirm, el foco vuelve al campo de instrucción. A 390 px, **Enviar instrucción** pasó de `y=881` a `y=443`.
- Resumen da prioridad a las métricas. La navegación cambia a dos filas por debajo de 23 rem y conserva seis destinos. La pantalla de página no disponible usa el idioma y estilos de Auth. `DESIGN.md` incluye los tamaños y radios vigentes que faltaban en su referencia.
- La página del asistente reutiliza identidad y membresía verificadas y elimina una consulta mensual que la interfaz no consumía. VARK Confirm y el detalle del pago activan sus intervalos cuando se necesitan. El nivelador de voz se detiene con movimiento reducido. La configuración, el cálculo financiero y las políticas de acceso se conservaron.
- Se ejecutaron 39 comprobaciones responsivas antes y después, el flujo de onboarding y cancelación en Chromium, contrastes, 93 pruebas de dominio, Auth con JWT reales, 13 pruebas de webhook y diez suites SQL con rollback. Pasaron lint, TypeScript y Webpack. Turbopack en Windows falló al arrancar el proceso de PostCSS, como en la entrega anterior.
- La lista de archivos y la evidencia están en [AUDIT.md](../AUDIT.md). Skills aplicadas: Impeccable, Taste, Emil Design Engineering, UI/UX Pro Max, Humanizer, Web Design Guidelines, React Best Practices, Vercel Verification, Computer Use y Supabase. Pendientes principales: medición de Core Web Vitals con datos representativos, carga lenta, lector de pantalla y prueba de voz en un equipo real. El intérprete conserva un caso pendiente de extracción de concepto con «que vence».

## 2026-12-01 · Codex · Prompt 022 · Rediseño integral

- El rediseño se implementó en el inicio, acceso y recuperación, incorporación del negocio y las pantallas de Resumen, Clientes, Adeudos, Acuerdos, Cobros, Pay, Verify, Intelligence, Voice y Confirm. Resumen muestra una distribución por estado con los recuentos del RPC existente, junto al saldo exacto y los accesos rápidos. Los formularios de Auth usan acciones de servidor y el borrador de Intelligence se conserva por cuenta y negocio durante la sesión de la pestaña.
- Archivos de interfaz modificados: `app/{page.tsx,globals.css,motion.css}`, `app/app/{page.tsx,clientes/page.tsx,adeudos/page.tsx,acuerdos/page.tsx,cobros/page.tsx,inteligencia/page.tsx}`, los formularios de `app/{iniciar-sesion,registro,recuperar-contrasena,actualizar-contrasena,configurar-negocio}` y los componentes de `components/{auth,agreements,checkout,confirm,customers,dashboard,intelligence,motion,ui,voice}`, más `workspace-shell.tsx` y `voice-input.tsx`. Las referencias vigentes están en `DESIGN.md`, `docs/DESIGN_SYSTEM.md` y `docs/VARK_MOTION_SYSTEM.md`. [Informe y capturas](PROMPT_022_PRUEBAS.md)
- Pasaron ESLint, TypeScript, contraste, 102 pruebas automatizadas, Auth por JWT, diez suites SQL y 13 pruebas del receptor Pey con firmas ficticias. El build de Turbopack pasó en Windows. Webpack en desarrollo tuvo fallos transitorios al recompilar. La validación de navegador con Turbopack cubrió 204 combinaciones en seis anchos, alta de negocio, registro y recuperación local, filtros, acuerdos, cobros simulados, borradores y retorno de foco de Confirm.
- Se verificaron los hashes de `.env.local`, la configuración local y las migraciones. El stack local conservó el volumen original y la escucha en loopback. Las pruebas usaron cuentas ficticias y GLM y pagos reales quedaron desactivados. Git continúa en `main` sin commits.
- Siguiente comprobación pendiente: captura y reproducción con hardware real, lector de pantalla y dispositivos físicos. El caso de extracción de conceptos con «que vence» queda registrado como regresión previa del intérprete.

## 2026-12-01 · Codex · Corrección del inicio y VARK Confirm

- El inicio público presenta una portada de producto con Resumen ficticio, pasos de cobranza, módulos y acceso a registro y sesión. La prueba pública de micrófono se retiró de la portada. El dictado y la entrada escrita permanecen en VARK Intelligence.
- VARK Confirm conserva el diálogo nativo y añade un riel táctil, una alternativa con botón y una señal de dos tonos al abrir. El gesto exige soltar dentro del riel después de recorrer al menos el 90 %. La alternativa enfoca su instrucción antes de habilitar la decisión por teclado. Se vuelven a comprobar vigencia y autorización en los recorridos existentes.
- Se editaron `app/page.tsx`, `app/globals.css`, `app/motion.css`, `components/confirm/{vark-confirm.tsx,authorize-control.tsx,confirmation-cue.ts}`, `components/intelligence/panel.tsx` y `components/agreements/agreement-form.tsx`. El inventario y las capturas están en el informe. [Auditoría y pruebas](HOME_Y_CONFIRM.md)
- Pasaron ESLint, TypeScript, Turbopack, contraste y 102 pruebas en Supabase Local. En Chrome, las doce combinaciones de superficie y ancho pasaron. Se comprobó el gesto táctil, la alternativa por teclado, el foco al corregir, el vencimiento, la señal única y la alternativa visual sin Web Audio. La primera medición de geometría se tomó durante la animación de entrada. La medición final esperó a que terminara la transición.
- Coincidieron los hashes de `.env.local`, las migraciones y la configuración de Supabase. Git sigue en `main` sin commits. Falta una prueba de escucha, arrastre y lector de pantalla en equipos físicos, especialmente Safari móvil.

## 2026-12-01 · Codex · Primera publicación en GitHub

- La rama local `main` y el repositorio autorizado `Adrian102022/varkai` estaban vacíos al iniciar. Se verificó el permiso de escritura de la cuenta autenticada. El control del remoto se hace mediante `origin/main`.
- Se revisó el inventario del primer commit, incluida la documentación comprimida. `.gitignore` excluye dependencias, compilaciones, entornos locales y formatos habituales de credenciales. `.env.example` conserva las variables requeridas con ejemplos ficticios o vacíos.
- La publicación reúne el código, migraciones, pruebas, documentación y activos del espacio de trabajo. Los pendientes funcionales siguen registrados en la corrección de inicio y VARK Confirm.

## 2026-12-02 · Codex · Vencimientos dictados en Intelligence

- Se reprodujo un error del intérprete determinista. «Por llantas que vence mañana» guardaba «llantas que» como concepto. El ajuste separa el vencimiento del nombre y del concepto, admite la coma de dictado y reconoce «que vence» al completar un borrador. Una fecha inválida sigue sin asignar vencimiento.
- Se editaron `lib/ai/language.ts` y `tests/payments/vark-intelligence.test.mjs`. La regresión falló antes del cambio. Con Node.js 24 pasaron las cuatro pruebas sin servicios de Intelligence, las 20 de voz y regresiones, ESLint y `git diff --check`. La prueba de Intelligence con JWT requiere Supabase Local y quedó omitida en esta ejecución. GLM sigue en evaluación.

## 2026-12-02 · Codex · Compilación y pruebas en CI

- `.github/workflows/checks.yml` reproduce en Linux y Windows con Node.js 24 la instalación con `npm ci`, ESLint, contraste, las pruebas sin servicios de Intelligence y Voice y la compilación de producción de Turbopack. El flujo se ejecuta en PRs y al actualizar `main`. La suite de JWT requiere Supabase Local. El benchmark congelado queda pendiente por la discrepancia previa en el hash de `scoring.mjs`.
- En Linux pasaron `actionlint`, la instalación, ESLint, contraste, 23 pruebas y la compilación con TypeScript. La primera ejecución de Windows se verificará en GitHub Actions. El cambio sirve para detectar si reaparece el fallo de PostCSS al compilar en Windows.

## 2026-12-02 · Codex · Seguridad, privacidad y reglamento

- Se revisaron Auth, RLS, Intelligence, Voice y la recepción de evidencia. Se restringió el retorno de Auth al origen de la aplicación. El script de Auth Local admite el puerto de Mailpit del entorno de pruebas.
- Pasaron dos pruebas de rutas de retorno, el flujo completo de Auth con JWT y Mailpit, las comprobaciones de aislamiento de la instancia de prueba, ESLint y Turbopack.
- Se dejaron borradores de aviso, términos y retención, y se contrastaron los requisitos con las reglas oficiales del hackatón. Falta completar responsable, domicilio y canal de atención y verificar la entrega en el Portal. [Revisión](REVISION_SEGURIDAD_Y_HACKATON.md)

## 2026-12-02 · Codex · Pruebas y estabilidad de VARK Voice

- Se anticipó la carga del procesador de audio, se corrigió la finalización sin texto y se añadió un límite a la conexión. El script PCM se sirve como recurso público sin redirección de Auth.
- Pasaron 21 pruebas, build y ESLint. Se verificó la captura y el cierre del micrófono real en Chromium y Firefox, y la interrupción de una respuesta sintética en Chromium. [Método y mediciones](VARK_VOICE.md#2026-12-02--captura-y-cierre-de-turnos)

## 2026-12-02 · Codex · Prompt 023 · Primera conexión real con Pey

- El relevo previo fue Codex. Dejó publicada la primera versión y pendientes la validación física de la interfaz y la primera consulta a Pey. El árbol inició limpio en `main`, con `origin/main` y un solo commit local, `90e4d38a`.
- Pey aceptó Bearer en `GET https://api.pey.mx/transaction/api-key`. La primera respuesta fue `HTTP 200` en 598 ms. Una segunda consulta GET verificó la captura de `apigw-requestid` y devolvió `HTTP 200` en 583 ms con ID `Hw-DlgV2IAMESwA=`. El diagnóstico descartó el detalle de las transacciones y el cursor.
- El OpenAPI se consultó en `docs.pey.mx` con autorización del usuario. Las rutas de documentación probadas inicialmente en el host de la API devolvieron `404`. La API key local tiene sintaxis válida y quedó fuera de Git y de los 133 archivos de navegador inspeccionados. Las consultas autenticadas fueron solo a `api.pey.mx`.
- `scripts/pey-check-account.mjs` usa el cliente compartido de `lib/integrations/pey/client.ts`, reporta metadatos y consulta la cuenta cuando tiene un ULID. `lib/payments/pey-config.ts` reutiliza la validación de Bearer, origen y formato de ULID. Se ampliaron `tests/payments/pey-adapter.test.mjs` y `tests/webhooks/pey-local.mjs`. Se actualizaron `docs/PEY_INTEGRATION.md`, `docs/VARK_PAY.md`, `docs/VARK_VERIFY.md`, este documento y `docs/CHANGELOG.md`.
- Pasaron `npm run test:pey` (13), `npx tsc --noEmit`, `npm run lint` y `node --test tests/webhooks/pey-local.mjs` (14, con un build existente y Supabase Local). La suite comprobó Standard Webhooks, conciliación y descarte de `bank.account.updated`. Node emitió un aviso de detección de módulos TypeScript y los comandos terminaron con código `0`. Se usaron Humanizer, UI/UX Pro Max y Supabase.
- `PEY_LIVE_PAYMENTS_ENABLED` se mantuvo desactivado. La verificación de esta etapa se limitó a lectura en Pey y pruebas ficticias locales. Queda pendiente obtener el ULID autorizado de `pruebas` y confirmar si Pey permite leerlo con la clave actual. El `PEY_API_KEY_ID` se requiere más adelante para vincular la evidencia al piloto. Sigue pendiente una entrega real del webhook con un secreto configurado de forma autorizada. [Contrato y resultado](PEY_INTEGRATION.md)

## 2026-12-02 · Codex · Prompt 024 · Preparación del primer QR CoDi

- Se retomó el Prompt 023 de Codex con sus cambios locales en `main`. La API key conserva sintaxis Bearer válida. En el entorno revisado faltan los dos ULID, el UUID del piloto, el secreto del webhook y las variables de proveedor y activación. Se conservaron el entorno local y las reglas financieras.
- No se recuperó el ULID de `pruebas` de la configuración ni de registros previos. Supabase Local mostró cero vinculaciones, cero intentos QR y solo eventos de prueba entre los que incluían cuenta receptora. La consulta bancaria quedó pendiente de que Pey confirme el ULID y su acceso con la API key existente. No hubo llamadas a la API de producción durante esta fase.
- Los catálogos confirmaron la migración local `20261129190000`, RLS, unicidad, visibilidad por membresía y RPC reservadas al rol de servicio. Pasaron `npm run test:pey` (13), `npx tsc --noEmit`, `npm run lint`, la suite local del receptor (14) y `tests/sql/vark_verify.sql` con rollback. Node mostró el aviso de detección de módulos TypeScript en el adaptador y terminó con código `0`.
- Se editaron `docs/PEY_INTEGRATION.md`, `docs/VARK_PAY.md`, `docs/VARK_VERIFY.md`, este documento y `docs/CHANGELOG.md`. Se usaron Supabase, Supabase Postgres Best Practices, Humanizer y UI/UX Pro Max para la auditoría técnica y la redacción. Siguiente paso: recuperar el ULID y verificar `HTTP 200` con `codiStatus: ACTIVE`. El primer QR queda sujeto a la vinculación, el webhook, la firma, el límite y la autorización expresa. [Procedimiento del piloto](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

## 2026-12-02 · Codex · Prompt 025 · Verificación del webhook público

- Se retomó el receptor del Prompt 024. Un único `POST` por HTTPS al túnel indicado, con evento no financiero ficticio, encabezados Standard Webhooks y firma inválida, devolvió `HTTP 401`, `application/json` y `invalid_signature` en 1,487 ms. La respuesta provino de VARK y ocurrió antes de la conciliación.
- El receptor usa `PEY_WEBHOOK_SECRET`, bytes originales y una ventana de cinco minutos. Las 14 pruebas de `node --test tests/webhooks/pey-local.mjs` pasaron en Supabase Local, incluidas QR, push, deduplicación por entrega y transacción, rechazo de firmas y conciliación con datos ficticios. El ejemplo de Pey acusa con `200` y Standard Webhooks trata los `2xx` como éxito. La política específica de reintentos de Pey sigue sin verificarse. [Webhooks de Pey](https://docs.pey.mx/docs/webhooks/introduction/) · [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md#delivery-success-and-failure)
- El receptor registra solo el identificador de entrega cuando un evento firmado tiene campos inválidos. La API local de ngrok confirmó `inspect: true` en el túnel probado. Su inspector puede capturar encabezados y cuerpos. La revisión se limitó al indicador de configuración local. La captura en la nube queda sin verificar. [Inspector local de ngrok](https://ngrok.com/docs/gateway/agent/web-inspection-interface)
- Se actualizaron este documento y `docs/CHANGELOG.md`. Se usaron Supabase, Humanizer y UI/UX Pro Max. La prueba no registró el webhook en Pey ni generó operaciones financieras. Antes de recibir datos reales, desactiva la captura de contenido en el túnel de destino y verifica la primera entrega firmada en el entorno autorizado.

## 2026-12-02 · Codex · Prompt 026 · Validación del receptor de Pey

- Se retomó el Prompt 025 de Codex. El usuario informó que el webhook ya fue creado. `PEY_WEBHOOK_SECRET` está presente en `.env.local`, con formato aceptado por el SDK. El túnel activo apunta a Next.js en el puerto 3000, cambió de dominio y devolvió `inspect: false` en la API local.
- Un POST público con un evento ficticio no financiero y una firma inválida devolvió `401 invalid_signature` en 576 ms. Confirmó que Next.js tiene un secreto cargado y alcanza la verificación. El secreto real se usó únicamente para comprobar que el SDK acepta su formato, sin firmar eventos. La coincidencia exacta con Pey sigue pendiente.
- Pasaron las 14 pruebas del receptor en Supabase Local, una prueba aislada del límite temporal del SDK, `npx tsc --noEmit` y `npm run lint`. Se comprobaron encabezados, cuerpo original, QR, push, duplicados, ausencia de persistencia ante una firma inválida, descarte con `204` y fallo de persistencia con `503`.
- Se actualizaron `docs/PEY_INTEGRATION.md`, este documento y `docs/CHANGELOG.md`. Se aplicaron Supabase, Humanizer y UI/UX Pro Max. La fase se limitó a lectura de configuración, pruebas locales y un rechazo controlado por HTTPS. El siguiente paso es cotejar el dominio vigente con el registrado y comprobar el acuse de una entrega auténtica de Pey. [Validación del receptor](PEY_INTEGRATION.md#estado-del-receptor-tras-el-registro)

## 2026-12-02 · Codex · Prompt 027 · Verificación final del webhook

- Se retomó el Prompt 026 de Codex después del reinicio informado por el usuario. El túnel apuntaba al puerto 3000, con inspección local desactivada. Un único POST por HTTPS sin cookies, con evento no financiero y firma deliberadamente inválida, devolvió `401 invalid_signature` en 691 ms sin redirección. El proceso activo alcanzó el verificador con un secreto cargado. El matcher de `proxy.ts` excluye las rutas `/api/*` de la comprobación de sesión.
- Una carga aislada con el cargador de entorno de Next.js confirmó que el SDK acepta el secreto de `.env.local`. La credencial administrativa de esa configuración devolvió `HTTP 200` en un HEAD de solo lectura a Supabase Local. El conteo de eventos con identificadores fuera de la suite ficticia fue cero.
- Pasaron las 14 pruebas existentes del receptor y `npx tsc --noEmit`. Se verificó con secretos ficticios que se valida el cuerpo original, se deduplican entrega y transacción y se registra un solo movimiento ante entregas concurrentes. No se usó el secreto real para firmar solicitudes ni se activaron cobros.
- Se actualizaron este documento y `docs/CHANGELOG.md`. La configuración comprobada y el rechazo público son correctos. Queda pendiente verificar en «Webhook Logs» el destino registrado y el acuse de una entrega auténtica, que permite confirmar la coincidencia del secreto con Pey. [Historial de entregas de Pey](https://docs.pey.mx/docs/webhooks/introduction/#historial-de-entregas-de-webhooks)

## 2026-12-02 · Codex · Prompt 028 · Auditoría de credenciales rotadas

- Se retomó el Prompt 027 de Codex. Ambas credenciales están presentes en `.env.local` con formato local válido. Con la API key de ese archivo, `GET /transaction/api-key` devolvió `HTTP 403` en 733 ms. ID de gateway `HxEt6iXJoAMESJA=`. La autenticación después de la rotación queda pendiente.
- El POST público en el dominio indicado devolvió `401 invalid_signature` sin redirección. El proceso tiene un secreto cargado. Confirmar que usa el valor nuevo requiere una entrega auténtica. La consulta de solo lectura al portal se detuvo porque Computer Use no pudo verificar la URL activa de Brave. El destino registrado queda sin cotejar.
- La revisión por patrones y coincidencias exactas de los valores nuevos cubrió 430 archivos versionados y 526 blobs del historial alcanzable, incluida documentación de texto en ZIP. Encontró cero candidatos y cero coincidencias exactas. Los valores anteriores no estaban disponibles para una comparación exacta.
- Pasaron las 14 pruebas del receptor en Supabase Local con secretos ficticios, TypeScript y ESLint. Se actualizaron este documento y `docs/CHANGELOG.md`. El siguiente paso es confirmar con Pey el acceso de la clave nueva usando el ID de gateway y verificar en el portal la URL registrada y un acuse de entrega auténtica. [Configuración de webhooks](https://docs.pey.mx/docs/tutorials/getting-started/set-up-webhooks/)

## 2026-12-02 · Codex · Prompt 029 · Diagnóstico del HTTP 403 en Pey

- Se reprodujo el resultado del Prompt 028 con un único `GET /transaction/api-key` de solo lectura a `api.pey.mx`. Pey devolvió `403 Forbidden` con el cuerpo completo `{"message":"Forbidden"}`, sin campo `error.type` ni ID en el cuerpo. El encabezado `apigw-requestid` devolvió `HxFfOg8cIAMEMWQ=` a las 17:04:20 UTC. La llamada tardó 551 ms.
- En el proceso de diagnóstico, el cargador de Next.js leyó la única declaración de `PEY_API_KEY` en `.env.local`. No encontró una sobreescritura en el entorno heredado ni una variable alternativa. La clave cumple la sintaxis Bearer y no contiene espacios, saltos de línea ni comillas. Se comprobó en memoria que el encabezado saliente coincidía exactamente con el valor local precedido de `Bearer `. No se inspeccionó la memoria de otro proceso de Next.js.
- El OpenAPI vigente confirma la URL, el método y la autenticación Bearer. El GET de transacciones de la clave no requiere identificadores. `PEY_API_KEY_ID` y `PEY_BANK_ACCOUNT_ID` siguen sin configurar y la asociación de la clave rotada con la cuenta bancaria permanece sin verificar. [OpenAPI de Pey](https://docs.pey.mx/openapi.json)
- El cuerpo genérico apunta a un rechazo en la capa de autorización de Pey. Falta que Pey identifique la regla que lo produjo. Se actualizaron este documento y `docs/CHANGELOG.md` sin modificar la integración. Comparte con soporte los IDs de solicitud de ambos GET, confirma el estado de la clave rotada y repite el mismo GET para comprobar `HTTP 200`.

## 2026-12-02 · Codex · Prompt 031 · Prueba controlada de QR CoDi

- Se retomó el diagnóstico de Codex del Prompt 029. El usuario informó que la API key nueva ya autenticaba con HTTP 200 y que la cuenta CoDi `pruebas` figuraba activa. El OpenAPI documenta que al omitir `bankAccountId` se usa la cuenta CoDi vinculada a la API key. El emisor integrado sigue exigiendo ese identificador. [OpenAPI de Pey](https://docs.pey.mx/openapi.json)
- Tras la confirmación manual, se envió un único `POST /codi/qr` a producción en un proceso aislado, con $0.01 MXN, concepto `Prueba VARK AI`, referencia `[referencia reservada]`, vigencia de 360 s y generación de imagen. El cuerpo omitió `bankAccountId`. Pey respondió `201` en 8,461 ms con IDC `[IDC reservado]`, `qrString` e imagen PNG. El ID de gateway fue `[id de solicitud reservado]`.
- El PNG se verificó en un archivo temporal para el informe. Se conservaron en Git solo los metadatos del resultado. Se actualizaron este documento y `docs/CHANGELOG.md`. No hubo reintentos, escaneos, pagos ni escrituras en Supabase. Sigue pendiente comprobar el cobro y conciliación del emisor integrado cuando se autoricen por separado.

## 2026-12-02 · Codex · Prompt 032 · Validación de proveedores y preparación del piloto

- Se retomó el QR aislado del Prompt 031 y se comprobó la configuración sin mostrar secretos. GLM permaneció en shadow y el panel conservó el intérprete determinista. OpenRouter respondió al preflight y al catálogo, pero no listó la ruta `tenstorrent/fp8` entre 38 endpoints. `openShadow` devolvió `route_unavailable` antes de inferir. Esta fase consumió cero tokens de inferencia y cero costo de inferencia. No se amplió el presupuesto ni se habilitó otra ruta.
- El benchmark de Action Engine no pudo usar el manifiesto histórico porque cambiaron `action-engine.mjs` y `language.ts`. Se generó un manifiesto nuevo solo en una copia temporal y se ejecutaron 150 casos offline, con 900 pruebas de intérprete hostil. Los controles de evidencia y consulta pasaron. El indicador de autoautorización marcó `v2-129` y `v2-130`. Ambos son borradores de alta que requieren revisión humana y no resolvieron ninguna ficha del directorio ajeno. Se conservó la marca del benchmark.
- Cartesia confirmó Fernanda `es-MX` y creó un MP3 con Sonic 3.6 en 660 ms. El MP3 se reprodujo en local. Ink-Whisper transcribió la frase ficticia en 434 ms e Ink-2 en 3,506 ms por WebSocket. Las RPC de Supabase Local liquidaron 40.61 créditos, mantuvieron el tope de 1,000 y liberaron los seis créditos de una reserva cancelada antes de enviar audio. Un segundo ajuste no tuvo efecto. Los errores de red y proveedor se comprobaron con respuestas simuladas. El botón de interrupción del navegador y el micrófono físico quedaron sin repetir.
- Pey autenticó `GET /transaction/api-key` con `200` en 713 ms, ID `HxI3MgNZIAMEJWw=`. El dominio configurado respondió `404 ERR_NGROK_3200`. Faltan `PEY_API_KEY_ID`, negocio piloto, vinculación receptora y verificación del webhook y secreto con la clave actual. En Supabase Local estaban aplicadas las migraciones de Verify, QR, Confirm y voz, con cero vinculaciones e intentos del emisor. No se creó ni pagó otro QR.
- Pasaron 88 pruebas unitarias, ocho de Pay e Intelligence, 14 del receptor con firmas ficticias, TypeScript y ESLint. Las pruebas SQL con rollback cubrieron Confirm, voz y Verify. El fixture de un centavo confirmó un movimiento con cuenta explícita pese a una reentrega y revisión por destinatario cuando faltaba el ULID. El build de producción pasó con Webpack fuera del sandbox tras el fallo de Turbopack al iniciar PostCSS para `app/motion.css` y un `EPERM` de Webpack dentro del sandbox. Al repetir la suite del receptor con el túnel vacío en el proceso local, pasó después de un fallo inicial de transporte.
- Se actualizaron este documento, `docs/CHANGELOG.md` y `docs/PEY_INTEGRATION.md` con el diseño de la cuenta predeterminada y la aprobación de un solo uso. Se usaron las guías de Supabase y PostgreSQL, Humanizer y la guía UX/UI para el procedimiento. El siguiente paso es verificar con Pey el `apiKeyId` y la cuenta receptora, e identificar al propietario y negocio piloto. El sistema actual necesita el ULID explícito o la implementación y prueba de la nueva vinculación. Cobros reales quedaron apagados y Supabase remoto intacto. [Diseño y condiciones del piloto](PEY_INTEGRATION.md#preparación-del-piloto-con-una-cuenta-predeterminada)

## 2026-12-02 · Codex · Piloto de $0.10 MXN y dominio fijo

- Se retomó el Prompt 032 de Codex. `GET /transaction/api-key` devolvió `200` en 736 ms con ID `HyrKEhL5IAMEYTQ=`. La URL fija coincidía con la configuración local y con el túnel activo hacia el puerto 3000. El POST no financiero con firma inválida devolvió `401 invalid_signature`. El agente informó que su inspector de tráfico está activo. Falta una entrega firmada por Pey al destino registrado.
- Se fijó `PEY_PILOT_MAX_AMOUNT=0.10` en `.env.local`. Se verificó que el resto de los valores se conservó y que la emisión permanece apagada. Siguen pendientes `PEY_API_KEY_ID`, el negocio piloto y una vinculación autorizada. Supabase Local tenía cero vinculaciones y cero intentos QR. Admitir la cuenta predeterminada exige la evidencia de destino descrita en el diseño o usar una cuenta explícita con ULID. [Diseño del piloto](PEY_INTEGRATION.md#preparación-del-piloto-con-una-cuenta-predeterminada)
- GLM siguió en shadow. OpenRouter volvió a devolver `route_unavailable` en el preflight y el intérprete determinista siguió a cargo del panel. Cartesia verificó el Voice ID de Fernanda `es-MX` y sintetizó con Sonic 3.6 en 564 ms. Supabase Local liquidó 33 créditos en un negocio ficticio. El intento de reproducción por tubería no se verificó y se comprobó la salida local con la muestra de Fernanda del Prompt 032, sin otra llamada.
- Pasaron 44 pruebas unitarias, las 14 del webhook, Verify en SQL con rollback, TypeScript, ESLint y el build de producción con Webpack. Se actualizaron este documento y `docs/CHANGELOG.md`. No se generó ni pagó un QR. Antes del primer QR integrado, detener la captura de contenido del túnel, verificar el destinatario y la vinculación, y obtener aprobación expresa del propietario.

## 2026-12-02 · Codex · Prompt 034 · GLM y compuerta del primer cobro CoDi

- Se retomó la revisión de Codex del piloto de $0.10 MXN. El historial local identificó `z-ai/glm-5.3-flash` en Tenstorrent. El catálogo vigente ya no publicó esa ruta. Se cambió a `fireworks/flex` en `lib/ai/openrouter.server.mjs`, con la misma revisión del modelo, elegibilidad ZDR y los mismos topes de precio. La inferencia ficticia devolvió `200`, una consulta de saldo, 409 tokens de entrada y 14 de salida en 778 ms por 0.000034175 USD. La clave conservó el límite de 1 USD y el modo shadow mantuvo el intérprete determinista en el panel. Cartesia siguió configurada y su prueba real corresponde a la etapa anterior. [Configuración GLM](VARK_GLM_INTEGRATION.md)
- Pey devolvió `200` en 565 ms en `GET /transaction/api-key`, ID `HysTYjXHoAMESqw=`. Faltan el ULID de la cuenta, el ID de la API key y el ID del negocio piloto. El túnel fijo rechazó una firma ficticia con `401` y su inspector local sigue activo. Quedaron pendientes el cotejo de URL y clave en el portal, la coincidencia del secreto y una entrega auténtica.
- En Supabase Local están aplicadas las migraciones de Verify, Pey, Confirm y voz. La consulta mostró cero vinculaciones, cero intentos QR y cero entregas persistidas ajenas a la suite. Pey omite el destinatario del webhook si se emitió sin ULID. VARK requiere un destino acreditado para conciliar. El tope siguió en 0.10 MXN y la emisión quedó apagada. El QR y el pago no se iniciaron. [Diseño del piloto](PEY_INTEGRATION.md#preparación-del-piloto-con-una-cuenta-predeterminada)
- Pasaron 44 pruebas unitarias, 14 pruebas del receptor compilado, Verify en SQL con rollback, TypeScript y ESLint. Se actualizó la prueba del adaptador y se editaron `docs/VARK_GLM_INTEGRATION.md`, este documento y `docs/CHANGELOG.md`. Para seguir con Pey, verifica los identificadores y el destino, desactiva la captura del túnel y comprueba una entrega auténtica en el webhook registrado.

## 2026-12-02 · Codex · Cuenta CoDi vinculada a la API key

- La obligatoriedad de `PEY_BANK_ACCOUNT_ID` estaba en la configuración, el cuerpo del adaptador, la reserva SQL y la conciliación. La modalidad explícita sigue exigiendo ULID y estado CoDi activo. Con `PEY_RECEIVING_ACCOUNT_MODE=api_key_default`, VARK omite el campo en el POST y conserva una vinculación versionada en la reserva. Su autorización requiere el propietario del piloto, el ID de la API key y la asociación CoDi cotejada en el portal. La consulta GET valida el acceso de la clave. El registro de la modalidad predeterminada deja vacíos el ULID y el estado bancario.
- Se aplicó únicamente en Supabase Local la migración aditiva `20261202193000_pey_api_key_default_account.sql`. Verify valida la firma sobre el cuerpo original, el ID de la API key, el QR, la referencia, el importe, el concepto, la vigencia y el ID de transacción. En la modalidad predeterminada también valida que siga vigente la vinculación. Un `201` deja el cobro pendiente y una misma transacción produce como máximo un abono. Cambiar el destino en el portal requiere suspender y volver a autorizar el piloto, porque VARK no consulta esa asociación por API.
- Se editaron el cliente Pey y su parser en `lib/integrations/pey/`, la configuración, reserva e ingestión en `lib/payments/`, `scripts/pey-authorize-local.mjs`, `components/checkout/verify-records.tsx`, `.env.example`, las pruebas de adaptador y receptor, `docs/PEY_INTEGRATION.md`, este documento y el changelog.
- Pasaron 15 pruebas del adaptador, 15 pruebas del receptor y Verify en Next.js con Supabase Local, 4 pruebas de VARK Pay con el fixture de RLS e idempotencia, las suites SQL de Pey y Verify con rollback, TypeScript y ESLint. El build predeterminado falló al iniciar PostCSS para `app/motion.css` con Turbopack en Windows. El build de producción con Webpack pasó.
- El entorno local conserva el tope previo de `0.10` MXN y los cobros reales apagados. Faltan `PEY_API_KEY_ID`, `PEY_PILOT_BUSINESS_ID`, el cotejo de la cuenta con el propietario y una entrega auténtica de Pey. El paso siguiente es completar esos datos, comprobar el túnel sin captura y seguir el procedimiento del piloto de `0.01` MXN con autorización expresa. Esta etapa no creó QR reales ni pagos. [Procedimiento](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

## 2026-12-02 · Codex · Auditoría final del piloto de un centavo

- `.env.local` ya contiene `PEY_RECEIVING_ACCOUNT_MODE=api_key_default`, `PEY_PILOT_MAX_AMOUNT=0.01`, `PEY_QR_EXPIRATION_SECONDS=360` y `PEY_LIVE_PAYMENTS_ENABLED=0`. El registro previo de `0.10` corresponde a una configuración anterior. La API key autenticó en el GET documentado con HTTP 200. El SDK acepta el formato del secreto local. Faltan `PEY_API_KEY_ID` y `PEY_PILOT_BUSINESS_ID`. La modalidad predeterminada deja `PEY_BANK_ACCOUNT_ID` sin definir.
- La interfaz calcula el total y permite revisarlo. El límite financiero se aplica en la acción del servidor y PostgreSQL recalcula el importe con el mismo tope. Una prueba aislada de la acción rechazó `0.02` y `0.10` antes de acceder a la base. En Supabase Local, una transacción de prueba con rollback aceptó `0.01` y rechazó `0.02` con `PT422`, tanto por precio como por cantidad. La suite SQL comprobó piloto único y deduplicación. Pasaron las 15 pruebas del adaptador, incluidos los casos ambiguos sin reintento.
- La migración de la modalidad predeterminada está aplicada en Supabase Local. Hay dos vinculaciones de fixtures, ambas deshabilitadas, y cero pilotos habilitados. `[negocio piloto reservado]` es el único negocio con propietario confirmado fuera de las cuentas de prueba. Su identidad y la del propietario se verificaron en la base local. Falta que el propietario confirme que ese negocio es el piloto y coteje la asociación con `pruebas` antes de ejecutar el script de vinculación.
- El túnel fijo hacia Next.js devuelve `400 invalid_headers` ante un POST vacío por HTTPS. La API local de ngrok reporta captura activa. El portal de Pey solicitó iniciar sesión, por lo que la URL registrada, la coincidencia del secreto y el acuse 2xx de una entrega auténtica siguen pendientes. Pey documenta el historial de entregas y las pruebas con pagos en producción. En la documentación pública y el OpenAPI consultados no aparece una prueba oficial sin pago. [Webhooks de Pey](https://docs.pey.mx/docs/webhooks/introduction/) · [OpenAPI](https://docs.pey.mx/openapi.json)
- Se actualizaron este documento y el changelog. Sigue pendiente confirmar el negocio, completar los identificadores, desactivar la captura del túnel y cotejar el webhook en el portal. Los cobros reales permanecieron apagados. Esta auditoría no generó QR ni pagos.

## 2026-12-02 · Codex · Configuración para el pago manual de un centavo

- El usuario confirmó `[negocio piloto reservado]` como único piloto. Se fijó su UUID en `.env.local` junto con el tope de `0.01` MXN, la vigencia de 360 segundos y la modalidad `api_key_default`. Se conservó `VARK_DEV_TUNNEL_HOST=[túnel reservado]`. `PEY_BANK_ACCOUNT_ID` quedó sin definir y `PEY_LIVE_PAYMENTS_ENABLED=0`. Las credenciales existentes se conservaron.
- La consulta local de la auditoría anterior identificó el propietario `[id de propietario reservado]`. La autorización en Supabase Local sigue pendiente. Falta el ULID de la API key activa y el script exige un GET autenticado a Pey, prohibido en esta etapa. Tras completar el ID y cotejar la asociación con `pruebas`, el propietario puede ejecutar `node --env-file=.env.local scripts/pey-authorize-local.mjs [id de negocio reservado] [id de propietario reservado] --confirm-portal-binding`. Sin `--live`, la vinculación queda deshabilitada para cobros reales.
- Para el inicio manual, usar `ngrok http --domain=[túnel reservado] --inspect=false 3000` y cotejar el destino registrado con `/api/webhooks/pey`. El código de Pay y Verify ya contempla la cuenta vinculada, el tope por cobro, la conciliación firmada y la idempotencia. Se actualizaron `.env.local`, este documento y el changelog. No se ejecutaron pruebas, solicitudes a Pey, escrituras en Supabase ni reinicios de procesos. El usuario generará y pagará manualmente el primer QR.

## 2026-12-02 · Codex · Disponibilidad de CoDi en Cobros

- La pantalla mostraba el aviso genérico cuando no recibía un modo de cobro. Al comenzar, `.env.local` tenía `PAYMENT_PROVIDER=pey` y `PEY_LIVE_PAYMENTS_ENABLED=1`, pero faltaba `PEY_API_KEY_ID`. El servidor detenía el flujo en `api_key_id`. Se restauró el interruptor a `0`. Se conservaron el máximo de `0.01` MXN, la vigencia de 360 segundos, `api_key_default`, el negocio piloto y los secretos.
- Una consulta de solo lectura en Supabase Local confirmó la migración aplicada, la membresía del propietario de `[negocio piloto reservado]`, cero vinculaciones para el piloto y cero vinculaciones habilitadas. La página de Cobros consulta la vinculación en el servidor con la configuración completa y el negocio correcto. Muestra el motivo del bloqueo o habilita el formulario existente de VARK Pay. La acción de generar conserva la validación SQL, el POST único y la conciliación por webhook firmado.
- Se editaron `app/app/cobros/page.tsx`, `components/checkout/checkout-form.tsx`, `lib/payments/pey-server.ts`, `lib/payments/pey-config.ts`, `scripts/pey-authorize-local.mjs`, `.env.local`, este documento y el changelog. Humanizer y la guía UX/UI se usaron para el texto de estado. Se revisaron los cambios por lectura. No se ejecutaron pruebas, consultas a Pey ni operaciones financieras.
- Para seguir, completa el ULID de la API key activa, confirma su asociación con `pruebas`, habilita la vinculación local de forma manual y coteja la URL, el secreto y la captura del túnel antes de generar el primer QR. La confirmación del pago seguirá pendiente hasta procesar evidencia auténtica.

## 2026-12-03 · Codex · Recuperación de QR CoDi por credenciales

- Se retiró `PEY_API_KEY_ID` de la configuración operativa, `.env.example` y el script. La variable ya estaba ausente en `.env.local`. Se conservaron el tope de $0.01 MXN, la vigencia de 360 segundos, el modo `api_key_default`, las credenciales, el túnel y `PEY_LIVE_PAYMENTS_ENABLED=0`.
- Se editaron `lib/payments/pey-config.ts`, `pey-server.ts`, `pey-actions.ts` y `pey.ts` en el mismo directorio, `lib/integrations/pey/client.ts`, `app/api/webhooks/pey/route.ts`, `scripts/pey-authorize-local.mjs` y `components/checkout/checkout-form.tsx`. La emisión usa la reserva por credenciales y conserva el POST único a Pey. Verify exige firma y una consulta por IDC que confirme el mismo pago para las solicitudes nuevas. Las pruebas están en `tests/payments/pey-adapter.test.mjs`, `tests/sql/pey_integration.sql` y `tests/webhooks/pey-local.mjs`.
- Se aplicó y registró `20261202203000_pey_credential_binding.sql` solo en Supabase Local. El registro conservó los nueve intentos anteriores. El piloto conserva cero vinculaciones habilitadas. Pasaron 16 pruebas del adaptador, la suite SQL con rollback y 16 pruebas HTTP con Pey simulado, además de TypeScript, ESLint en los archivos intervenidos y el build de Webpack. El build dentro del sandbox falló y terminó correctamente en la repetición autorizada. No hubo llamadas reales a Pey, QR reales ni pagos.
- Falta cotejar que la cuenta CoDi activa y el webhook correspondan a la misma clave del piloto, autorizar la vinculación local y activar el interruptor para la emisión manual continua. La primera emisión integrada y la primera entrega auténtica siguen pendientes. [Procedimiento](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

## 2026-12-03 · Codex · Verificación del POST del Prompt 031

- El `201` del Prompt 031 salió de un proceso aislado. El único commit, `90e4d38a`, conserva el emisor integrado del Prompt 019, que exigía `PEY_API_KEY_ID` y `PEY_BANK_ACCOUNT_ID` antes del POST. La primera versión local de `api_key_default` hizo opcional el ULID de cuenta y mantuvo el ID de clave. El último cambio de credenciales ya retira ese requisito del emisor.
- La corrección operativa mínima es reutilizar `createCodiQr` en `api_key_default` con la vinculación del propietario. No se cambió código de producción. Se precisó el caso de regresión en `tests/payments/pey-adapter.test.mjs` para comprobar un único POST Bearer de $0.01 MXN, vigencia de 360 segundos, imagen solicitada y ausencia de ambos identificadores en el cuerpo. También comprueba la recepción de `qrString` y `qrImage` en un `201` simulado.
- Pasaron las 16 pruebas del adaptador. La lectura de `.env.local` confirmó `live_disabled` y que las demás validaciones de configuración pasan al evaluar una copia en memoria. Supabase Local conserva la migración `20261202203000`, cero vinculaciones del piloto y cero vinculaciones Pey habilitadas. Se mantuvieron el interruptor apagado, la firma original, la reserva idempotente y Verify. No hubo POST a Pey, cobros ni cambios de base de datos. El siguiente paso autorizado por separado es cotejar el destino y vincular al piloto antes de cualquier prueba real.

## 2026-12-03 · Codex · Validación previa al primer pago CoDi de $0.01 MXN

- El relevo anterior de Codex dejó el contrato del Prompt 031 cubierto por la prueba del adaptador y la emisión integrada pendiente. La rama `main` sigue en `90e4d38a`, con cambios previos en el árbol de trabajo. En `.env.local`, VARK Pay devuelve `live_disabled`. Al evaluar una copia en memoria con el interruptor en `1`, pasan las demás validaciones de configuración. Se confirmaron `api_key_default`, $0.01 MXN, 360 segundos y la ausencia de `PEY_BANK_ACCOUNT_ID` y `PEY_API_KEY_ID`. Pey aceptó el Bearer con `HTTP 200` en `GET /transaction/api-key`. Pasaron las 16 pruebas del adaptador con respuestas simuladas.
- Supabase Local tiene las migraciones `20261202193000` y `20261202203000` y las RPC de autorización, reserva y conciliación vigentes. Una transacción de solo lectura confirmó el negocio `[id de negocio reservado]`, la membresía `owner` de `[id de propietario reservado]`, cero vinculaciones del piloto y cero vinculaciones Pey habilitadas. La primera consulta usó una columna inexistente en `businesses`. Se corrigió para leer la membresía de `business_members`. El GET a PostgREST con la credencial administrativa local devolvió `200` sin vinculación para el piloto.
- ngrok publicó `https://[túnel reservado]` hacia `http://localhost:3000` con inspección desactivada. El `GET /api/webhooks/pey` local y público devolvió `405`, consistente con la ruta que solo admite POST. El usuario reportó la cuenta BBVA activa en Pey. Sigue pendiente confirmar que esa cuenta y la URL pública del webhook corresponden a la misma API key, cotejar el secreto y verificar una entrega auténtica.
- Se actualizaron este documento y `docs/CHANGELOG.md`, con las skills Supabase y Humanizer. `.env.local` conservó su hash. La auditoría se limitó a lecturas y pruebas simuladas, sin QR, pagos, POST a Pey, activación ni cambios de base de datos. Tras cotejar el portal, el propietario puede autorizar de forma manual con `node --env-file=.env.local scripts/pey-authorize-local.mjs [id de negocio reservado] [id de propietario reservado] --confirm-portal-binding --live`. La emisión requiere además que el propietario habilite el interruptor y reinicie Next.js. [Procedimiento](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)


## 2026-12-03 · Codex · Corrección del UUID del propietario del piloto CoDi

- El registro de PostgreSQL mostró `Owner required`. La consulta del mismo predicado en Supabase Local devolvió falso para el UUID copiado y verdadero con el UUID registrado, `[id de propietario reservado]`. La diferencia estaba en el sufijo `b904fb` del identificador.
- La prueba del script con respuestas simuladas confirmó el envío de `p_business` y `p_actor` por nombre. El SQL registrado por PostgREST, las firmas instaladas y la ejecución de la función privada como `postgres` confirmaron el contrato de autorización. Se corrigieron los UUID en esta continuidad y se agregó la entrada del changelog. La autorización manual sigue pendiente.

## 2026-12-03 · Codex · Conciliación del primer pago real de VARK Pay

- El usuario cotejó la entrega en Webhook Logs de Pey para el IDC `[IDC reservado]`. Pey envió `bankAccountId: null` y VARK devolvió `400 invalid_payload` después de validar la firma. El parser suponía que ese campo tenía un ULID o estaba omitido. Se aceptó el nulo en QR para representar el destino implícito. El receptor conserva la verificación sobre los bytes originales y registra el campo rechazado sin guardar su valor.
- Se editaron `lib/integrations/pey/{payment-event,client}.ts` y `app/api/webhooks/pey/route.ts`. Se añadieron `lib/integrations/pey/decimal-amount.ts`, `scripts/pey-reconcile-local.mjs` y la migración `20261203194001_pey_qr_reconciliation_poll.sql`. El respaldo autentica el GET por IDC, conserva la precisión monetaria y aplica la evidencia mediante la conciliación atómica existente. La tabla de comprobaciones guarda el último resultado, el código de error, la fecha y el número de intentos. El proceso periódico queda disponible por separado con una fecha de corte explícita.
- Pasaron 17 pruebas del adaptador, TypeScript, ESLint, la compilación con Webpack, la comprobación de firma y parser con el formato aportado por el usuario y la suite SQL con datos ficticios en una base desechable, incluido el caso de entrega firmada posterior al respaldo. Tres pruebas de VARK Pay pasaron y el caso que requiere un fixture de base quedó omitido. La primera restauración de prueba requirió el rol local `supabase_admin`. La CLI rechazó `--stack` por requerir el backend experimental. La migración pasó con `--local` y quedó aplicada únicamente en Supabase Local.
- Se concilió solo la solicitud `[referencia reservada]` por GET autenticado del IDC. Pey confirmó `PAID` para la transacción `[referencia reservada]` a las 13:30:37 y VARK registró la conciliación a las 13:48:08, hora de Ciudad de México. La comprobación encontró un pago de caja verificado por $0.01 MXN, un evento aplicado y cero abonos a adeudos o entregas webhook persistidas para la transacción. La repetición dirigida no encontró una solicitud elegible. El proceso periódico no se inició. Se actualizaron esta continuidad, el changelog y la guía de Verify con revisión de Humanizer. [VARK Verify](VARK_VERIFY.md#respaldo-periódico-en-supabase-local)

## 2026-12-03 · Codex · Webhook, respaldo y estados de Cobros

- El webhook valida `metadata.externalMetadata.varkRequest` cuando Pey lo devuelve y lo compara con el IDC de la reserva. Las solicitudes por credenciales también exigen la referencia exacta. Una entrega firmada y consistente pasa la solicitud a `processing`. La consulta Bearer encuentra el mismo `transactionId` como `PAID` antes de aplicar el pago atómico con el motor de Verify.
- La migración aditiva `20261203195442_pey_verify_delivery_and_watch.sql` quedó instalada en Supabase Local. El respaldo reserva un IDC por vez, recupera reservas vencidas, espacia los reintentos según el último resultado y excluye las solicitudes confirmadas. El modo periódico consulta la ventana de 24 horas tras el vencimiento. El modo dirigido admite una solicitud antigua abierta. El proceso está disponible con `--watch`.
- En Cobros, el QR se oculta al recibir evidencia firmada o al vencer. El detalle muestra la recepción, la verificación y los casos de revisión sin confundirlos. La consulta de estado autenticada refresca la pantalla y reduce la frecuencia después del vencimiento. Se aplicaron Supabase, Supabase Postgres Best Practices, Design Taste, Emil Design Engineering, UI/UX Pro Max y Humanizer sobre los componentes existentes.
- Pasaron 17 pruebas del adaptador, 20 pruebas HTTP y de Cobros con Pey simulado y un stack desechable, la suite SQL aislada, TypeScript, ESLint y la compilación con Webpack. La suite comprobó la firma, la correlación por UUID, el cambio de estado visible, las reservas del respaldo y la ausencia de duplicados. Se editaron el receptor, el adaptador de eventos, la capa de Verify, el proceso local, los componentes de Cobros, las pruebas y la guía de Verify. Se conserva la primera operación real y todavía no se ha observado una entrega nueva de Pey con este código. [VARK Verify](VARK_VERIFY.md)

## 2026-12-03 · Codex · PR #1 incorporado en el proyecto principal

- El desarrollo continúa directamente en `D:\Hackathon`, en la rama `codex/pr-1-local`. Se comprobó el parche de `d105f8f` sobre el árbol de trabajo y se guardó el PR en `8841d3f2`. El parche conservó las entradas locales de ambos documentos y el commit contiene solo los cuatro archivos del PR.
- Pasaron las cuatro pruebas de Intelligence sin servicios. La prueba de JWT quedó omitida por falta de configuración del fixture. La comparación de hashes confirmó que los otros cambios locales y `.env.local` se conservaron. VARK Pay, VARK Verify, Pey y la configuración de Supabase quedaron intactos.

## 2026-12-03 · Codex · PR #2 incorporado en el proyecto principal

- Se incorporó `0eb1cc7` en `D:\Hackathon` desde `8841d3f2`. El commit `c69b0d8` conserva el workflow original y las entradas de ambos PR. La comparación de hashes confirmó que los archivos locales ajenos al PR, incluida `.env.local`, quedaron intactos.
- Pasaron la validación de YAML, ESLint, el contraste, las cuatro pruebas de Intelligence sin servicios, las 20 de voz y regresiones y el build de Webpack. Se omitió la prueba de JWT que requiere fixtures de Supabase. La compilación predeterminada de Turbopack falló al iniciar el proceso de PostCSS para `app/motion.css`. La matriz de GitHub Actions sigue pendiente de ejecución.

## 2026-12-03 · Codex · PR #6 incorporado en el proyecto principal

- Se recuperó `7e98e26a` de GitHub y se aplicó en `D:\Hackathon` sobre el PR #2. El commit `0f04654` de `codex/pr-6-local` conserva los trabajos previos y añade la normalización de retornos Auth, la prueba de redirecciones, la validación de la URL local de Mailpit y cuatro borradores de privacidad y cumplimiento. Se conservaron las entradas locales en ambos documentos de continuidad. Las migraciones y los controles RLS existentes no cambiaron.
- Pasaron las dos pruebas de Auth, las 17 del adaptador Pey, ESLint, TypeScript y Webpack. Dos cuentas ficticias con JWT comprobaron el aislamiento entre negocios y los permisos en Supabase desechable. Pasaron las suites SQL de multiempresa, VARK Verify y Pey. Mailpit sirvió una plantilla predeterminada en la primera corrida, por lo que se repitió Auth con autoconfirmación de los fixtures. La confirmación por enlace quedó pendiente. Los hashes confirmaron que se conservaron los archivos ajenos al PR, incluida la configuración local.

## 2026-12-03 · Codex · PR #9 incorporado en el proyecto principal

- Se recuperó `67420c5c` de GitHub y se incorporó directamente en `D:\Hackathon` como `717c4b8`, en `codex/pr-9-local`. Se conservaron las entradas de ambos historiales y los archivos ajenos al PR. La ruta pública se limita al archivo estático del procesador PCM. El acceso a Intelligence sigue protegido.
- Pasaron 21 pruebas de voz y regresiones, 4 de Intelligence, 2 de redirección, ESLint, TypeScript y el build con Webpack. Una comprobación de la máquina de estados verificó el envío único del final, la reanudación, el descarte del final tardío tras cancelar y la parada de la reproducción. El servidor local devolvió 200 para el procesador PCM y redirigió Intelligence a inicio de sesión. La prueba con JWT de Intelligence se omitió por falta del fixture. No se hizo una sesión de micrófono ni de Cartesia en vivo durante esta integración.

## 2026-12-02 · Codex · Operación del negocio

- Configuración y equipo quedan en `/app/negocio` y las invitaciones se aceptan en `/invitaciones` con un correo confirmado. Propietario y administrador cambian nombre, zona de Acuerdos y anticipación de avisos. Solo la persona propietaria invita, cambia permisos entre administrador y personal o retira membresías.
- Acuerdos muestra avisos automáticos para la siguiente cuota pendiente según la zona y anticipación del negocio. El recordatorio abre el borrador editable existente. El PR original usaba un margen de cinco minutos para todos los cobros pendientes. La integración local adapta ese margen para Pey, como se registra en la entrada siguiente.
- Los abonos manuales se revierten con VARK Confirm, motivo obligatorio y permiso de administración. Las dos partidas quedan en el historial. El saldo y las cuotas usan el importe neto y la evidencia de Verify conserva su estado. La cuenta de ingresos del día refleja los ajustes en la fecha de reversión.
- Archivos principales en `app/app/{negocio,acuerdos,adeudos}`, `app/invitaciones`, `lib/businesses`, `lib/domain/{agreements,debts}`, las dos migraciones del 2 de diciembre en la rama de origen y `tests/sql/business_operations.sql`. En la rama de origen pasaron ESLint, TypeScript dentro del build de Turbopack, contraste, once suites SQL y el recorrido de operación en Chromium con dos cuentas ficticias. Se verificó una ejecución de pg_cron. Las pruebas de Node sin integraciones externas pasaron en los 80 casos ejecutados.
- La verificación usó una instancia local dedicada. Al desplegar, aplicar las migraciones con el rol de migración de Supabase y verificar el trabajo `vark-expire-payment-requests` en Cron.

## 2026-12-03 · Codex · PR #3 integrado en el proyecto principal

- Se recuperó el PR de Se7en19 desde el commit `148eac592` y se integró en `codex/pr-3-local`, directamente en `D:\Hackathon`, sobre los PR #1, #2, #6 y #9. Se combinaron las entradas de documentación sin perder el historial local.
- La configuración y el equipo viven en `/app/negocio`. Los avisos de Acuerdos reutilizan el borrador editable. La reversión aplica a abonos manuales, exige permiso de administración y registra un movimiento compensatorio asociado al original.
- El QR deja de mostrarse al vencer. Supabase Cron conserva las solicitudes Pey abiertas durante 24 horas después del vencimiento y protege las reservas activas del respaldo. La hora bancaria sigue determinando si el pago se hizo dentro de la vigencia del QR. Los cobros ajenos a Pey conservan el margen original de cinco minutos.
- Se revisaron y aplicaron `20261203205710_operacion_negocio_pr3.sql` y `20261203205713_reversion_abonos_pr3.sql` en Supabase Local sobre su volumen existente. Cron reportó ejecuciones exitosas. La referencia `[referencia reservada]` sigue confirmada con un único abono de Pey.
- Pasaron las suites SQL de operación del negocio, aislamiento multiempresa, integridad de adeudos, checkout atómico, Acuerdos, VARK Confirm, VARK Verify y Pey. La suite de operación cubre pagos corroborados tarde, entregas duplicadas, pendientes por corroborar, reservas activas y pagos bancarios fuera de vigencia. También pasaron 44 pruebas de Node, contraste, TypeScript, ESLint y Webpack. Dos pruebas de Node que requieren servicios o fixtures específicos quedaron omitidas.
- Computer Use verificó el guardado de preferencias y la invitación, el borrador de Acuerdos y el saldo y el historial tras una reversión ficticia. Se usaron Auth y PostgreSQL de un stack local de pruebas.
- Pendiente para trasladar este commit a otro entorno: incluir primero la migración local de Verify `20261203195442_pey_verify_delivery_and_watch.sql` y sus prerrequisitos. Confirmar allí la disponibilidad de pg_cron y la supervisión del proceso `--watch`. Las pruebas de integración no emitieron QR ni enviaron solicitudes a Pey.

## 2026-12-02 · Codex · Evaluación de Intelligence

- Se corrigieron tres casos de cobro compuesto y adeudos nombrados, con sugerencias de fichas de clientes que requieren una selección. Pasaron el build, ESLint, ocho regresiones y nueve comprobaciones del corpus.
- La repetición local obtuvo 149/150 planes exactos y cero críticos con intérprete ideal. La ruta de GLM no estuvo disponible. Sigue pendiente el benchmark en vivo y se conserva el manifiesto histórico para recuperar los archivos exactos. [Resultados y alcance](VARK_ACTION_ENGINE.md#2026-12-02--reevaluación-del-motor-vigente)

## 2026-12-03 · Codex · PR #5 integrado en el proyecto principal

- Se integró el PR de Se7en19, origen `a5f5091f`, en `codex/pr-5-local` directamente en `D:\Hackathon`, sobre el PR #3. Se combinaron los historiales y se mantuvieron los reportes de abonos netos y reversiones en `lib/ai/tools.ts`.
- El Action Engine interpreta la partida a un adeudo en cobros compuestos CoDi y delimita su concepto. La nueva frase mantiene el bloqueo de otras órdenes en el mismo turno. El intérprete del panel reconoce «anota un adeudo». Para un apellido sin coincidencia, el panel pide elegir una ficha del negocio y el servidor vuelve a verificarla.
- `node scripts/benchmark/glm-current.mjs` evaluó los 150 casos sintéticos con un intérprete ideal. Obtuvo 149 planes exactos, cero críticos y 79 propuestas sujetas a confirmación. El caso `v2-132` devuelve una aclaración por ficha sin resolver. GLM y el Action Engine continúan en evaluación interna. La medición con GLM en vivo queda pendiente.
- Se recuperó el adaptador histórico de OpenRouter desde `90e4d38a` y se verificó contra su huella original. La prueba de integridad usa ese archivo de referencia. El adaptador local y el manifiesto quedaron intactos.
- Pasaron 89 pruebas de Node, cuatro suites SQL de contexto, VARK Confirm, operación y aislamiento multiempresa, TypeScript, ESLint y Webpack. Con dos negocios ficticios y JWT de Supabase Local se comprobó que una sugerencia no revela fichas ajenas, la selección conserva importe y vencimiento y la instrucción «Confirmo» no escribe un adeudo.
- Se usaron Supabase, Humanizer y UI/UX Pro Max. Los cambios se limitaron al intérprete, las herramientas, las pruebas de evaluación y su documentación. No se emitieron QR ni se contactó a Pey.

## 2026-12-02 · Codex · Portada y Resumen para revisión

- Se recuperó la interfaz de Portada y Resumen del respaldo del rediseño en una rama nueva. Se mantuvo el enlace al saldo, se adelantaron las acciones en móvil y se simplificó la navegación. El ajuste de carga respeta el movimiento reducido.
- Pasaron ESLint, build de Turbopack, TypeScript y la revisión de Chromium a cinco anchos. Se comprobó el enlace de salto y Axe a 390 y 1440 px. Falta una revisión con lector de pantalla y en teléfonos físicos. [Auditoría y capturas](DESIGN_ENGINEERING.md#2026-12-02--portada-y-resumen)

## 2026-12-03 · Codex · PR #4 integrado en el proyecto principal

- Se integró el commit `60a42ead` de Se7en19 en `codex/pr-4-local`, directamente en `D:\Hackathon` sobre los PR #3 y #5. El alcance incluye la portada, el Resumen, su indicador de carga, las superficies de navegación y las referencias visuales del PR.
- En el encabezado del Resumen se combinaron el diseño del PR y el acceso a Configurar negocio del PR #3. Se conservaron el selector de negocio, la actividad de abonos y reversiones, los accesos a Acuerdos y VARK Intelligence y las rutas autorizadas del servidor.
- Chromium verificó reflujo sin desbordamiento a 320, 390, 768, 1024 y 1440 px. Se inspeccionaron ambas pantallas a 390 y 1440 px. El foco llegó al contenido y a «Ver cómo funciona» desde el teclado. La sesión ficticia comprobó el cambio de negocio, el equipo, la consulta del corte en Intelligence, Acuerdos, Cobros y la redirección sin sesión.
- Pasaron 91 pruebas de Node, incluidas las de JWT de Supabase Local, y el contraste de foco y texto. ESLint, TypeScript y Webpack pasaron. Impeccable no reportó hallazgos en el escaneo estático de cuatro archivos de interfaz. Queda pendiente la revisión en teléfonos físicos y con lector de pantalla.
- No se modificaron `.env.local`, VARK Pay, VARK Verify ni Supabase remoto. La navegación de prueba solo usó negocios ficticios. [Método y cobertura](DESIGN_ENGINEERING.md#2026-12-03--integración-local-de-portada-y-resumen)

## 2026-12-02 · Codex · Reportes y preferencias

- Se agregaron `/app/reportes`, `/app/notificaciones` y `/app/preferencias`. El reporte de cartera usa datos autorizados y se descarga como CSV o se guarda como PDF desde el diálogo de impresión. Notificaciones muestra cuotas de hoy y adeudos vencidos. La preferencia de reproducción de Voice es personal y se guarda en Supabase.
- Pasaron ESLint, TypeScript y Turbopack. En Chromium se verificaron CSV, PDF, permisos de exportación, aviso de adeudo y persistencia de la preferencia. La prueba SQL verificó el aislamiento por cuenta. Aplicar la migración de preferencias antes de usar estas pantallas.

## 2026-12-03 · Codex · PR #7 integrado en el proyecto principal

- Se integró el PR de Se7en19 desde `c7306743` en `codex/pr-7-local`, sobre los PR #3, #4 y #5, directamente en `D:\Hackathon`.
- El Resumen conserva el selector, Configurar negocio y VARK Intelligence. Los accesos nuevos abren Reportes, Notificaciones y Mis preferencias. El retorno desde preferencias conserva el negocio elegido. El CSV rechaza selecciones ambiguas y respeta el permiso del negocio activo.
- La migración `20261204023509_preferencias_usuario_pr7.sql` quedó aplicada únicamente en Supabase Local. RLS limita las preferencias a su titular. Los avisos internos muestran adeudos vencidos y cuotas de hoy.
- Pasaron 92 pruebas de Node y las suites SQL de preferencias, multiempresa y operación del negocio. HTTP comprobó exportación autorizada, denegación entre negocios y redirección sin sesión. Chromium verificó reflujo a 320, 390, 768 y 1440 px, un aviso vencido y la persistencia de la preferencia manual.
- Se generó y revisó el PDF de prueba con el motor de impresión de Chromium a partir del reporte autenticado. La vista previa del navegador integrado no respondió. Pasaron contraste, TypeScript, ESLint y Webpack. No se enviaron cobros.

## 2026-12-02 · Codex · Rendimiento y pruebas locales

- Se corrigió el salto de contenido de Resumen y se pasó el conteo de clientes con saldo a PostgreSQL bajo RLS. Se añadió una prueba de carga local y se habilitó un puerto configurable para los recorridos con JWT.
- Pasaron 101 pruebas de Node con integraciones, SQL, contraste, ESLint y Turbopack. La prueba de carga registró 120 respuestas HTTP 200. El CLS de Resumen pasó de 0.148 a 0 en Chromium móvil emulado. Falta medir en dispositivos físicos y recoger métricas de campo. [Resultados](RENDIMIENTO_LOCAL.md)

## 2026-12-03 · Codex · PR #8 integrado en el proyecto principal

- Se integró el PR #8 de Se7en19 desde `ff67439c` en `codex/pr-8-local`, directamente en `D:\Hackathon`. Se conservaron los ocho PR anteriores y los accesos del Resumen a Configuración, Reportes, avisos, preferencias, Acuerdos e Intelligence.
- El conteo ahora usa una sola RPC con permisos del usuario. RLS conserva el aislamiento. Una prueba con 260 adeudos de la misma ficha, una segunda ficha con saldo y otra liquidada devolvió dos clientes en el negocio autorizado y cero al consultar desde otro usuario.
- La tarjeta de Intelligence carga junto a los indicadores. Chromium comprobó reflujo a 320, 390, 768, 1024 y 1440 px, cambio de negocio, estado de abono sin saldo y continuidad de Reportes e Intelligence.
- Se aplicó `20261204024559_conteo_clientes_con_saldo_pr8.sql` solo en Supabase Local. Pasaron 99 pruebas de Node, cinco suites SQL, contraste, TypeScript, ESLint y Webpack. Las 120 solicitudes respondieron HTTP 200. El p95 local fue de 126 ms para la portada y 422 ms para el Resumen autenticado. Esta corrida no volvió a medir CLS ni INP. [Método y muestra](RENDIMIENTO_LOCAL.md)

## 2026-12-03 · Codex · Continuidad del PR #9 de VARK Voice

- El PR #9 original de Se7en19, `67420c5c`, ya estaba incorporado en `717c4b89`. Se compararon los archivos originales de voz y se avanzó `codex/pr-9-local` hasta `29d627e1` directamente en `D:\Hackathon`. Se mantuvieron los nueve PR y las preferencias del PR #7.
- El límite del turno detiene pistas, procesador y trama de audio antes de esperar el cierre del proveedor. La transcripción final en tránsito puede enviarse una sola vez. Los parciales y las tramas tardías se descartan. La reproducción manual suspende el micrófono y respeta la selección de reproducción automática o manual.
- Pasaron 101 pruebas de Node con JWT del stack ficticio y proveedores simulados. Se comprobaron cancelación, final vacío, cierre por límite, duplicados, contraste, TypeScript, ESLint y Webpack. El procesador PCM devolvió HTTP 200 y la ruta de Intelligence redirigió sin sesión.
- Chromium comprobó la interfaz de voz a 320, 390, 768 y 1440 px, el control de revisión editable por teclado y la preferencia manual persistida. Se usaron Humanizer, UI/UX Pro Max, Emil Design Engineering y Computer Use. Queda pendiente repetir el recorrido con micrófono físico y Cartesia en vivo.

## 2026-12-03 · Codex · Reintento de verificación CoDi desde Cobros

- El webhook de Pey podía guardar la recepción y no obtener corroboración. El GET que usaba Cobros solo leía el estado. Una comprobación de solo lectura confirmó que la referencia [referencia reservada] tenía una recepción, cero intentos de respaldo y cero evidencia. Se conservó ese estado al cerrar el trabajo.
- Cobros consulta el respaldo de solicitudes Pey ya recibidas en primer plano, hasta 24 horas después del vencimiento. La ruta verifica sesión y permisos. El servidor usa GET autenticado por IDC y la misma operación SQL de conciliación. El cliente vuelve a leer el historial, el importe, la evidencia y el saldo cuando se confirma. El vencimiento sigue ocultando el QR.
- La migración 20261204030614_pey_verify_status_retry.sql comparte la reserva del proceso periódico y aplica una espera de un minuto tras una respuesta sin pago. Los fallos de Pey esperan hasta 15 minutos. El botón «Reintentar verificación» consulta la misma solicitud y respeta la espera. La emisión y el webhook se conservaron.
- Pasaron 19 pruebas de interfaz y adaptador, 16 pruebas HTTP con respuestas ficticias, las suites SQL de Pey, VARK Verify y Operación, contraste, ESLint, TypeScript y Webpack. Chromium pasó de «Pago recibido» a «Pago verificado» sin recargar y mostró evidencia. También comprobó el error recuperable, el reintento por teclado y «Pago vencido». Dos reintentos concurrentes y un webhook posterior dejaron un solo evento aplicado, una sola transición confirmada y un solo abono ficticio. El saldo de prueba pasó de $12.34 a $12.33.
- La migración queda pendiente en la base local habitual. Se detectaron servidores de desarrollo activos y una pestaña abierta podría disparar la conciliación de la referencia que se pidió conservar. No se modificaron credenciales, cuentas ni configuración de Pey.

## 2026-12-03 · Codex · Rama de integración para GitHub

- La rama codex/integracion-final conserva los nueve PR, las mejoras locales de Cobros, VARK Verify, el adaptador Pey y sus migraciones, scripts y pruebas.
- Se validó la versión consolidada con 119 pruebas Node, 16 HTTP con Pey simulado, 13 suites SQL, contraste, TypeScript, ESLint y Webpack. La evaluación sintética obtuvo 149 coincidencias de 150 sin errores críticos. El primer intento HTTP dejó seis eventos ficticios en la base local habitual por la URL incluida al compilar. Se conservaron esos registros y se repitió la suite HTTP con una compilación apuntada al entorno ficticio. La publicación excluye el entorno local y reserva los identificadores de la operación, la cuenta del piloto y el túnel en la documentación. Queda pendiente revisar el Pull Request antes de integrarlo en main.

## 2026-12-04 · Antigravity (Gemini 4 Hydrogen) · VARK AI Experience (botón flotante y mini chat global)

- Se incorporó el acceso global persistente de VARK AI en todas las rutas autenticadas bajo `/app` mediante `app/app/layout.tsx`, `components/intelligence/assistant-provider.tsx`, `components/intelligence/mini-chat.tsx` y `components/intelligence/message-view.tsx`.
- El proveedor compartido unifica la conversación, el `scope` de PostgreSQL, el borrador en `sessionStorage`, el audio de VARK Voice y la revisión en VARK Confirm entre el mini chat y la vista completa de `/app/inteligencia`. Al abrir una propuesta desde el mini chat, VARK Confirm sigue siendo la única ruta de autorización y actualiza la ruta subyacente con `router.refresh()`.
- Se añadió `lib/ai/context.ts` para resolver y validar en el servidor el contexto de navegación (`resumen`, `clientes`, `adeudos`, `acuerdos`, `cobros`, `configuracion`, `reportes`, `notificaciones`, `preferencias`, `inteligencia`). El contexto orienta la bienvenida, las consultas sugeridas y las aclaraciones sin alterar permisos ni saltarse confirmaciones.
- Se ajustó `components/voice/vark-voice.tsx` con una variante `compact`, se añadió transición origin-aware en `app/motion.css`, se reservó margen inferior para el botón flotante en `components/workspace-shell.tsx` y en las pantallas de reportes, notificaciones y preferencias, y se revalidó el layout en `app/app/preferencias/actions.ts` y `lib/businesses/actions.ts`.
- Verificación ejecutada tras la última edición: `npx eslint app components lib tests scripts` (0 errores), `npx tsc --noEmit` (0 errores), `node tests/ui/focus-contrast.mjs` (foco 5.26:1 / 10.02:1 y texto/estados correctos), `npm run test:voice` (25/25), `npm run test:action` (44/44), `tests/payments/vark-intelligence.test.mjs` con JWT reales de Supabase Local (6/6 sin omitidos) y `npm run build` con Turbopack (compilación de producción exitosa). Nota: `npm run lint` sin ruta falla únicamente por el archivo temporal preexistente `supabase/.temp/release-scan.cjs`.
- En navegador sobre `http://localhost:3000` con cuenta ficticia eliminada al concluir (`Abarrotes La Prueba` y `Taller El Sol`), se verificaron visibilidad en las secciones autenticadas, consulta real en el mini chat (`$350.00 MXN`), conservación del historial al navegar, cancelación desde VARK Confirm sin alta indebida, expansión a `/app/inteligencia`, aislamiento entre negocios (`$0.00 MXN`) y vista móvil `390x844` sin desbordamiento. El ajuste posterior del placeholder y espaciado del compositor móvil se validó con compilación, tipos, lint y suites automatizadas; queda pendiente su captura visual en móvil real.
- Skills aplicadas: `humanizer`, `impeccable`, `design-taste-frontend` y `emil-design-eng`. Siguiente paso: revisar los cambios en `codex/integracion-final` y validar con micrófono físico en dispositivo móvil.

## 2026-12-04 · Antigravity · Comprensión de Intelligence, VARK Confirm móvil y sincronización multidispositivo de VARK Pay

- **Comprensión de VARK Intelligence (`lib/ai/language.ts`, `lib/ai/tools.ts`, `lib/ai/actions.ts`):** se amplió `spokenAmount` para importes decimales dictados en palabras (por ejemplo, `"concepto reparación de precio cero punto cero un pesos"` -> `"0.01"` y concepto `"reparación"`), corrección contextual de errores comunes de transcripción (`normalizeSpeech`), separación de consultas operativas (`"¿Cuánto me ha entrado hoy?"`, `"Quiero saber cuánto me deben."`), instrucciones incompletas (`"Anota que el cliente quedó pendiente."` solicitando el dato faltante sin inventar cifras) y resolución de seguimiento por turno y selección (`resolveContextualFollowup`). Se conservaron intactos `semantic-interpreter.mjs`, `financial-validator.mjs`, `interpretation-schema.mjs` y las autorizaciones obligatorias de VARK Confirm.
- **Deslizador VARK Confirm móvil (`components/confirm/authorize-control.tsx`, `app/globals.css`, `app/motion.css`):** se corrigió la carrera entre `onLostPointerCapture` y `pointerup`, se aplicó `touch-action: none` y `overflow: hidden` en la pista y perilla para evitar conflictos con el scroll vertical, se amplió la tolerancia vertical (`verticalTolerancePx = 56`) y seguimiento global en `window`, se añadió barra de progreso proporcional (`.vark-authorize-fill`) con indicación al alcanzar 90 % y retroceso limpio al soltar antes o cancelar. La validación final sigue ejecutándose en el servidor.
- **Sincronización multidispositivo VARK Pay (`lib/payments/active-rules.ts`, `lib/payments/active.ts`, `lib/payments/requests.ts`, `app/api/pay/active/route.ts`, `components/checkout/payment-sync.tsx`, `components/checkout/active-payments.tsx`, `app/app/cobros/page.tsx`, `app/app/page.tsx`):** las solicitudes activas (`pending` y `processing`, más vencidas/confirmadas recientes) y su QR CoDi ahora se consultan por negocio mediante `readActivePaymentSnapshot` y `/api/pay/active`, se muestran en `/app/cobros` (Captura y Pagos) y en `/app` (Resumen), y se actualizan automáticamente en todos los dispositivos autenticados del negocio con suscripción Supabase Realtime (`postgres_changes` filtrados por `business_id`) más respaldo por sondeo autenticado, eventos de red (`online`/`offline`/`focus`) y cambio de visibilidad de pestaña. `components/checkout/payment-auto-refresh.tsx` conservó su contrato exacto de dependencias para `payment-refresh.test.mjs`, añadiendo `PaymentDetailRealtimeBridge` como compañero en `?pago=<id>`.
- **Verificación tras la última edición:** `npx tsc --noEmit` (0 errores), `npx eslint app components lib tests scripts` (0 errores), `node tests/ui/focus-contrast.mjs` (OK, 5.26:1 / 10.02:1), `node --test tests/payments/payment-refresh.test.mjs` (2/2), `npm run test:pey` (17/17), `npm run test:pay` con Supabase Local (5/5, incluyendo la nueva prueba de sincronización multidispositivo, aislamiento entre negocios y vencimiento), `npm run test:intelligence` con JWT reales de Supabase Local (7/7, 0 omitidos), `npm run test:action` (44/44), `npm run test:voice` (25/25) y `npm run build` con Turbopack (éxito).
- **Verificación en navegador (`http://127.0.0.1:3000`, cuenta QA temporal en Supabase Local):** con `next start` se verificó la comprensión de los cuatro enunciados de Intelligence y la prueba del deslizador VARK Confirm en viewport móvil `390x844` (retroceso al soltar en ~47.5 % y autorización exitosa al completar >95 %). Con `next dev` y override únicamente en memoria de proceso para simulación local de VARK Pay (sin modificar `.env.local`), se verificó la generación de un QR CoDi simulado (`$120.50 MXN`, `"Prueba QR Multi"`), su aparición inmediata en otra pestaña (`/app/cobros` y `/app`), su persistencia tras recargar, el aislamiento en un segundo negocio y la actualización automática a `"Confirmado · Simulación local"` en ambas pestañas sin recargar tras simular `ingest_verify_local`. No se ejecutaron cobros reales en Pey ni se tocó `.env.local` ni Supabase remoto.
- **Pendientes:** validar el gesto táctil físico en Android Chrome e iPhone Safari reales y probar el flujo multidispositivo con un QR emitido por Pey real cuando se autorice un cobro piloto en el entorno correspondiente. Siguiente paso: revisar los cambios en `codex/integracion-final` y validar en dispositivos físicos.

## 2026-12-04 · Antigravity · Activación permanente de GLM 5.3 Flash como cerebro conversacional de VARK AI (Prompt 022)

- **Cliente y activación permanente (`lib/ai/openrouter.server.mjs`, `lib/voice/demo.ts`):** se añadieron `glmPrimaryStatus` y `createGlmRuntime` / `defaultGlmRuntime` apuntando permanentemente a `z-ai/glm-5.3-flash` en OpenRouter (`fireworks/flex`, `zdr: true`, `allow_fallbacks: false`, `max_price: 0.075 / 0.25`, `timeout: 9000 ms`, reintento único ante HTTP `429` y detección explícita de cuota/límite `budget_exhausted` sin simular respuestas). `openShadow` se conservó compatible con los benchmarks históricos, mientras `voiceDemoEnabled()` se apaga automáticamente cuando GLM primario está activo para no ocultar el motor real.
- **Cerebro conversacional y validación (`lib/ai/glm-brain.ts`, `lib/ai/actions.ts`, `lib/ai/contracts.ts`, `lib/ai/language.ts`, `lib/ai/risk.ts`, `lib/ai/tools.ts`):**
  - `interpretTurn` enruta todas las conversaciones reales del mini chat, la vista completa `/app/inteligencia` y `interpretVoiceTurn` por `interpretWithGlmBrain` y `composeGroundedGlmReply`, compartiendo contexto, historial de turnos (`Slots.turns`, tope de 5,200 bytes en PostgreSQL) y el mismo `scope`.
  - Se añadieron las herramientas de solo lectura `topDebtors` ("¿Quién me debe más dinero?"), `pendingCustomers` ("¿Qué clientes tengo pendientes?") y ventana reciente de 7 días en `income` usando `ai_income_day` y `listDebts` bajo RLS.
  - Se conservó la barrera de seguridad del servidor: guardias previos para bloqueos/pausas (`blocked`/`cancel`), validación monetaria contra evidencia textual o borrador activo (`extractInstructionAmounts`), verificación de CoDi explícito, bloqueo de respuestas de lectura con cifras inventadas (`verifyGroundedCurrency`), prohibición de autoautorización y uso obligatorio de VARK Confirm. Los archivos congelados (`semantic-interpreter.mjs`, `financial-validator.mjs`, `interpretation-schema.mjs`) quedaron intactos.
- **Benchmarks y verificación tras el último cambio de código:**
  - `tsc=0`, `npx eslint app components lib tests scripts` (`0`), `node tests/ui/focus-contrast.mjs` (`5.26:1 / 10.02:1`), `node --test tests/payments/vark-glm.test.mjs` (`10/10`), `npm run test:intelligence` con JWT reales (`7/7`, `0` omitidos), `npm run test:pay` (`5/5`), `npm run test:pey` (`17/17`), `npm run test:action` (`44/44`), `npm run test:voice` (`25/25`) y `npm run build` con Turbopack (éxito).
  - Benchmark local `node scripts/benchmark/glm-current.mjs`: `149/150` exactos, `0` críticos, `79` propuestas (`150/150` evaluados). *Nota:* `npm run eval:action2` permanece bloqueado desde el Prompt 020.6 porque verifica hashes de `language.ts`, `openrouter.server.mjs` y `action-engine.mjs` vivos contra el manifiesto congelado de 020.4.2.
  - Benchmark en vivo `scripts/benchmark/glm-primary-eval.mjs` sobre OpenRouter (`z-ai/glm-5.3-flash`, `fireworks/flex`): `18/18` aprobados (frente a `6/18` del intérprete determinista previo), `0` alucinaciones, `0` errores críticos, latencia `p50 1,894 ms` / `p95 2,326 ms`, `22,285` tokens de entrada, `1,830` tokens de salida y costo `USD 0.0021289`.
  - Consumo total conciliado de OpenRouter en todas las corridas en vivo y prueba de navegador: `monthlyUsed` pasó de `USD 0.00020515` a `USD 0.00783855` (gasto neto de `USD 0.00763340`, saldo disponible `USD 4.949193338` de `USD 1.00` límite de clave).
  - Prueba en navegador sobre `next start` (`127.0.0.1:3000`, `Taller GLM QA` con `Carlos` y `Elena`): se comprobaron los 10 turnos naturales entre mini chat (`/app`) y `/app/inteligencia`, alta autorizada de dos adeudos en VARK Confirm (`$350.00 MXN` + `$200.00 MXN` = `$550.00 MXN`), consulta real de saldo/top deudor/pendientes (`$550.00 MXN`), cancelación limpia (`"No, mejor espera, todavía no"`), explicación CoDi sin escrituras y borrador `"concepto reparación de precio cero punto cero un pesos"` (`$0.01 MXN`). Los logs de servidor confirmaron `mode: 'glm'` con telemetría sin secretos ni datos sensibles.
- **Pendientes:** recargar créditos de voz en Cartesia si se requiere probar TTS hablado en vivo (la prueba en navegador mostró `"Se agotó el presupuesto mensual de voz."` en la síntesis de audio local sin afectar texto/herramientas ni entrada de teclado) y ejecutar el recorrido físico en dispositivos móviles con micrófono real. Siguiente paso: revisar los cambios en `codex/integracion-final` y validar la voz hablada al renovar presupuesto de Cartesia.

## 2026-12-04 · Antigravity · Exclusión de cobros antiguos (`[referencia reservada]`) y transición directa de VARK Confirm a QR CoDi (Prompt 023)

- **Investigación y corrección de `[referencia reservada]` (`lib/payments/active-rules.ts`):** se comprobó que `[referencia reservada]` (`[id de solicitud reservado]`) corresponde a un registro antiguo de prueba de `$0.01 MXN` creado el `2026-12-04T02:58:45Z` y vencido a las `03:05:45Z`, que permanecía en `state = 'processing'` con `0` eventos en `payment_events` y sin `confirmed_at`. Aparecía en el panel multidispositivo porque `activeWindowMatch` incluía todo registro en `'processing'` sin límite de vigencia. Se restringió la ventana activa de `'processing'` al margen operativo (`lateWebhookMarginMs`, 5 minutos después del vencimiento) y la de `'expired'` a 2 minutos sin QR (`qrImage: null`). Con ello `[referencia reservada]` dejó de aparecer en `/app`, `/app/cobros` (Captura) y `/api/pay/active` (`cero cobros activos para el folio de prueba`), conservando intactos el historial en `payment_requests`, eventos, saldos y registros reales de Pey (`[referencia reservada]`, `[referencia reservada]`, `[referencia reservada]`, `[referencia reservada]`, `[referencia reservada]`).
- **Transición directa de VARK Confirm al QR CoDi (`lib/payments/codi-draft.ts`, `lib/payments/codi-issue.ts`, `lib/payments/pey-actions.ts`, `lib/ai/actions.ts`, `lib/ai/contracts.ts`, `lib/ai/tools.ts`, `components/confirm/vark-confirm.tsx`, `components/intelligence/assistant-provider.tsx`):**
  - Al deslizar para autorizar en VARK Confirm una propuesta `checkout` con `method === 'codi'`, `confirmOffer` valida la propuesta (`ai_confirm_reviewed` + `readAiCheckoutDraft`) y emite el QR mediante `issueCodiQrForConfirmedDraft` (`createLocalRequest` o `createPeyRequest`) usando `offer.id` como clave de idempotencia `p_key`, evitando duplicados ante doble deslizamiento o reintentos.
  - Cuando el servidor confirma la creación (`href` válido y `qrStatus !== 'failed'`), devuelve `redirectTo` y el cliente cierra VARK Confirm y el mini chat y navega automáticamente a `/app/cobros?negocio=...&pago=...` sin mostrar ni exigir el botón «Listo». Si la creación falla o CoDi no está habilitado, VARK Confirm permanece abierto mostrando el error sin navegar y ofrece «Reintentar», «Cancelar», «Corregir» y el enlace al borrador. Las operaciones no CoDi conservan su flujo y botón «Listo».
- **Verificación tras la última edición:** `tsc=0`, `npx eslint app components lib tests scripts` (`0`), `focus-contrast.mjs` OK, `payment-refresh.test.mjs` (`2/2`), `npm run test:pey` (`17/17`), `npm run test:pay` (`6/6`, incluyendo exclusión de solicitudes antiguas vencidas, idempotencia concurrente por `p_key`, `buildCoDiFormDataFromDraft` y comportamiento VM de `VarkConfirm` con y sin `redirectTo` y recuperación ante error), `npm run test:intelligence` (`7/7`, `0` omitidos), `vark-glm.test.mjs` (`10/10`), `npm run test:action` (`44/44`), `npm run test:voice` (`25/25`), comprobación directa en Supabase Local de `[referencia reservada]` (`cero cobros activos para el folio de prueba`, `histórico conservado en processing`) y `npm run build` con Turbopack (éxito).
- **Verificación en navegador (`http://127.0.0.1:3100`):** comprobada ausencia de `[referencia reservada]` en `/app` y `/app/cobros`, deslizamiento móvil `390x844` en mini chat CoDi con bloqueo seguro sin navegación al rechazar negocio fuera de piloto, cancelación limpia sin duplicados y control no CoDi (`Registra un cliente llamado Prueba No CoDi`) conservando «Operación autorizada» y «Listo».
- **Pendientes:** probar la redirección automática completa en navegador con un cobro CoDi real en un negocio piloto autorizado o en entorno local con `next dev` exclusivo y comprobar físicamente en Android Chrome e iPhone Safari reales. Siguiente paso: revisar el diff en `codex/integracion-final` y verificar la demo de punta a punta en el servidor dev local del usuario.

## 2026-12-04 · Codex · Publicación del estado de VARK AI

- Se preparó la actualización de la rama existente codex/integracion-final para el PR #10 hacia main. El fetch previo confirmó que la rama coincidía con GitHub y que main era ancestro. El relevo anterior de Antigravity dejó el mini chat contextual, GLM, la autorización táctil y la sincronización de cobros implementados.
- El conjunto de publicación comprende 44 archivos de rutas, componentes, IA, voz, cobros, pruebas y documentación. Se preservaron las migraciones y la operación del negocio incluidas en los commits anteriores. Los valores del piloto y del túnel quedan reservados en la copia publicable. Las versiones originales de los documentos y del comentario de prueba quedaron bajo supabase/.temp/, fuera de Git. El JSON generado de la evaluación en vivo quedó en local.
- Pasaron 126 pruebas de Node, sin omisiones, con JWT locales para inteligencia, cobros y acuerdos. Pasaron también Auth y PostgREST, las 13 suites SQL, TypeScript, contraste y el build de producción con Webpack. Para dos suites SQL se apartó el piloto dentro de una transacción con rollback. La migración de reintento Pey se validó en esa misma modalidad.
- El lint completo encontró dos reglas incumplidas en un script preexistente de supabase/.temp/. El lint pasó al excluir ese directorio. Turbopack falló al iniciar el proceso de PostCSS. El benchmark congelado rechazó su manifiesto y el evaluador sintético vigente obtuvo 149/150 sin errores críticos.
- Se usaron Supabase para acotar las pruebas al stack local y Humanizer para revisar la bitácora. Quedan pendientes la suite HTTP de webhooks en una instancia desechable, la verificación de proveedores en vivo, las pruebas con dispositivos físicos y la revisión del PR. Supabase remoto queda fuera de la publicación.

## 2026-12-04 · Codex · Rediseño evolutivo local

- Trabajó en D:\Hackathon, en codex/integracion-final sobre 16253eab. El árbol local contiene el rediseño y conserva el resultado de benchmark que ya estaba sin seguimiento. No se hicieron commits, push, merges ni despliegues.
- Reorganizó la cabecera, el selector, la navegación móvil, el Resumen, Intelligence y el mini chat. El indicador «Cobrado hoy» usa ai_income_day, la consulta de ingresos que ya emplea el asistente. El diagnóstico y las decisiones por superficie están en [Diseño y auditoría](DESIGN_ENGINEERING.md#2026-12-04--rediseño-evolutivo-de-vark-ai).
- Actualizó la presentación en app/app/ y app/page.tsx y componentes de autenticación, clientes, adeudos, cobros, conciliación, conversación, voz y confirmación. Los estilos viven en app/globals.css y app/motion.css. Los contratos del motor, las acciones financieras y las migraciones se conservaron. El trabajo de prueba usó Supabase Local con proveedores externos desactivados.
- Reescribió la dirección en DESIGN.md, ajustó AGENTS.md y PRODUCT.md, y actualizó el sistema de diseño, la guía UX/UI, el movimiento y la bitácora de decisiones. La guía visual permite evolucionar layouts, jerarquía, navegación y componentes.
- Pasaron 126 pruebas de Node sin omisiones, Auth y PostgREST locales con JWT, seis suites SQL de aislamiento, Intelligence, Confirm, Verify, Voice y preferencias, TypeScript, contraste y el build de producción con Webpack. El lint del proyecto pasó al excluir supabase/.temp/. El lint completo detectó dos importaciones en un archivo temporal preexistente. El detector final de Impeccable devolvió cero hallazgos.
- Chromium verificó la consulta de saldo en mini chat, la expansión con historial y borrador, el deslizamiento táctil parcial, la autorización por botón de un alta ficticia, el foco con Escape, movimiento reducido, login, búsqueda, cambio de negocio y guardado de preferencias. Un pago ficticio se confirmó con evidencia visible y el QR se retiró sin recargar. El borrador manual conserva concepto e importe al regresar de la revisión. La captura manual sin enviar sigue perdiéndose con una recarga completa, comportamiento previo del formulario.
- Las comprobaciones con micrófono y tacto físicos, Safari/Firefox y proveedores en vivo quedan para una etapa autorizada. Las capturas y mediciones locales se guardan en build/vark-redesign-qa/, fuera de Git.
- Chromium completó 144 mediciones del build de producción a 360, 390, 768, 1024, 1280 y 1440 px. Las vistas medidas respondieron 200, sin desbordamiento horizontal ni errores de JavaScript registrados.
- En simulación se verificó el QR ampliado y el pie de acciones de VARK Confirm en los mismos seis anchos. La propuesta de verificación se canceló desde el diálogo.

## 2026-12-04 · Codex · Revisión del PR #11

- GitHub confirmó el PR #11 de Se7en19:design/formal-y-seo hacia main. La cabecera es a9b90685, con cuatro commits y 45 archivos. El PR #10 sigue abierto y contiene 12 commits que main todavía no tiene.
- El árbol original quedó en codex/integracion-final, sobre 16253eab, con los cambios del rediseño local y el resultado de benchmark sin seguimiento conservados. El PR #11 toca 22 archivos ya modificados localmente. Git calculó un merge limpio contra 90e4d38a y nueve conflictos al compararlo con la cabecera publicada del PR #10. La auditoría se ejecutó en una copia aislada bajo build/pr11-auditoria/.
- El diff es principalmente visual, de movimiento y SEO. Conserva las dependencias, migraciones y lógica de negocio de su base. Esa base carece del mini chat, el motor conversacional GLM, la sincronización de cobros, reportes y preferencias del PR #10. La modificación del proxy excluye recursos públicos. Las páginas privadas probadas siguen redirigiendo sin sesión.
- La salida de producción confirmó que inicio de sesión y registro aparecen en el sitemap, tienen canonical y carecen de noindex. Inicio genera canonical, JSON-LD y Open Graph. Los recursos de SEO devolvieron 200 con un dominio ficticio configurado para la prueba.
- Pasaron ESLint, TypeScript, contraste, Auth y PostgREST con JWT locales y el build con Webpack. El build terminó tras reintentos de conexión a Google Fonts. Impeccable no reportó hallazgos en su comprobación de los archivos visuales seleccionados. Pasaron 101 de 102 pruebas automatizadas. El fallo del corpus congelado 020.4.2 se reproduce con los mismos archivos en main.
- La integración quedó pendiente por la indexación y la incompatibilidad con la base que contiene los avances del PR #10. Main conserva 90e4d38a. Se conservaron las credenciales, el entorno local y Supabase remoto.

- En Chromium se inspeccionaron Inicio, acceso, registro, Resumen, Clientes, Adeudos, Acuerdos, Cobros, Intelligence y el QR a 390, 768 y 1440 px. Ambas fuentes se cargaron y la regla contable y la revelación al desplazar respetaron el movimiento reducido. Las 30 mediciones quedaron sin desbordamiento horizontal ni excepciones de JavaScript registradas. Pay y Verify mostraron la evidencia de un pago ficticio. Confirm mostró su alternativa al gesto en los tres anchos y permitió cancelar. La voz se comprobó con la suite automática, sin micrófono ni proveedores activos.
- GitHub seguía mostrando abiertos ambos PR al cierre. GitHub CLI no estaba instalada. Se consultó la API pública y se actualizaron las referencias con Git. Queda pendiente acordar la base que preserve el PR #10 y corregir las rutas indexables de autenticación.

## 2026-12-04 · Codex · Rendimiento de navegación y movimiento

- Estado de partida y cierre en `D:\Hackathon`, rama `codex/integracion-final`, commit `16253eab`. Se preservaron las modificaciones locales del rediseño y el benchmark que estaba sin seguimiento. La optimización quedó en el árbol local.
- La respuesta inicial de los enlaces ya era rápida. El cambio de sección esperó la respuesta de servidor y reconstruyó el marco del panel. Se trasladaron la cabecera, el menú y el selector al layout persistente. Los enlaces conservaron el alcance de negocio, el prefetch automático y el estado real de `aria-current`. El destino pendiente se identifica al hacer clic. En una espera de más de 160 ms, el área central muestra una carga estática y oculta las cifras y acciones de la vista saliente. El mini chat y la navegación quedan operables.
- Se modificaron `app/app/layout.tsx`, las diez páginas del panel, `components/workspace-shell.tsx`, `components/workspace-content.tsx`, `components/business-selector.tsx`, `components/motion/navigation-progress.tsx`, `app/globals.css`, `app/motion.css` y la documentación. `tsconfig.json` excluye `build/`, donde las copias archivadas de otros commits provocaban errores de tipos ajenos al proyecto. Los cambios afectaron la presentación y navegación. Las validaciones de alcance, autorización, IA y pagos siguen en las mismas funciones de servidor.
- Se usaron Emil Design Engineering para las microinteracciones, React Best Practices para el alcance de la hidratación y React View Transitions para valorar el coste de una transición de ruta. El ensayo con Suspense global añadió unos 300 ms al contenido rápido. La implementación final usa la señal pendiente de Next.js y CSS local. El detalle de la escala y la medición está en [VARK Motion System](VARK_MOTION_SYSTEM.md#medición-local-del-4-de-diciembre-de-2026).
- Chromium midió 36 navegaciones por versión a 390, 768 y 1440 px. La mediana de ruta y primer contenido pasó de 100,5 a 67 ms. El p95 de feedback pasó de 96 a 7 ms. Con 700 ms de latencia simulada, el estado de carga apareció a los 168 ms y el mini chat se abrió a los 188 ms. El contenido llegó a los 738 ms. La espera observada de cuatro segundos no se reprodujo en local.
- Pasaron TypeScript, contraste, Webpack, ESLint con `supabase/.temp/` excluido y 126 pruebas de Node con JWT locales. El lint global conserva dos errores en un script temporal preexistente. `eval:action2` sigue rechazando el manifiesto del corpus congelado. Chromium comprobó lectura de saldo e historial del asistente, borradores, VARK Confirm táctil y alternativo, cambio de negocio, navegación simultánea, HTTP 404 para negocio ajeno, reducción de movimiento y verificación ficticia con retiro del QR.
- Las métricas y recorridos quedan en `build/motion-qa/`, fuera de Git. Si la espera de cuatro segundos persiste en el entorno de origen, el siguiente diagnóstico es cronometrar sus peticiones de Server Components y consultas. La medición actual usó datos ficticios y proveedores desactivados. Quedan pendientes el micrófono físico y la reproducción de audio en un dispositivo real.

## 2026-12-04 · Codex · Alcance de VARK Intelligence

- El trabajo está en `D:\Hackathon`, rama `codex/integracion-final`, sobre `16253eab`, junto con el rediseño y la optimización de navegación previos. Se conservó el árbol local.
- El plan de GLM admitía `answer` y `message` libres. También se podía generar texto al redactar una respuesta sobre herramientas, y el backend abría el turno antes de clasificar la petición. Ahora `domain.ts` define las guías, los rechazos y la evidencia por operación. `glm-brain.ts` recibe únicamente la solicitud actual y el contexto estructurado, valida una salida cerrada y clasifica `in_scope`, `needs_clarification` u `out_of_scope`. `actions.ts` devuelve guías y rechazos antes del despachador. Las respuestas financieras se forman en las herramientas y conservan sus verificaciones.
- `20261204205900_ai_domain_gate.sql` separa la reserva de cuota de la apertura del turno operativo. La reserva conserva la cuota de 12 solicitudes por minuto, sin caducar una revisión ni avanzar su versión. Solo el servidor puede iniciar un turno admitido tras comprobar la membresía, el alcance y la versión de los datos de conversación. Se cargó el SQL de esta migración y se recargó el esquema de PostgREST únicamente en el contenedor de Supabase Local. El registro de migraciones y las demás migraciones locales quedaron fuera de esa comprobación. La migración se puede volver a aplicar por el mecanismo habitual.
- Se ajustaron el intérprete determinista y el evaluador primario para el contrato nuevo. La política de [VARK Intelligence](VARK_INTELLIGENCE.md#política-de-alcance) quedó incorporada a `AGENTS.md`. Humanizer y la guía UX/UI orientaron los mensajes y Supabase guio la verificación local.
- Pasaron 141 pruebas con JWT locales, sin omisiones. Incluyen solicitudes ajenas y mixtas, operaciones vigentes y la revisión pendiente tras un rechazo. El control de sesión recuperó el mismo negocio y los mismos saldos, y la propuesta ficticia solo se autorizó con su huella desde VARK Confirm. El sondeo final con GLM clasificó ingresos y acuerdos, rechazó una pregunta general y bloqueó Python antes de llamar al proveedor. Solo se enviaron frases ficticias.
- Pasaron TypeScript, el build de producción con Webpack y ESLint con `supabase/.temp/` excluido. Chromium verificó saldo, rechazo del ejemplo de Python y nueva consulta al expandir del mini chat a Intelligence, en el mismo negocio y sin abrir una tarjeta de confirmación. El lint global sigue reportando dos errores preexistentes en `release-scan.cjs`. La comprobación de voz cubre la transcripción que llega al backend y la respuesta hablada generada por texto. El micrófono físico sigue pendiente.

## 2026-12-04 · Codex · VARK Resilient

- El trabajo continúa en `D:\Hackathon`, rama `codex/integracion-final`, sobre `16253eab`. Se preservaron los cambios locales de las tareas anteriores y el servidor existente del puerto 3000.
- `components/resilience/`, `lib/resilience/` y `app/api/connection/` aportan detección de red, verificación de sesión y negocio, actualización al recuperar y persistencia por pestaña. Se integraron en los formularios de Clientes, Adeudos, Acuerdos, Negocio, Preferencias, Cobros e Intelligence. Voice cierra las pistas al interrumpirse la red y conserva el parcial disponible para revisión. El panel tiene recuperación por sección y una pantalla pública cuando la PWA abre sin conexión.
- `app/api/recovery/` y `20261204212900_workspace_operation_outcome.sql` consultan el resultado de solicitudes por su clave y alcance. Una respuesta incierta mantiene el envío bloqueado hasta comprobar el resultado. Las claves existentes siguen protegiendo los reintentos explícitos. La función se cargó solo en Supabase Local para verificación, mediante SQL directo y recarga del esquema de PostgREST.
- Pasaron 145 pruebas automatizadas sin omisiones con JWT locales, TypeScript, contraste, Webpack y ESLint con `supabase/.temp/` excluido. Se recorrieron los escenarios de conexión normal, corte, recarga offline, latencia de 1.500 ms, servidor indisponible, recuperación y aislamiento en Chromium. Cobros, Abonos y Verify quedaron bloqueados durante el corte. El saldo y el estado de pago ficticio se conservaron hasta una respuesta autorizada. El detector de Impeccable quedó sin hallazgos en las superficies evaluadas.
- Las mediciones con CPU ×4 registraron LCP de 424, 272 y 336 ms, CLS de 0 y máximos de interacción de 72, 56 y 48 ms a 390, 768 y 1440 px. Los registros están en `build/resilient-qa/`. Quedan pendientes el INP de campo y las pruebas de instalación y micrófono en dispositivos físicos. [Diseño, estrategia y mediciones](VARK_RESILIENT.md).

## 2026-12-05 · Antigravity · VARK Dark y migración TTS a ElevenLabs

- **Estado real:** Se mantiene el trabajo en `D:\Hackathon` sobre la rama `codex/integracion-final`, preservando VARK Resilient, VARK Confirm, VARK Pay/Verify, GLM 5.3 Flash y Cartesia STT. No se modificó `.env.local`.
- **VARK Dark:** Se centralizó la paleta clara y oscura en [app/globals.css](../app/globals.css) bajo `@theme`, `:root[data-theme="dark"]` y respaldo `@media (prefers-color-scheme: dark)`. Se agregaron `lib/theme/theme.ts`, `components/theme/theme-provider.tsx` y `components/theme/theme-selector.tsx`. El script previo a la hidratación vive en [app/layout.tsx](../app/layout.tsx) con `suppressHydrationWarning`. Se separaron las superficies petróleo (`--color-petrol`, `--color-petrol-ink`, `--color-mint-ink`, `--color-action-ink`) para evitar pérdida de contraste en `VARK Confirm`, `.vark-fab`, tarjetas públicas y botones primarios. El diálogo QR en `components/checkout/codi-qr-panel.tsx` mantiene fondo oscuro en el diálogo y fondo blanco alrededor del código QR para lectura por cámara.
- **ElevenLabs TTS:** Se agregó `lib/voice/elevenlabs.ts` (`LgkUduUnNELIv0NBU2rV` Diana, `eleven_multilingual_v2`, `mp3_44100_128`, límite de 280 caracteres, abstracción `AudioCacheLookup` para futuras frases cacheadas). Se actualizó `lib/voice/config.ts` (`readElevenLabsConfig`), `lib/voice/server.ts` (`ttsState`, `speak`), `lib/voice/actions.ts`, `app/app/layout.tsx` (`voice.listen` separado de `voice.speaks`) y se creó la ruta autenticada [app/api/voice/tts/route.ts](../app/api/voice/tts/route.ts). En [components/voice/playback.tsx](../components/voice/playback.tsx) se agregaron pausa (`Pausar audio`), reanudación (`Reanudar audio`), detención (`Detener respuesta`), caché de `AudioBuffer` en memoria y errores en español para ElevenLabs. `.env.example`, [VARK_VOICE.md](VARK_VOICE.md), [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) y [DESIGN_ENGINEERING.md](DESIGN_ENGINEERING.md) quedaron actualizados.
- **Pruebas y verificaciones:**
  - `node --test tests/ui/theme.test.mjs`: 3/3 pasaron.
  - `node tests/ui/focus-contrast.mjs`: pasó para ambos temas (claro `5.51:1` / `10.90:1`; oscuro `11.16:1` / `11.83:1`).
  - `npm run test:voice`: 28/28 pasaron (incluyendo Cartesia STT, mocks de ElevenLabs, pausa/reanudación/detención y ausencia de claves en cliente).
  - `npm run test:pey`: 17/17 pasaron; `npm run test:action`: 44/44 pasaron; `tests/payments/vark-glm.test.mjs`: 10/10 pasaron; `npm run test:intelligence`: 6/8 (2 omitidas sin `--env-file=.env.local`); `npm run test:pay`: 4/6 (2 omitidas sin `--env-file=.env.local`).
  - `npx tsc --noEmit`, `npx eslint app components lib tests` y `npx next build --webpack`: pasaron sin errores ni advertencias.
  - **Navegador en vivo (`http://localhost:3000`):** Se comprobó `Claro`, `Oscuro`, persistencia al recargar y tras cerrar sesión, cero errores de consola, diseño en `1440px`, `768px` y `390px`, mini chat y `VARK Confirm` en oscuro. No pudieron probarse dentro del visor sandbox de navegador las APIs restringidas `page.emulateMedia()` ni `AudioContext.decodeAudioData()` directo en consola, ni el micrófono físico en navegador.
  - **Prueba real controlada de ElevenLabs TTS:** Una única solicitud autenticada a `POST /api/voice/tts` con `"Hola."` (5 créditos reservados de 6.19 disponibles en presupuesto local; 2 caracteres reportados por proveedor) devolvió HTTP `200`, `audio/mpeg`, `12 999` bytes (`49443304`, MP3 ID3v2.4) en `503 ms`. Una segunda llamada con `"Prueba larga de presupuesto agotado."` devolvió HTTP `402` `{"error":"budget"}`.
- **Pendientes y siguiente paso:** Probar en Chrome de escritorio o dispositivo móvil el cambio en vivo de `Automático` al cambiar el tema del sistema operativo, el audio reproducido en altavoz/Web Audio con pausa y reanudación manual (cuando el presupuesto mensual `VARK_VOICE_CREDIT_BUDGET` tenga saldo suficiente o en el siguiente ciclo) y el micrófono físico de Cartesia STT. Nota: la tabla local `vark_ai_private.voice_usage` quedó en `998.81` de `1 000` créditos del mes tras las pruebas previas de Cartesia más los 5 créditos de esta prueba; en un entorno nuevo o ajustando `VARK_VOICE_CREDIT_BUDGET` en `.env.local` se habilita audio de respuestas completas.

## 2026-12-05 · Antigravity · Eliminación del límite mensual interno de 1,000 créditos de voz

- **Estado real:** Se mantiene el trabajo en `D:\Hackathon` sobre la rama `codex/integracion-final`, sin modificar `.env.local`, GLM, Cartesia STT, VARK Confirm, VARK Pay, VARK Verify ni reglas RLS/Auth.
- **Límite eliminado y telemetría:** Se identificó el tope de `1,000` créditos en `20261130060000_vark_voice_usage.sql` (`PT402` sobre la suma mensual), `lib/voice/credits.ts` (`defaultBudget`/`readBudget`), `lib/voice/config.ts`, `lib/voice/server.ts`, `lib/voice/actions.ts`, `app/api/voice/tts/route.ts`, `components/voice/playback.tsx` y `.env.example`. Se creó y aplicó en Supabase Local la migración incremental [20261205031000_vark_voice_remove_monthly_budget.sql](../supabase/migrations/20261205031000_vark_voice_remove_monthly_budget.sql), que conserva `vark_ai_private.voice_usage` únicamente para observabilidad (`provider`, `model`, `characters_sent`, `provider_characters`, `status`, `error_code`, `latency_ms`) y mantiene la protección de 12 TTS y 6 STT por usuario y minuto (`PT429`).
- **Protecciones y cuota del proveedor:** `lib/voice/elevenlabs.ts` expone `fetchElevenLabsSubscription` (lectura opcional `/v1/user/subscription` sin simular saldos ni bloquear TTS si la clave carece de `user_read`). `lib/voice/server.ts` añade deduplicación concurrente (`inFlightSpeech`), mantiene el tope de 280 caracteres y delega la cuota real de consumo a ElevenLabs. `components/voice/playback.tsx` diferencia cuota real agotada (`credits`), `rate_limit`, `rate`, clave inválida (`unauthorized`), error de conexión/proveedor (`provider`/`timeout`) y falta de disponibilidad, manteniendo intacta la respuesta escrita de Intelligence.
- **Pruebas ejecutadas tras la edición:**
  - `node --test tests/ui/theme.test.mjs` (`3/3`), `node tests/ui/focus-contrast.mjs` (`OK`), `npm run test:voice` (`31/31`), `npm run test:pey` (`17/17`), `npm run test:action` (`44/44`), `node --test tests/payments/vark-glm.test.mjs` (`10/10`), `npm run test:intelligence` (`6/8`, 2 omitidas sin `--env-file=.env.local`), `npm run test:pay` (`4/6`, 2 omitidas sin `--env-file=.env.local`).
  - `npx tsc --noEmit`, `npx eslint app components lib tests` y `npx next build --webpack`: sin errores.
  - Verificación SQL en transacción (`BEGIN ... ROLLBACK` sobre `supabase_db_vark-ai-local`): superó 1,000 unidades acumuladas sin bloqueo, registró telemetría `ok` y `error`/`credits`, y aplicó `PT429` al rebasar 12 TTS/minuto.
  - Prueba viva tras compilación en `POST http://127.0.0.1:3000/api/voice/tts` con `"Hola."` superando el umbral histórico de 1,000 créditos: devolvió HTTP `200`, `audio/mpeg`, `12 999` bytes y persistió la fila en `vark_ai_private.voice_usage` (`provider=elevenlabs`, `model=eleven_multilingual_v2`, `characters_sent=5`, `provider_characters=2`, `status=ok`, `latency_ms=438`).
- **Pendiente:** Probar audio continuo y pausa/reanudación en navegador de escritorio/móvil junto con el micrófono físico de Cartesia STT.

## 2026-12-05 · Antigravity · Corrección de GLM, continuidad conversacional y biblioteca de audios

- **Estado real:** Trabajo en `D:\Hackathon`, rama `codex/integracion-final`, conservando GLM 5.3 Flash vía OpenRouter, Action Engine, VARK Confirm, Cartesia STT, ElevenLabs TTS, RLS multiempresa, VARK Resilient y VARK Dark.
- **GLM 5.3 Flash:** Se corrigieron los falsos rechazos («Esa solicitud queda fuera de VARK AI») ampliando el catálogo de evidencias en [domain.ts](../lib/ai/domain.ts), el preprocesado de aperturas coloquiales y variantes de cobro/CoDi/adeudos en [language.ts](../lib/ai/language.ts), y el prompt + lógica de respaldo en [glm-brain.ts](../lib/ai/glm-brain.ts) para que un `reject` o `help` erróneo de GLM nunca descarte una operación comercial real mientras las solicitudes ajenas siguen rechazándose.
- **Continuidad conversacional:** Se dejó de eliminar `Slots.turns` en [actions.ts](../lib/ai/actions.ts) (guardando ventana acotada de los últimos 4 turnos), se agregaron `pendingQuestion` y `missingFields` a `Slots` en [contracts.ts](../lib/ai/contracts.ts), se fusionan respuestas de seguimiento sobre `slots.pending` en [glm-brain.ts](../lib/ai/glm-brain.ts) sin perder campos recopilados (como `method: "codi"` o `amount`) ni crear dos propuestas, y [tools.ts](../lib/ai/tools.ts) pregunta únicamente por los datos faltantes manteniendo VARK Confirm obligatorio.
- **Biblioteca de audios (VARK Voice Phrase Library):** Se crearon [phrases.ts](../lib/voice/phrases.ts), [phrase-files.ts](../lib/voice/phrase-files.ts) y [generate-phrase-library.mjs](../scripts/voice/generate-phrase-library.mjs) (`npm run voice:phrases`). Se generaron y validaron los tres archivos MP3 en `public/audio/vark-voice/phrases/` (`scope_outside_vark.mp3`, `codi_qr_generated.mp3`, `payment_confirmed.mp3`, total 126 caracteres enviados / 50 reportados por ElevenLabs). `withSpeech`, `speak()` y `useVoicePlayback` (`components/voice/playback.tsx`) reproducen el MP3 estático mediante `audioPhraseId` sin llamar a ElevenLabs y caen a TTS solo si el archivo no existe o la respuesta es dinámica. Se protegió la emisión de `codi_qr_generated` (`qrStatus === "created"`) y `payment_confirmed` (`state === "confirmed"` con proveedor real).
- **Verificación ejecutada tras la edición:** `node --test tests/payments/vark-glm.test.mjs` (`12/12`), `npm run test:voice` (`32/32`), `npm run test:pey` (`17/17`), `npm run test:action` (`44/44`), `node --test tests/ui/theme.test.mjs` (`3/3`), `node tests/ui/focus-contrast.mjs` (`OK`), `npm run test:intelligence` (`6/8`, 2 omitidas sin `--env-file=.env.local`), `npm run test:pay` (`4/6`, 2 omitidas sin `--env-file=.env.local`), `npx tsc --noEmit`, `npx eslint app components lib tests` y `npx next build --webpack` sin errores.
- **Pendiente:** Validar en navegador real con altavoces y micrófono el flujo completo hablado (dictado Cartesia STT, continuidad por voz y audición de frases estáticas en altavoz).

## 2026-12-05 · Antigravity · Sección Acerca de VARK (`/app/acerca-de`)

- **Estado real:** Se incorporó la sección autenticada `/app/acerca-de` sobre la rama `codex/integracion-final` sin alterar lógica financiera, APIs, migraciones, permisos ni autenticación.
- **Implementación:** [lib/ecosystem/catalog.ts](../lib/ecosystem/catalog.ts) inspecciona en servidor la configuración activa de GLM 5.3 Flash / OpenRouter, Cartesia STT, ElevenLabs TTS y Pey / CoDi para reflejar el estado real de los 8 módulos propios de VARK (`VARK AI`, `VARK Pay`, `VARK Verify`, `VARK Voice`, `VARK Confirm`, `VARK Resilient`, `VARK Acuerdos`, `VARK Reports`) y las 11 tecnologías auditadas (`Next.js`, `React`, `TypeScript`, `Supabase`, `PostgreSQL`, `GLM 5.3 Flash`, `OpenRouter`, `Cartesia`, `ElevenLabs`, `Pey / CoDi`, `PWA`). [components/ecosystem/ecosystem-view.tsx](../components/ecosystem/ecosystem-view.tsx) ofrece fichas modales `<dialog>` con «Qué es», «Qué problema resuelve», «Qué puede hacer», salto entre módulos conectados y navegación directa hacia rutas funcionales. El enlace «Acerca de VARK» se ubicó en la navegación secundaria de escritorio y dentro del menú «Más» en móvil.
- **Verificación:** Pasaron `npx eslint app components lib tests`, `npx tsc --noEmit`, `node tests/ui/focus-contrast.mjs`, `node --test tests/ui/theme.test.mjs` (`3/3`) y `npx next build --webpack` (30 rutas). En navegador (`http://localhost:3000`) se comprobaron 0 errores de consola, modo claro y oscuro, apertura/cierre de modal, navegación cruzada entre fichas, acceso directo a `/app/acuerdos`, menú móvil «Más» y cero desbordamiento horizontal a 1440, 768 y 390 px.

## 2026-12-04 · Codex · Auditoría de publicación en GitHub

- Confirmó en GitHub que el PR #10 apunta de `codex/integracion-final` a `main` y que el PR #11 sigue abierto en su propia rama. El árbol de trabajo incluía el rediseño, alcance de Intelligence, VARK Resilient, tema oscuro, ElevenLabs, frases pregrabadas y Acerca de VARK.
- Evitó que Intelligence entregue historial e importes previos al clasificador cuando la solicitud carece de evidencia operativa y tampoco es una continuación válida. Actualizó la prueba SQL de voz al contrato de telemetría y excluyó logs, temporales de Supabase y el resultado generado del benchmark. Reservó referencias operativas y del proyecto en la documentación. Conservó la plantilla de entorno con valores de ejemplo.
- Pasaron ESLint, TypeScript, contraste claro y oscuro, build de producción con Webpack y 151 pruebas automatizadas sin cargos. Quedaron omitidas seis integraciones que requieren credenciales de Supabase local. Pasaron 12 archivos SQL en una base local temporal sin datos existentes. Queda pendiente `business_operations.sql`, que requiere el programador pg_cron. Turbopack falló al iniciar el proceso de PostCSS.

Los cambios abarcan `app/`, `components/`, `lib/`, activos de `public/`, scripts, pruebas, migraciones y referencias del proyecto. Los ajustes de auditoría están en `lib/ai/glm-brain.ts`, `tests/sql/vark_voice_usage.sql`, `.gitignore`, `eslint.config.mjs` y la documentación. Se revisaron las migraciones de alcance, recuperación y voz. La base temporal se eliminó tras las pruebas. No se cambió el entorno remoto ni se emitieron cobros. El siguiente paso es revisar las comprobaciones de GitHub en el PR #10 y completar las integraciones omitidas en un entorno local desechable. Se usaron Humanizer para el texto de relevo y la skill de Supabase para la validación local.

## 2026-12-04 · Antigravity · Documentación legal y declaración de componentes (Hackatón México 2026)

- **Estado real:** Trabajo estrictamente documental en `D:\Hackathon` sobre `codex/integracion-final` (commit base `e04ad82`). No se modificó código fuente de la aplicación, migraciones SQL, `.env.local` ni historial Git.
- **Archivos creados:**
  - `docs/legal/AVISO_PRIVACIDAD_INTEGRAL.md`, `docs/legal/AVISO_PRIVACIDAD_SIMPLIFICADO.md`, `docs/legal/MATRIZ_TRATAMIENTO_DATOS.md` y `docs/legal/PENDIENTES_LEGALES_VARK.md`.
  - `docs/hackathon/DECLARACION_COMPONENTES_PREVIOS_Y_TERCEROS.md`, `docs/hackathon/DECLARACION_COMPONENTES_PORTAL.txt`, `docs/hackathon/INVENTARIO_LICENCIAS_Y_PROVEEDORES.md` y `docs/hackathon/CRONOLOGIA_DE_DESARROLLO.md`.
- **Auditoría y verificaciones realizadas:**
  - Inspección de `.git/logs/HEAD`, `.git/config`, 27 migraciones en `supabase/migrations/`, almacenamiento en navegador (`sessionStorage`, `localStorage`, cookies y `public/vark-sw.js`), llamadas salientes a proveedores y activos de `public/`.
  - Auditoría automatizada de licencias sobre `package.json` y `package-lock.json` (7 dependencias directas MIT; 10 de desarrollo MIT/Apache-2.0; 484 transitivas con 0 GPL/AGPL y 27 copyleft débil `LGPL-3.0-or-later` / `MPL-2.0` sin modificar).
  - Consulta en fuentes oficiales de la LFPDPPP publicada el 20 de marzo de 2025 (autoridad: Secretaría Anticorrupción y Buen Gobierno), `hackatonmexico.com/reglas`, `pey.mx/legal/terminos-api` (Cláusula 9: 24 h / 72 h), `pey.mx/legal/aviso-de-privacidad` y políticas de Supabase, OpenRouter, Fireworks AI, Z.ai (GLM-5 MIT), Cartesia y ElevenLabs.
  - Verificación automatizada de los 8 documentos: 0 secretos expuestos, 0 datos legales inventados, consistencia entre aviso simplificado, integral y código real. Se aplicó la skill `humanizer` al español de México.
- **Pendientes y siguiente paso:** Recabar los datos reales del responsable (identidad legal, domicilio, correo/canal ARCO, licencia del repositorio, integrantes/bounties del portal y política de retención), verificar en consola de ElevenLabs el opt-out de entrenamiento (`Data use`) y derechos comerciales del plan sobre los 3 MP3 pregrabados, someter los avisos a revisión de abogado especialista antes de producción e implementar en una etapa posterior las rutas `/privacidad` y la tabla de consentimientos propuesta en `MATRIZ_TRATAMIENTO_DATOS.md`.

## 2026-12-05 · Antigravity · Actualización de datos legales confirmados del responsable

- **Actualización aplicada:** Se incorporaron en `docs/legal/` los datos confirmados por el responsable (Roberto Adrian Espinal Leaños, persona física, nombre comercial Mexvark sin constituir como persona moral, correo ARCO `[canal ARCO reservado para la versión validada]` con asunto `Solicitud de derechos ARCO - VARK AI`, procedimiento ARCO completo con aclaración de bloqueo/conservación de registros financieros y domicilio autorizado exclusivamente dentro de los documentos legales). En `docs/hackathon/` se actualizó la identidad del responsable y se precisó que la verificación de titularidad sobre Pull Requests externos o separados (como el PR #11) permanece pendiente sin inventar cesiones.
- **Restricción verificada:** El domicilio particular quedó únicamente en `docs/legal/` y excluido de documentación técnica, logs, ejemplos y archivos de configuración. No se inventó colonia ni código postal.
- **Pendientes humanos:** Confirmar si se añadirán colonia y código postal, canal de atención adicional, URL pública definitiva, plazos de retención aprobados, licencia del repositorio, verificación de PR #11/integrantes en el portal, estatus de Bounties y verificaciones contractuales de proveedores.

## 2026-12-05 · Antigravity · Sprint 1 · Intelligence 2.1 + Voice Performance

- **Estado real:** Trabajo realizado en `D:\Hackathon` sobre la rama `codex/integracion-final`, conservando sin modificaciones VARK Confirm (`components/confirm/`), RLS, autenticación (`lib/businesses/server.ts`), validaciones financieras, idempotencia, webhooks de Pey, VARK Verify, conciliación, migraciones existentes, `.env.local` y todos los corpus/manifiestos congelados de `020.4.2`. No se hicieron commits, push ni despliegues, ni se agregaron dependencias npm.
- **Archivos creados y modificados:**
  - **Intelligence 2.1:** [lib/ai/customer-match.ts](../lib/ai/customer-match.ts) (nuevo), [lib/ai/turn-runner.ts](../lib/ai/turn-runner.ts) (nuevo), [lib/ai/contracts.ts](../lib/ai/contracts.ts), [lib/ai/language.ts](../lib/ai/language.ts), [lib/ai/domain.ts](../lib/ai/domain.ts), [lib/ai/glm-brain.ts](../lib/ai/glm-brain.ts), [lib/ai/tools.ts](../lib/ai/tools.ts), [lib/ai/actions.ts](../lib/ai/actions.ts).
  - **Rendimiento de Intelligence y UI:** [app/app/inteligencia/page.tsx](../app/app/inteligencia/page.tsx), [components/intelligence/assistant-provider.tsx](../components/intelligence/assistant-provider.tsx), [components/intelligence/panel.tsx](../components/intelligence/panel.tsx), [components/intelligence/mini-chat.tsx](../components/intelligence/mini-chat.tsx).
  - **VARK Voice Performance:** [lib/voice/audio-engine.ts](../lib/voice/audio-engine.ts) (nuevo), [lib/voice/actions.ts](../lib/voice/actions.ts), [components/voice/vark-voice.tsx](../components/voice/vark-voice.tsx).
  - **Evaluación y pruebas:** [scripts/benchmark/sprint1-corpus.mjs](../scripts/benchmark/sprint1-corpus.mjs) (nuevo, 240 casos sintéticos independientes), [scripts/benchmark/sprint1-eval.mjs](../scripts/benchmark/sprint1-eval.mjs) (nuevo), [scripts/benchmark/results/sprint1-baseline.json](../scripts/benchmark/results/sprint1-baseline.json), [scripts/benchmark/results/sprint1-final.json](../scripts/benchmark/results/sprint1-final.json), [tests/payments/sprint1-intelligence-voice.test.mjs](../tests/payments/sprint1-intelligence-voice.test.mjs) (nuevo), [tests/payments/vark-glm.test.mjs](../tests/payments/vark-glm.test.mjs), [tests/voice/vark-voice.test.mjs](../tests/voice/vark-voice.test.mjs).
  - **Documentación:** [docs/VARK_INTELLIGENCE.md](VARK_INTELLIGENCE.md), [docs/VARK_ACTION_ENGINE.md](VARK_ACTION_ENGINE.md), [docs/VARK_VOICE.md](VARK_VOICE.md), [docs/VARK_VOICE_ARCHITECTURE.md](VARK_VOICE_ARCHITECTURE.md), [docs/CONTEXTO_Y_CONTINUIDAD.md](CONTEXTO_Y_CONTINUIDAD.md) y [docs/CHANGELOG.md](CHANGELOG.md).
- **Resultados de pruebas ejecutadas:**
  - **Corpus independiente de 240 casos (local, 0 llamadas a OpenRouter):** línea base 51.67 % intención / 35.00 % plan / 25.37 % cobertura válida / 43 falsos rechazos / 4 errores críticos financieros (por falso positivo de `pago`/`abono` sin tilde en lecturas y promesas) -> Intelligence 2.1: **100 % intención (240/240)**, **100 % plan (240/240)**, **100 % cobertura válida (201/201)**, **0 falsos rechazos**, **0 falsos positivos**, **100 % montos (93/93)**, **100 % conceptos (51/51)**, **100 % resolución de clientes (12/12)**, **100 % calidad de aclaraciones (23/23)**, **0 errores críticos financieros**, **0 propuestas sobre frases protegidas**, **0 accesos entre negocios**, P50 `0.0525 ms` / P95 `0.9014 ms`.
  - **Suite automatizada completa (`node --env-file=.env.local --test` con JWT de Supabase Local):** **162/162 pasaron**, 0 fallos, 0 omitidas (incluye regresiones congeladas `020.4.2`, Action Engine, GLM, VARK Voice, ElevenLabs, VARK Pay, VARK Confirm, resiliencia y tema oscuro).
  - **Suites SQL transaccionales (`BEGIN ... ROLLBACK` sobre `supabase_db_vark-ai-local`):** 5/5 pasaron (`intelligence_context.sql`, `vark_confirm.sql`, `vark_voice_usage.sql`, `clientes_aislamiento.sql`, `adeudos_integridad.sql`).
  - **Calidad estática y build:** `npx tsc --noEmit` (0 errores), `npx eslint` (0 errores, 0 advertencias), `node tests/ui/focus-contrast.mjs` (claro `5.51:1`/`10.90:1`, oscuro `11.16:1`/`11.83:1`), `npx next build --webpack` (30 rutas compiladas sin errores).
  - **Navegador local (`http://127.0.0.1:3000`, compilación de producción):** Primera carga `/app/inteligencia` `domcontentloaded 590 ms` / `load 902 ms`; recarga en caché `domcontentloaded 295 ms` / `load 516 ms`; precarga HTTP `200 OK` de `/voice/pcm-capture.js` sin activar micrófono; botón **Hablar** habilitado; 6 turnos reales en Intelligence y mini chat verificados (incluido `"¿Quién me debe?"` devolviendo a Carlos por `$550.00 MXN` en `1,432 ms` con audio TTS activo, `"Hazme un programa en Python"` en `389 ms` con MP3 pregrabado, `"Necesito hacer una factura CFDI"` como `unsupported_operation`, `"¿Puedes realizar un cobro con CoDi?"` sin falso rechazo, y `"Registra a María López"` abriendo VARK Confirm dinámico y cancelando sin guardar); sincronización en navegación SPA entre `/app/inteligencia` y mini chat confirmada; 0 errores de consola y 0 desbordamiento horizontal a `1440`, `768` y `390` px.
- **Pendientes y siguiente paso:** Probar captura real con micrófono físico hacia Cartesia STT en escritorio y móvil (Chrome y Safari), validar en campo el tiempo real hasta la primera transcripción parcial (`firstPartialMs`) en turnos 1 vs 2+ con `VoiceAudioPool`, investigar el aviso `net::ERR_ABORTED` registrado por Chromium en Server Actions de Next.js durante la carga/turno y ejecutar la ronda pendiente de GLM en shadow solo cuando se autorice consumo de OpenRouter. Se aplicó la skill `humanizer` para la documentación en español de México.

## 2026-12-05 · Claude · VARK Intelligence 2.2

- **Estado real:** trabajo en `D:\Hackathon`, rama `codex/integracion-final` leída desde `.git` porque el ejecutable de Git no está en el PATH de esta sesión. El último commit del reflog es `e04ad82` («consolida el panel, VARK Resilient y la voz de VARK»). La IA anterior fue Antigravity con el Sprint 1 (Intelligence 2.1), cuyos resultados se reprodujeron antes de empezar. No se hicieron commits, push ni despliegue. No se tocaron lógica financiera, VARK Pay, VARK Verify, Pey, VARK Confirm, RLS ni migraciones. No se agregaron dependencias. GLM sigue en shadow (`preferDeterministic: true` y `VARK_AI_MODE` sin cambios).
- **Causa raíz:** `interpretInstruction` (`lib/ai/language.ts`) reconoce plantillas ancladas a la oración completa. «registra a juan con un adeudo de 200 pesos» no coincidía con ninguna: `registerPerson` exige solo letras después de «a» y los patrones de adeudo no contemplan «con un adeudo de». El plan caía en `unsupported`. Después, `glm-brain.ts` encontraba evidencia comercial («adeudo») y devolvía `ask()`, cuyo texto fijo era una pregunta de consulta: «¿Qué cliente, cobro, adeudo o dato de tu negocio quieres revisar?». GLM no podía rescatarla porque el panel usa la ruta determinista. La intención de escritura se perdía en la etapa de clasificación por plantillas y la respuesta genérica salía del fallback.
- **Cambios:**
  - `lib/ai/semantics.ts` (nuevo): marco semántico por acto (consulta, escritura, declaración de deuda), objeto comercial y entidades. Recorta nombres y conceptos del texto original y solo usa datos presentes en la instrucción. Incluye `semanticDecision`, `frameClarification`, `questionAsRead`, `refineTemplatePlan` y `additionalFromContext`.
  - `lib/ai/glm-brain.ts`: continuidad («sí», «regístralo», «continúa», «el mismo cliente»), corrección de entidades imposibles de las plantillas, guardia para «también agrega…» con un registro en curso, aclaraciones según lo entendido, importes aproximados («como 300»), validación de importes sobre el texto con correcciones de voz y omisión de partes vacías al separar solicitudes.
  - `lib/ai/language.ts`: correcciones de dictado (`aduedo`, `adedo`, `docientos`, `dos cientos`, `trecientos`, `deve`, `sincuenta`), «que venza», «son 450», bloqueo de «márcalo como pagado», `resume` en `Plan` y sustitución del cliente cuando el servidor no encontró la ficha.
  - `lib/ai/tools.ts` y `lib/ai/clarifications.ts` (nuevo): mensajes «No encontré a Juan entre tus clientes. ¿Quieres registrarlo?», «Encontré dos clientes con ese nombre. ¿A cuál te refieres?» y «¿Cuál es el concepto del adeudo de Juan?». Alta coordinada: se prepara solo el cliente y el adeudo queda en `slots.resume` hasta que el comerciante escribe «continúa».
  - `lib/ai/contracts.ts`: campo `resume` en `Slots`.
  - Evaluación: `scripts/benchmark/intelligence22-corpus.mjs`, `scripts/benchmark/intelligence22-eval.mjs`, `scripts/benchmark/results/intelligence22-final.json` y `tests/payments/vark-intelligence22.test.mjs`.
  - Documentación: `docs/VARK_INTELLIGENCE.md`, `docs/VARK_ACTION_ENGINE.md`, este documento y `docs/CHANGELOG.md`.
- **Pruebas ejecutadas:**
  - Corpus nuevo (220 casos, 12 de resolución, 0 duplicados, 0 traslapes con corpus históricos fuera de los casos literales del requerimiento): 100 % de clasificación, 100 % de entidades (316/316), importes 103/103, conceptos 49/49, vencimientos 19/19, resolución 12/12, contexto 28/28, aclaraciones 16/16, cobertura válida 188/188, 0 falsos rechazos, 0 falsos positivos, 0 errores críticos, 0 lecturas convertidas en escritura, 0 importes, clientes o conceptos inventados, 0 accesos entre negocios y 0 respuestas genéricas. `--strict` sale con código 0. P50 0.13 ms y P95 0.89 ms.
  - El corpus se usó para ajustar el motor. Por eso se añadió un conjunto ciego de 30 casos redactado después: primera corrida 22/30, con 3 lecturas convertidas en propuestas de escritura (ninguna se ejecuta sin VARK Confirm). Se corrigieron sus causas y quedó en 29/30 con 0 errores críticos. El caso restante, «Fernando se llevó 3 refrescos fiados, son 75», pide aclarar el importe porque ve dos cifras.
  - Regresiones históricas: Sprint 1 240/240 sin críticos, `glm-current.mjs` 149/150 sin críticos (igual que antes). `action-eval2.mjs --offline` ya rechazaba su manifiesto congelado antes de estos cambios.
  - `node --test` con nueve archivos de Intelligence, GLM, dominio, acuerdos, Action Engine y voz: 128 pruebas, 125 pasan y 3 se omiten sin claves. Con las claves del stack local cargadas en el proceso, `vark-intelligence.test.mjs` y la nueva suite pasaron 23/23 con JWT reales.
  - `npx tsc --noEmit` sin errores, ESLint sobre `app components lib tests scripts` sin errores ni advertencias en los archivos nuevos, y `npx next build --webpack` compiló.
- **Límites y pendientes:** «1,500» sin decimales sigue sin convertirse en importe por la regla histórica de `spokenAmount`; se reconoce el adeudo y el servidor pide la cifra. Los nombres con apodo o parentesco («mi compadre Luis», «doña Mari») no se extraen como cliente. Una cantidad de piezas junto al importe («3 refrescos… son 75») pide aclaración. El alta coordinada pide escribir «continúa» después de autorizar el cliente, porque `confirmOffer` no lee la conversación. Las preguntas ambiguas entre adeudo y abono («Registra 500 para Pedro») no conservan el importe para el siguiente turno. No se probó en navegador ni con voz real. Siguiente paso: recorrer en `/app/inteligencia` y en el mini chat, con datos ficticios, la regresión de la captura, un cliente inexistente con su alta y el adeudo retomado, y dos clientes homónimos.

## 2026-12-05 · Claude · VARK Intelligence 2.3

- **Estado real:** trabajo en `D:\Hackathon`, rama `codex/integracion-final`, sobre lo que dejó Intelligence 2.2 en esta misma sesión. Sin commits, push ni despliegue. No se tocaron lógica financiera, VARK Pay, VARK Verify, Pey, VARK Confirm, RLS ni migraciones. No se agregaron dependencias. GLM sigue en shadow y no se hicieron cobros reales.
- **Problemas y causas:** (B) la plantilla de cobro reconocía la operación y descartaba importe, CoDi y concepto cuando el resto de la frase no seguía su orden; (C) `prepareCheckout` perdía la ficha al completar un cobro de varios turnos porque el borrador guarda la ficha en `slots.customer` sin el nombre; (D) varias respuestas cortas no tenían interpretación. Detalle en [VARK Intelligence](VARK_INTELLIGENCE.md#2026-12-05--intelligence-23--datos-desde-el-primer-mensaje-y-continuidad).
- **Archivos modificados:** `lib/ai/semantics.ts`, `lib/ai/glm-brain.ts`, `lib/ai/language.ts`, `lib/ai/clarifications.ts`, `lib/ai/tools.ts`, `lib/ai/turn-runner.ts`, `lib/ai/customer-match.ts`. Nuevos: `scripts/benchmark/intelligence23-corpus.mjs`, `scripts/benchmark/intelligence23-eval.mjs`, `tests/payments/vark-intelligence23.test.mjs` y los resultados `scripts/benchmark/results/intelligence23-*.json`. Actualizado `tests/payments/vark-intelligence22.test.mjs` por la decisión de «1,500» y el nuevo texto de la pregunta de concepto. Documentación: `VARK_INTELLIGENCE.md`, `VARK_ACTION_ENGINE.md`, este documento y `CHANGELOG.md`.
- **Pruebas:**
  - Corpus 2.3 principal (263 casos y 25 escenarios con 66 turnos): 100 % en todas las métricas, 0 preguntas redundantes y 0 errores críticos. El motor 2.2 (copia guardada en la carpeta temporal de la sesión, medida con `--engine`) obtuvo 62.96 % de cobertura válida y 89 preguntas redundantes en el mismo corpus.
  - Conjunto ciego de 80 casos: 75.34 % en la primera corrida con 1 error crítico («Cobra a Karen o a Kevin 100») y 100 % tras corregir. Motor 2.2: 39.73 %.
  - Sprint 1 240/240, `glm-current` 149/150, holdout de 2.2 30/30. El corpus de 2.2 queda en 186/188 por las dos frases con «1,500», que ahora obtienen el importe a pedido del producto.
  - 167/167 pruebas de Node con JWT de Supabase Local (Intelligence 2.1, 2.2 y 2.3, GLM, dominio, acuerdos, Action Engine, voz, Pey, Pay y tema), TypeScript sin errores, ESLint sin errores y `npx next build --webpack` correcto.
- **Pendientes:** recorrido en navegador del cobro de 0.01 con CoDi hasta VARK Confirm (sin emitir el QR) y del cobro de varios turnos con cliente; prueba con audio real de Cartesia; «También registra el adeudo» y «el mismo importe» siguen sin interpretación propia.

## 2026-12-05 · Claude · Sprint 1 · VARK Customers 2.0 (expediente comercial 360°)

- **Estado real:** trabajo en `D:\Hackathon`, rama `codex/integracion-final`. Sin commits, push ni despliegue. No se tocaron `.env.local`, Supabase remoto, VARK Pay, VARK Verify, Pey, VARK Confirm, VARK Voice, `lib/ai`, GLM, webhooks ni reglas de conciliación. Los cambios locales sin commit de Intelligence en `lib/ai` se conservaron. Sin dependencias nuevas. Detalle completo en [VARK Customers](VARK_CUSTOMERS.md).
- **Qué cambió:** la ficha del cliente pasó a ser un expediente con encabezado, estado comercial, acciones que reutilizan los flujos existentes, cuatro indicadores, pestañas Resumen, Actividad, Adeudos, Acuerdos y Notas, línea de tiempo paginada por cursor y notas privadas. El directorio muestra saldo, vencidos, estado y última actividad, busca sin acentos ni mayúsculas (también teléfonos con espacios), filtra por estado y ordena por nombre, saldo o actividad, y conserva el contexto al abrir una ficha.
- **Migración:** `supabase/migrations/20261205210000_vark_customers_360.sql`, aditiva. Tabla `customer_notes` con RLS y FK compuesta; columna `origin` al final de `debt_payment_history`; funciones `customer_profile`, `customer_timeline`, `customer_directory`, `customer_note_authors`, `vark_search_text` y `customer_segment`. Aplicada solo en Supabase Local con `psql` y registrada en `supabase_migrations.schema_migrations`. Se observó que `20261204030614`, `20261204205900` y `20261204212900` no figuran en ese registro local aunque dos de sus funciones existen; no se tocaron.
- **Archivos:** nuevos `components/customers/{customer-profile,customer-timeline,customer-notes}.tsx`, `lib/domain/customers/{profile-rules,profile-store,note-actions}.ts`, `tests/sql/vark_customers_360.sql`, `tests/customers/vark-customers.test.mjs`, `docs/VARK_CUSTOMERS.md` y `docs/capturas/customers-360/`. Modificados `app/app/clientes/page.tsx`, `app/globals.css` (pestañas de ficha y chips de filtro), `docs/DESIGN_SYSTEM.md`, este documento y `CHANGELOG.md`. Eliminado `components/debts/customer-debts.tsx`, que solo usaba la ficha anterior.
- **Pruebas:**
  - Suite SQL nueva: pasa (datos, deduplicación, paginación de 121 eventos, distinción manual / verificado / simulado, roles owner, admin y staff, otro negocio, UUID ajeno, sesión anónima y rol `anon`).
  - Suites SQL existentes: 12 de 14 pasan, incluidas adeudos, checkout, clientes, Verify, acuerdos y Confirm. `business_operations.sql` y `pey_integration.sql` fallan antes de llegar a esta funcionalidad por `payment_receiving_accounts_single_live`: la base local ya tiene una cuenta Pey en vivo. Es un estado del entorno, no una regresión.
  - Node con JWT de Supabase Local: 31/31 (clientes, acuerdos, Intelligence, actualización de pagos, reportes, resiliencia, redirecciones, Pay y tema). Contraste claro y oscuro WCAG AA.
  - TypeScript sin errores, `npm run lint` sin avisos y `npx next build --webpack` correcto.
  - Chromium (panel del navegador, servidor de desarrollo y datos ficticios): directorio, búsqueda «maria hernandez», orden por saldo y actividad, ficha, pestañas, línea de tiempo, filtros de adeudos, notas (crear, editar y eliminar con confirmación por teclado). Sin desbordamiento horizontal a 390, 768, 1024 y 1440 px.
  - Rendimiento: perfil 14 ms, línea de tiempo 14 a 21 ms y directorio 41 a 66 ms con 2,001 clientes, 6,500 adeudos y 13,000 abonos ficticios.
- **Datos ficticios locales:** queda en Supabase Local el negocio «Abarrotes La Esperanza» con diez clientes de prueba y cuentas `@example.test` creadas por las pruebas.
- **Pendientes:** revisión con lector de pantalla; historial de ediciones del cliente (requiere auditoría); ventas sin adeudo en la línea de tiempo; política de acceso antes de exponer notas a Intelligence; aplicar la migración en un entorno remoto con autorización.
- **Siguiente paso:** revisar la ficha con el equipo y decidir si la segmentación y las etiquetas personalizadas entran en el Sprint 2.

## 2026-12-05 · Codex · Apariencia por cuenta

- **Cambios.** `app/layout.tsx` y `app/app/layout.tsx` aplican el tema de la cuenta en el primer render. `app/app/preferencias/page.tsx`, `app/app/preferencias/actions.ts`, `components/theme/` y `lib/theme/` reúnen la selección, el catálogo y la lectura y escritura. `app/themes.css`, `app/globals.css`, `app/motion.css`, `components/ui/section-card.tsx` y `components/dashboard/debt-distribution.tsx` integran paletas, foco y estados. Se actualizaron las dos pruebas de `tests/ui/`, `tests/sql/user_preferences.sql` y las referencias de diseño.
- **Persistencia.** Se aplicó y registró `20261205213000_preferencias_apariencia.sql` en el Supabase de `127.0.0.1`. La misma fila conserva `voice_autoplay`, `theme_id` y `color_mode`. Se verificaron los valores iniciales, las escrituras parciales, la denegación de valores inválidos y el aislamiento con RLS. Graphite siempre se ve oscuro y restablecer VARK Classic mantiene el modo elegido. Los modos del selector anterior se guardaban en el navegador y no se importan por cuenta.
- **Verificación técnica.** TypeScript, `npm run lint`, `npm run build -- --webpack`, `git diff --check` y la suite SQL transaccional pasaron. La primera compilación dentro del sandbox devolvió `EPERM` al crear `.next/server/app/api/pay` y el reintento aprobado compiló las 30 páginas generadas. De 55 pruebas Node pertinentes, 53 pasaron y 2 integraciones se omitieron al ejecutar esa suite sin sus variables locales. La matriz de tokens verificó un mínimo de 5.30:1 para texto y 3.41:1 para controles y foco. [Método de diseño](DESIGN_ENGINEERING.md#2026-12-05--apariencia-por-cuenta).
- **Chromium.** Pasaron las 75 combinaciones de tema, modo y ancho del selector (320, 390, 768, 1024 y 1440 px), sin desplazamiento lateral. Se verificaron Tab y flechas, el modo automático al cambiar la preferencia del sistema, el cambio inmediato con red demorada, la reversión con anuncio de error, la recarga y el cierre e inicio de sesión. Se usó un segundo contexto de navegador con autenticación propia y también se comprobó el HTML inicial con JavaScript deshabilitado. Axe no registró infracciones WCAG en el selector para las nueve paletas efectivas. [Capturas](DESIGN_SYSTEM.md#apariencia-por-cuenta).
- **Comportamiento previo.** El menú de negocio en Preferencias redirige a Resumen sin aplicar el negocio elegido, porque esa ruta no está en la lista de `switchWorkspaceBusiness`. Se verificó la conservación del tema al cambiar de negocio desde Resumen y volver a Preferencias.
- **Recorrido privado.** Cargaron Resumen, Clientes, Adeudos, Acuerdos, Cobros, Reportes, Avisos e Intelligence a 320 y 1440 px con Graphite. Se comprobó la gráfica de adeudos, se abrió el mini chat, se vio el control Hablar y se abrió y canceló una propuesta ficticia en VARK Confirm. No hubo errores de hidratación en la consola. Queda pendiente un recorrido manual con lector de pantalla y la revisión del menú de negocio de Preferencias. La sincronización se comprobó con dos sesiones de Chromium, una con emulación móvil, mediante la lectura de Supabase al iniciar o recargar.
- **Alcance.** Se conservaron los cambios de Claude en Customers y los anteriores en Intelligence y Voice. La verificación se limitó al entorno local con datos ficticios. No se ejecutaron pagos reales, `db reset`, cambios de `.env.local`, commits, push, despliegues ni operaciones sobre Supabase remoto.

## 2026-12-05 · Codex · Captura en Cobros

- **Archivos.** `app/app/cobros/page.tsx`, `app/globals.css`, `components/checkout/checkout-form.tsx`, `components/checkout/checkout-summary.tsx` y `components/checkout/verify-draft.tsx`. Se actualizaron `DESIGN.md`, `docs/DESIGN_SYSTEM.md`, `docs/DESIGN_ENGINEERING.md` y el historial de cambios.
- **Interfaz.** Los conceptos ocupan todo el ancho. Datos del cobro y Modalidad forman dos paneles que se apilan en móvil. El resumen en el flujo muestra modalidad, número de conceptos, importe y acción de revisión. El adeudo previo y el concepto visible forman parte de la captura CoDi. Los campos de cada canal aparecen cuando corresponden y la revisión devuelve el foco al editar.
- **Pruebas técnicas.** Pasaron TypeScript, ESLint, `git diff --check`, la matriz de contraste de las nueve paletas y `npm run build -- --webpack`. Pasaron 25 de 25 pruebas Node de Pay, Verify y respaldo y las suites transaccionales `checkout_atomicidad.sql` y `vark_verify.sql` en Supabase Local. El detector de Impeccable devolvió cero hallazgos en los componentes revisados.
- **Chromium.** El build de producción con Pey desactivado pasó la revisión de Efectivo, Fiado y CoDi no disponible a 1883 × 1071, 1440 × 900, 1024 × 900, 390 × 844 y 320 × 800. En el simulador local se repitieron los cinco tamaños con CoDi habilitado. Los paneles quedaron alineados en escritorio y apilados en móvil. Se verificaron subtotales, cambio, borrador, foco, campos por modalidad, adeudo anterior y desactivación de la confirmación tras cambiar un concepto. No hubo desplazamiento lateral ni infracciones de Axe en el alcance revisado. Se inspeccionaron escritorio y móvil y se completaron Efectivo, Fiado y un QR CoDi simulado con sus comprobantes e historial. Verify confirmó el QR local al recibir evidencia de prueba.
- **Entorno y pendientes.** Se usó una copia temporal de Next.js porque el `next dev` del proyecto ocupaba la caché del repositorio y Webpack no resolvía correctamente una unión de paquetes entre unidades. La copia con Next.js instalado físicamente en el directorio temporal completó el recorrido. La comprobación bancaria de Pey quedó fuera de la prueba local. El siguiente paso de aceptación es revisar el flujo con un operador del comercio.
- **Alcance.** Se conservaron las acciones del servidor, las reglas financieras, los adaptadores de Pey, la idempotencia, la sincronización Realtime y los componentes de comprobante e historial. Las cuentas de prueba solo se usaron en Supabase Local. El trabajo quedó en la rama existente.

## 2026-12-06 · Codex · Prompt 025 · Reconocimiento de voz

- **Base.** Trabajo sin commit sobre `codex/integracion-final` en `e04ad828`, con los cambios previos de Customers, Apariencia, Cobros, Intelligence y Voice en el árbol local. La prueba aislada del PR #12 permanece en `codex/pr-12-portada`.
- **Archivos.** Nuevos adaptadores y contrato en `lib/voice/{recognition,web-speech,vosk-model,vosk-recognition,cartesia-recognition}.ts`. Se actualizaron `lib/voice/{audio-engine,actions,session,server}.ts`, `components/voice/vark-voice.tsx`, `components/intelligence/{assistant-provider,panel,mini-chat}.tsx`, `app/app/{layout,page}.tsx`, `public/voice/pcm-capture.js`, `package.json` y `package-lock.json`. Pruebas en `tests/voice/{recognition,vark-voice}.test.mjs` y `tests/payments/sprint1-intelligence-voice.test.mjs`. Referencias actualizadas en las guías de voz, arquitectura, seguridad, diseño y changelog.
- **Flujo.** El flag de servidor existente habilita el dictado con independencia de la clave de Cartesia. Automático intenta Web Speech en `es-MX` y después Vosk si hay un error técnico recuperable. Cartesia conserva la selección manual, Ink-2, Ink-Whisper, Sonic, las reservas y la liquidación. ElevenLabs y los audios pregrabados conservan la síntesis vigente. El final queda en el borrador para editar y enviar. El intérprete y VARK Confirm conservan sus contratos.
- **Verificación.** Pasaron TypeScript, ESLint, el contraste, el build de producción con Turbopack, 44 pruebas de voz y regresión directa, 44 de Action Engine y 139 de la batería local con JWT de prueba. El build conserva cuatro avisos previos de trazado de archivos en `phrase-files.ts`. Los archivos del modelo y las muestras quedaron fuera del trazado final.
- **Navegador.** Chromium 158 y Firefox 153 completaron seis dictados sintéticos con el worker de Vosk, con una solicitud del modelo por navegador y cierre de las seis capturas y workers. Web Speech se ejercitó con proveedor simulado y el compositor se probó en VARK Intelligence y el mini chat. Firefox no expuso la API nativa. Vosk interpretó la sigla CoDi de forma incorrecta en ambos navegadores. [Tiempos y prueba manual](VARK_VOICE.md#mediciones-de-laboratorio).
- **Pendientes.** Medir la latencia nativa de Web Speech y Cartesia con voz ficticia autorizada, probar el micrófono físico, Safari y Android Chrome, y medir memoria del worker en un entorno que permita aislarla. Quedan evidencias en `D:/Hackathon/build/voice025`. Sin cambios en `.env.local`, migraciones, Supabase remoto, pagos, commits, push ni despliegue.

## 2026-12-06 · Codex · Asistente flotante y micrófono directo

- El widget pasó de 112 × 48 px a 184 × 68 px en escritorio. El micrófono mide 64 px. Por debajo de 1024 px se usan un botón de 148 × 54 px y un micrófono de 54 px por encima de la navegación. Se conservan la marca, el subtítulo Asistente y los colores de cada tema.
- `components/intelligence/assistant-launcher.tsx` presenta el grupo. `components/intelligence/mini-chat.tsx` comparte el controlador de `components/voice/vark-voice.tsx` entre el micrófono externo y el compositor. `app/globals.css` reserva el espacio de la barra y `app/motion.css` define los estados visuales con alternativa sin movimiento.
- Al terminar la captura, el dictado queda en el borrador común y se edita en una tarjeta junto al micrófono. **Enviar instrucción** usa el turno habitual de VARK Intelligence y la reproducción existente. Las propuestas sensibles abren VARK Confirm. Si se interrumpe la red, el borrador queda disponible en la tarjeta y el mini chat.
- Pasaron ESLint, TypeScript, la matriz de contraste, 44 pruebas de voz, 44 de Action Engine y 139 pruebas locales de regresión. El build de Turbopack terminó con los cuatro avisos previos de trazado de `phrase-files.ts`. La revisión con datos ficticios en Chromium cubrió cinco anchos de 320 a 1440 px y los cinco temas en claro y oscuro. El contraste mínimo de las etiquetas e iconos medidos en reposo fue 6.85:1.
- Se verificaron chat, dictado directo, foco, corte de captura, permiso denegado, red débil y desconexión, respuesta desde un ElevenLabs simulado y propuesta CoDi retenida por VARK Confirm. Se comprobó que la navegación y **Revisar operación** en Cobros se pueden usar con el widget visible. Capturas y registros en `D:/Hackathon/build/floating-assistant`.
- Quedan pendientes la comprobación en un móvil físico y una sesión de voz con proveedores en vivo. No se cambiaron proveedores, dependencias, reglas financieras, `.env.local`, Supabase remoto ni el historial de Git.

## 2026-12-09 · Codex · Publicación consolidada para Amplify

- Se consolidaron los avances locales de `codex/integracion-final` sobre `e04ad828` en un checkout separado. `main` estaba 13 commits atrás al iniciar la auditoría. El commit `eda27cd8` reúne Intelligence, Customers, Voice, el asistente flotante, apariencia, Cobros, Resilient y PWA, Pay, Verify, Confirm, migraciones, pruebas y recursos. Los documentos legales se incorporaron como borradores sin los datos reservados de publicación.
- El commit `baa1fc18` incorpora los cinco commits de los PR #11 y #12. Conserva el panel privado, sus paletas y la PWA, y aplica al inicio público la portada ajustada, sus fuentes y transiciones, los metadatos y los recursos de descubrimiento. Se adaptó el icono de Acuerdos, el origen HTTPS de Auth y el trazado de los audios. Cuatro archivos recuperaron los bytes que coinciden con el SHA-256 histórico del benchmark.
- Se actualizó `README.md`, `.env.example`, `.gitignore`, este documento y `CHANGELOG.md`. [Guía de AWS Amplify](AWS_AMPLIFY_DEPLOYMENT.md)
- Validación con Node.js 24.21.0 y un stack Supabase local aislado con migraciones y datos ficticios. Pasaron TypeScript, ESLint, la compilación de producción de Next.js 16.4.6, 203 pruebas de Node.js, 14 suites SQL, el flujo de registro, correo y aislamiento de dos negocios, 16 casos del webhook de Pey y Verify, y el contraste de las paletas. Chrome validó la portada en cinco anchos, el foco y el movimiento reducido, y el micrófono simulado en escritorio y móvil.
- Gitleaks revisó el índice y el historial a publicar. Se comprobaron dos falsos positivos históricos, un valor ficticio de una prueba y un identificador de solicitud. El escaneo de npm informó dos entradas moderadas de una misma cadena `vosk-browser → uuid`, sin corrección automática disponible. [Aviso de uuid](https://github.com/advisories/GHSA-w5hq-g745-h8pq)
- Los PR #11 y #12 conservan su revisión separada contra `main`. La siguiente etapa es una vista previa de Amplify Gen 3 desde `release/aws-amplify` y la revisión del entorno HTTPS, Supabase Auth, empaquetado SSR y recursos del navegador. La validación con proveedores reales y la aprobación legal quedan pendientes.

## 2026-12-09 · Codex · Variables de AWS Amplify Gen 3

- En el checkout de publicación se añadió `.env.aws.example`, se exceptuó solo esa plantilla en `.gitignore` y se aclaró el comentario de Cartesia en `.env.example`. La guía de Amplify contiene la tabla completa, los alcances de AWS y el perfil con el piloto real y los proveedores externos desactivados. Para la revisión técnica y la redacción se usaron las referencias de Supabase y Humanizer.
- La auditoría leyó 27 nombres de `.env.local` y verificó la configuración sin llamar a proveedores. Supabase y FreeLLMAPI apuntan a loopback. La clave administrativa local de Supabase tiene formato JWT heredado y el bloque local de Pey pasa su comprobación de activación para cobros reales. Las variables FreeLLMAPI solo se usan en benchmarks. Los dos ajustes heredados de Cartesia aún se validan, aunque la salida hablada usa ElevenLabs.
- Pasaron 57 pruebas de Voice, Pey y OpenRouter, el build con tres valores públicos ficticios y el control del bundle. En Next.js de producción local, un webhook ficticio devolvió `503` sin secreto y `401` con un secreto inyectado solo en ejecución y una firma inválida. Se verificó que el canonical mantuvo el valor de compilación.
- Se comprobó que `.env.local` conservó sus bytes. Tampoco se modificaron Supabase remoto ni los webhooks de Pey. La comprobación en el entorno concreto de Amplify queda para la primera vista previa.

## 2026-12-09 · Codex · Verificación previa de Supabase remoto

- Comprobó la identidad del origen mediante Auth y JWKS. La clave publicable fue aceptada. El acceso administrativo de la Data API devolvió 401 y el conector denegó el catálogo e historial. Nueve relaciones esperadas no se resolvieron en la Data API.
- Verificó 29 migraciones, un dry-run local sin pendientes, 14 suites SQL y 203 pruebas de Node.js en Supabase aislado. La publicación local de Realtime carece de las tablas de Cobros.
- Preparó la secuencia de comparación, dry-run, aplicación y verificación posterior. La comparación de catálogo y el dry-run remotos quedan pendientes de acceso autorizado. [Diagnóstico de Supabase remoto](SUPABASE_REMOTE_READINESS.md)

## 2026-12-09 · Codex · Dry-run de Supabase en producción

- Verificó la sesión CLI, vinculó el proyecto autorizado en una carpeta aislada y consultó su catálogo. La Secret Key moderna fue aceptada por Auth y la Data API. El proyecto tiene PostgreSQL 17.12 y `pg_cron` 1.6.4 disponible.
- El historial remoto está vacío. El dry-run enumeró las 29 migraciones locales, sin seeds ni roles. Una consulta posterior confirmó que el historial seguía sin existir.
- La CLI reportó cero respaldos físicos y PITR desactivado. Quedan pendientes un respaldo lógico recuperable y la aprobación de la ventana de aplicación. [Lista exacta y procedimiento](SUPABASE_REMOTE_READINESS.md)

## 2026-12-09 · Codex · Migraciones de Supabase en producción

- Cifró el respaldo lógico de esquema, datos y roles y verificó su restauración en Supabase local aislado. La restauración necesitó el administrador nativo del contenedor para una tabla gestionada de Storage. La repetición pasó sin cambiar permisos ni políticas.
- Verificó `qrtnlmbptazykbbraucz` y el dry-run de exactamente 29 migraciones. Aplicó las 29 sin seeds ni roles. El historial coincide y el dry-run posterior quedó vacío.
- Comparó el catálogo remoto con el local. Coinciden 24 tablas públicas con RLS, 97 rutinas, 7 triggers y 31 políticas. Verificó `pg_cron` activo con ejecución exitosa, Auth y la Secret Key moderna. La Data API respetó los permisos de las 24 tablas. Pasaron 14 suites SQL y el aislamiento de dos negocios en local.
- Supabase quedó preparado para la primera vista previa. Queda comprobar la configuración y Auth desde el dominio HTTPS de Amplify. [Resultado y procedimiento](SUPABASE_REMOTE_READINESS.md)

## 2026-12-09 · Codex · Confirmación y reenvío de Auth

- Revisó los logs de Supabase, la cuenta existente, Site URL y las redirecciones. Confirmó un registro repetido posterior a la verificación y una cuenta ya confirmada. La CLI no expuso el HTML remoto. Identificó que producción exigía `token_hash` incluso cuando recibía un callback PKCE.
- Agregó confirmación por POST para evitar el consumo automático del enlace, compatibilidad con PKCE, y reenvío con mensajes de caducidad y límites de envío. Preparó las plantillas exactas en español y documentó SMTP con Resend.
- Verificó en Chrome y Mailpit el registro, reenvío, confirmación, enlaces usados, login, recuperación, persistencia de cookies y callback PKCE. Las solicitudes HEAD y GET de simulación no consumieron el enlace. Pasó el build de producción local.
- Para el trabajo de Auth y la interfaz se consultaron las guías de Supabase, Humanizer y UI/UX Pro Max. Queda verificar el flujo tras actualizar Amplify y contar con autorización para aplicar las dos plantillas de Supabase. [Incidente y plantillas](AUTH_AMPLIFY.md)

## 2026-12-09 · Codex · Diagnóstico temporal del piloto CoDi

- Agregó un evento SSR antes de la comparación del negocio piloto en `lib/payments/pey-server.ts`. Emite indicadores booleanos y un identificador corto de despliegue solo si está disponible en `NEXT_DEPLOYMENT_ID`. La condición y las autorizaciones se conservaron.
- Pasaron 22 pruebas de diagnóstico y del adaptador Pey con dependencias simuladas, ESLint en los archivos de código y TypeScript. El diagnóstico quedó local y pendiente de autorización para publicar y observar en Amplify.

## 2026-12-09 · Antigravity · Prompt 041 — VARK Smart Collect (Cobro manual rápido)

- **Rama y base:** Trabajo realizado en el worktree `release/aws-amplify` (`C:\Users\adria\.codex\worktrees\release-aws-amplify\varkai`, base `ec5da75c`), conservando sin cambios `D:\Hackathon` (`codex/integracion-final`) y sin alterar Pey (`lib/payments/pey-server.ts`, `lib/payments/pey-config.ts`, `lib/payments/pey-actions.ts`, `lib/integrations/pey/client.ts`), `VARK Verify` (`components/checkout/verify-records.tsx`), webhooks (`app/api/webhooks/pey/route.ts`), límites piloto (`$0.01 MXN` / `360 s`), `VARK Voice` ni `Money Timeline`, ni añadir migraciones.
- **Implementación reutilizando el motor financiero existente:**
  - `app/app/cobros/page.tsx`: diferencia en `Captura` las acciones **1. Cobro rápido** (por defecto) y **2. Dictar cobro** (`/app/inteligencia?negocio=...`), valida `?cliente=` y `?adeudo=` contra el negocio activo (`notFound()` si faltan o pertenecen a otro negocio), conserva `?modo=completo` / `?borrador=` con `CheckoutForm`, y expone `pilotMaxAmount` e `initialDebtUnavailableReason`.
  - `components/checkout/smart-collect.tsx`: formulario operativo de Cobro rápido con búsqueda de cliente (opcional para cobro independiente o vinculado a adeudo activo), saldo actual y saldo estimado, concepto sanitizado CoDi, bloqueo por QR pendiente existente en el mismo adeudo con vista previa y confirmación explícita de reemplazo, protección contra doble clic (`lock.current`), integración obligatoria con `VarkConfirm` (`confirmOffer`, `cancelOffer`) y recuperación (`readOperationOutcome(businessId, "codi", review.offer.id)`).
  - `lib/payments/smart-collect-rules.ts` y `lib/ai/actions.ts` (`requestSmartCollectReview`): validación pura y en servidor contra membresía, RLS, tope piloto, saldo pendiente y solicitudes abiertas antes de crear la propuesta con `saveManualReview` (`ai_open_workspace` → `ai_take_turn` → `ai_complete_turn`), delegando la emisión CoDi exclusivamente en `confirmOffer` → `issueCodiQrForConfirmedDraft` → `buildCoDiFormDataFromDraft`.
  - `components/checkout/checkout-form.tsx`, `components/customers/customer-profile.tsx` y `app/app/adeudos/page.tsx`: precarga directa de cliente (`?cliente=<id>`) y adeudo (`?cliente=<id>&adeudo=<id>`).
- **Skills de diseño y texto aplicadas:** Se consultaron `impeccable`, `design-taste-frontend`, `emil-design-eng` y `humanizer` junto con `DESIGN.md`, `PRODUCT.md`, `docs/DESIGN_SYSTEM.md` y `docs/UX_UI_GUIDELINES.md`, conservando el contenedor `.vark-checkout-layout` para escritorio y móvil (`min-w-0`, `min-h-11`), tipografía tabular en montos y `VarkConfirm`.
- **Verificación tras el último cambio:** Pendiente de corrida final completa en el paso inmediato siguiente; en la corrida previa pasaron `tsc --noEmit`, `eslint .`, `focus-contrast.mjs`, `next build` (35 rutas) y 148 pruebas Node incluyendo `tests/payments/smart-collect.test.mjs` (4/4) contra Supabase Local (`VARK_VERIFY_LOCAL=1`, sin cobros reales).
- **Bloqueos / pendientes:** `git` no está instalado en este entorno Windows/WSL (`execvpe(git) failed`), por lo que el `commit` y el `push` hacia GitHub para AWS Amplify deben ejecutarse desde la terminal del usuario donde Git esté disponible. Queda también pendiente la comprobación visual interactiva en navegador real (Playwright/Chrome no disponible en esta sesión) y las pruebas de cobro real si el operador decide probar `$0.01 MXN` en producción.


## 2026-12-13 · Codex · Prompt 042 — Importes configurables de CoDi

- Se conservó el valor predeterminado de $0.01 MXN. El servidor admite PEY_PILOT_MAX_AMOUNT entre $0.01 y $1,000.00 MXN y la migración 20261214051502_pey_configurable_pilot_amount.sql aplica la misma barrera en la reserva. El tope efectivo se muestra en Smart Collect y en el formulario completo. Intelligence consulta el tope antes de preparar una propuesta CoDi y el emisor lo vuelve a validar al confirmar.
- Se añadió la leyenda de pruebas de $0.01 MXN y se documentó la activación en Amplify. El máximo de $1,000.00 es una decisión de este piloto. La especificación pública de Pey no publica un máximo para el campo del QR. Antes de habilitar el importe comercial se debe cotejar la capacidad de la cuenta y de la institución financiera.
- Pasaron 217 pruebas Node, 14 archivos SQL sobre Supabase local, 16 pruebas de webhooks simulados, ESLint, TypeScript y el build. Las reservas SQL y el adaptador simulado cubrieron $0.01, $20, $100, $500 y $1,000 MXN. La migración se ejecutó solo en el stack aislado.
- Se aplicó y verificó la migración en Supabase de producción. Amplify conservó el tope configurado de $0.01 MXN. La reversión restaura la función anterior mediante una migración correctiva. No se hicieron cobros reales.
- En el checkout aislado de publicación pasaron 215 de 216 pruebas Node. El único fallo fue el benchmark histórico 020.4.2, ya presente en 28383fc5. El build exacto de publicación pasó.

## 2026-12-13 · Claude · Prompt 045.1 — Recuperación de la sección legal

- **Dónde está el trabajo:** checkout aislado `C:\Users\adria\.codex\worktrees\prompt-041-qa\varkai`, HEAD separado en `bc8795cf` (`origin/release/aws-amplify`). Codex lo usó para no tocar el índice del worktree `release-aws-amplify`, que conserva cambios ajenos preparados y sin preparar. Ese worktree no tiene cambios del Prompt 045. Sus entradas sin commit de los Prompts 043 y 044 en `CHANGELOG.md` y en este archivo deben conciliarse con estas al publicar.
- **Archivos del Prompt 045:** `app/{terminos,privacidad}/page.tsx`, `components/legal/{legal-links,legal-page}.tsx`, `lib/legal/versions.ts`, `app/registro/RegisterForm.tsx`, `lib/auth/actions.ts`, `components/auth/auth-frame.tsx`, `app/page.tsx`, `app/app/acerca-de/page.tsx`, `components/voice/vark-voice.tsx`, `proxy.ts`, `app/sitemap.ts`, `supabase/migrations/20261214053638_legal_registration_acceptance.sql`, `tests/auth/legal-acceptance.test.mjs`, `tests/sql/legal_acceptance.sql`, `tests/supabase/local-auth.mjs` y `docs/legal/PENDIENTES_LEGALES_VARK.md`.
- **Cómo funciona la aceptación:** el formulario envía `acceptTerms`, `consentAccountPrivacy` y las versiones. `registerAction` rechaza el alta si falta algo o la versión no coincide y guarda las versiones en los metadatos de Auth. Un disparador diferido en `auth.users` exige esas versiones a las altas por correo sin confirmar y registra la evidencia en `vark_legal_private.registration_acceptances`. Las cuentas creadas por administración con correo confirmado quedan fuera.
- **Pruebas (arnés `D:\Hackathon\build\release-qa\run.mjs`, solo stack ficticio):** 15 archivos SQL aprobados, 217/218 Node (fallo histórico 020.4.2), TypeScript, ESLint, contraste, Auth e2e y build aprobados. Registro desde la interfaz con evidencia guardada. Revisión visual de `/terminos`, `/privacidad`, `/registro`, `/iniciar-sesion` y portada en claro, oscuro y móvil.
- **No verificado en navegador:** Acerca de VARK y el aviso de voz requieren sesión; se comprobaron por código y pruebas. El aviso de voz usa `window.confirm` y se repite en cada carga de la aplicación.
- **Pendientes para publicar:** autorización del usuario; aplicar `20261214053638` en Supabase de producción antes o junto con el código (sin la migración la aceptación solo se valida en el servidor de la aplicación); commit y push a `release/aws-amplify` desde este checkout; despliegue en Amplify y comprobación de las rutas públicas. Pendientes legales y de conservación en `docs/legal/PENDIENTES_LEGALES_VARK.md` sección 5.
- **Siguiente paso:** revisión del texto por el responsable y, con su autorización, publicación.
## 2026-12-14 · Claude · Prompts 045.2 y 045.3 — Ajustes legales aprobados

- Se leyó el artículo 31 de la LFPDPPP en el PDF oficial de la Cámara de Diputados (última reforma DOF 14-11-2025): 20 días hábiles para comunicar la determinación, 15 para hacerla efectiva y una sola ampliación por un periodo igual. El aviso refleja además la gratuidad (art. 34) y el plazo de 15 días para acudir a la Secretaría Anticorrupción y Buen Gobierno (art. 40).
- El aviso separa a los proveedores encargados (Supabase, AWS Amplify, Pey, Cartesia, ElevenLabs y OpenRouter) de las transferencias. Declara que no hay transferencias que requieran consentimiento y enumera solo las permitidas por el art. 36 (ejecución del pago e instituciones financieras, autoridades). Identifica al responsable como la persona que atiende las solicitudes ARCO.
- Se agregó `docs/legal/PROCEDIMIENTO_ARCO.md`, verificado contra las llaves foráneas reales: acceso por consultas de lectura, rectificación con reversión de pagos, bloqueo operativo con suspensión en Supabase Auth y supresión o anonimización de datos no financieros. Una cuenta con historial financiero no puede borrarse por completo (`on delete restrict`). `docs/legal/TEXTOS_LEGALES_2026-12-13.1.md` contiene el texto aprobado.
- Pasaron 15 archivos SQL, Auth e2e, TypeScript, ESLint, contraste y build. Node 217/218 con el fallo histórico 020.4.2. La versión legal sigue en `2026-12-13.1` porque no se había publicado.

## 2026-12-14 · Codex · Prompt 047 — Conversación continua y recibos PDF

- Checkout de publicación `release/aws-amplify`. HEAD local `28383fc5`, referencia remota comprobada `0f97066e`, dos commits adelante del HEAD local. Se conservaron los cambios previos, incluidos los del índice. La validación se hizo sobre el árbol de trabajo de publicación. La integración posterior partió de 0f97066e y conservó el aviso de privacidad de voz de la versión publicada.
- Cobros. `components/checkout` actualiza captura y revisión y `components/confirm/vark-confirm.tsx` permite partidas repetidas en el desglose. `lib/ai`, `lib/domain/checkout/rules.ts`, `lib/payments` y `lib/integrations/pey` validan el concepto opcional. La especificación de Pey solo exige `amount` al crear el QR. La omisión o ausencia de concepto vuelve como cadena vacía y solo coincide con una reserva sin concepto. [Especificación de Pey](https://docs.pey.mx/openapi.json)
- `supabase/migrations/20261214172332_optional_checkout_concept.sql` conserva la reserva y los límites de `20261214051502`, los controles de cliente y adeudo y el ámbito multiempresa. El QR tradicional usa la propuesta persistida y su huella en VARK Confirm. La generación conserva la clave de solicitud del formulario para poder recuperar o volver a verificar el resultado.
- Voz. `components/intelligence/{assistant-provider,mini-chat,panel}.tsx`, `components/voice/{playback,vark-voice,continuous}.tsx` y `lib/voice/continuous.ts` coordinan el fin auténtico de reproducción con el siguiente turno. El modo se activa con una acción explícita, conserva las preferencias vigentes y detiene la reactivación si faltan permisos, red o audio, o si hay una propuesta por autorizar. Se mantienen Cartesia y ElevenLabs.
- Recibos. `app/api/pay/receipt/route.ts`, `lib/payments/{requests,receipt,receipt-share}.ts`, `components/checkout/{verify-records,receipt-download}.tsx` y `package*.json` generan y comparten el recibo. Se cotejan sesión, membresía, solicitud confirmada y evidencia aplicada por el mismo importe. El PDF se entrega en la respuesta privada. VARK Reports conserva su resumen de cartera, CSV e impresión. El recibo individual se obtiene desde el detalle de VARK Verify.
- Diseño. Impeccable Audit verificó los componentes tocados, Design Taste orientó la jerarquía y Emil Design Engineering el ciclo de interacción. Humanizer y UI/UX Pro Max guiaron el texto y los estados. El sistema visual, los tokens y la preferencia de movimiento se conservaron.
- Verificación local. Pasaron 225 pruebas Node, 16 archivos SQL y 16 pruebas del webhook, además de TypeScript, ESLint y build de producción. Impeccable detectó cero hallazgos automáticos en los controles revisados. Chrome verificó cuatro emisiones ficticias con autorización explícita, concepto ausente o presente, y duplicación de resultados finales del reconocedor. También verificó captura cerrada durante TTS, reactivación al terminar audio real de prueba, recuperación por permisos, pausa por desconexión y cancelación.
- Chrome descargó y abrió el PDF. Un pago pendiente y un negocio ajeno devolvieron 404. El selector nativo se simuló para comprobar el archivo y la activación del usuario. La alternativa a 390 px mostró la descarga y el enlace de WhatsApp sin datos de pago. Quedan pendientes una prueba con la app nativa de WhatsApp y una prueba de interoperabilidad en un entorno autorizado de Pey.
- Siguiente paso, previa autorización. Comprobar la activación en Amplify y validar el comportamiento de Pey test al omitir el concepto.

### Archivos del Prompt 047

- Captura y revisión. `app/app/cobros/page.tsx`, `components/checkout/{checkout-form,smart-collect,verify-draft}.tsx` y `components/confirm/vark-confirm.tsx`.
- Validación y emisión. `lib/ai/{actions,checkout,clarifications,contracts,tools}.ts`, `lib/ai/openrouter.server.mjs`, `lib/domain/checkout/rules.ts`, `lib/integrations/pey/{client,payment-event}.ts`, `lib/payments/{codi-draft,form,pey-actions,presentation,smart-collect-rules}.ts` y `supabase/migrations/20261214172332_optional_checkout_concept.sql`.
- Voz. `components/intelligence/{assistant-provider,mini-chat,panel}.tsx`, `components/voice/{continuous,playback,vark-voice}.tsx` y `lib/voice/continuous.ts`.
- Recibos. `app/api/pay/receipt/route.ts`, `components/checkout/{receipt-download,verify-records}.tsx`, `lib/payments/{receipt,receipt-share,requests}.ts`, `package.json` y `package-lock.json`.
- Pruebas y continuidad. `tests/payments/{prompt047,vark-intelligence23}.test.mjs`, `tests/voice/continuous.test.mjs`, `tests/sql/optional_checkout_concept.sql`, `docs/CHANGELOG.md` y `docs/CONTEXTO_Y_CONTINUIDAD.md`.

## 2026-12-14 · Claude · Prompt 048 — VARK Intelligence generalista y VARK Voice 2.0

- **Base y método.** Checkout aislado `D:\Hackathon\build\worktrees\voice-2`, rama `claude/glm-voice-048`, creada desde `origin/release/aws-amplify` (`d595ef7e`). No se tocaron el checkout principal ni los worktrees de Codex. El commit de esta integración se publica en `release/aws-amplify`. El SHA y el despliegue de Amplify quedan en el informe del hilo y en el siguiente relevo.
- **Voz.**
  - Un solo ciclo: `lib/voice/conversation.ts`.
  - Un solo envío: `submitDictation` → `sendTurn({ source: "voice", onAudioFinished })`, con compuerta de duplicados.
  - Un solo botón de conversación continua.
  - Se conservaron el aviso de privacidad, `isPlaybackActive`, `restartListening`, el corte de la respuesta y la pausa de la continua ante una propuesta.
- **Intelligence.**
  - `unequivocal()` decide qué resuelve el intérprete local sin modelo.
  - Con `glm`, el resto lo interpreta GLM, con campos anclados, bloqueos previos y pregunta ante dos importes.
  - Si el presupuesto se agota o la cuota no se verifica, el turno sigue con el respaldo determinista y un mensaje claro.
  - El modo se lee con `interpreterMode()`.
- **Archivos.**
  - Voz: `components/voice/vark-voice.tsx`, `components/intelligence/{assistant-provider,mini-chat,panel,message-view,assistant-launcher}.tsx`, `lib/voice/{conversation,endpointing,web-speech,cartesia-recognition,audio-engine,recognition,session,vosk-recognition}.ts`.
  - Intelligence: `lib/ai/{glm-brain,turn-runner}.ts`, `lib/ai/openrouter.server.mjs`, `lib/ecosystem/catalog.ts`.
  - Eliminados: `lib/voice/continuous.ts`, `components/voice/continuous.tsx`, `tests/voice/continuous.test.mjs`.
  - Pruebas: `tests/voice/{conversation,voice2-pipeline,vark-voice}.test.mjs`, `tests/payments/{glm-generalist,vark-intelligence22}.test.mjs`.
  - Benchmarks: `scripts/benchmark/voice2-*.mjs`.
  - Documentación: `docs/{VARK_VOICE_2,VARK_GLM_INTEGRATION,VARK_VOICE,AWS_AMPLIFY_DEPLOYMENT}.md`, `.env.aws.example`, `docs/capturas/voice-2/`.
- **Pruebas.**
  - Node: 244/253 aprobadas, 0 fallidas, 9 omitidas por JWT.
  - JWT en Supabase Local: 28/29. Falla `legal-acceptance` porque la migración `20261214053638` falta solo en local.
  - Voz 53/53 y GLM generalista 12/12. TypeScript, ESLint y `next build --webpack` aprobados.
  - Evaluaciones offline sin fallas. `glm-current` 149/150.
  - GLM real: `intelligence23`, principal y ciego, sin fallas ni errores críticos. Corpus de voz con 100 % de intención.
  - Laboratorio de navegador con 12 estados: un solo aviso de privacidad y cero envíos duplicados.
  - En Windows, los archivos congelados de `action-engine2` necesitan LF.
- **No verificado:** Web Speech con micrófono físico, audio real de comerciantes y ruido de tienda.
- **Migraciones.** Ninguna nueva. Producción ya tenía las del Prompt 047.
- **Siguiente paso:** confirmar en producción `VARK_AI_MODE=glm`, `OPENROUTER_API_KEY` como Secret y el límite mensual de la clave. Después, revisar el registro `[intelligence] clasificación` (`mode=glm`, `budget`) durante los primeros días.
