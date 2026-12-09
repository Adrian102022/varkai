> **Borrador para validación.** No constituye un aviso vigente ni una declaración aprobada.

# Aviso de privacidad integral de VARK AI

> **Estado del documento:** Borrador oficial preparado para el Hackatón México 2026 con base en la auditoría técnica del código fuente de VARK AI al 4 de diciembre de 2026. Contiene marcadores entre corchetes (`[...]`) que el responsable debe completar y validar con asesoría legal antes de publicar la aplicación en producción o recabar datos reales de terceros.

**Última actualización:** 5 de diciembre de 2026
**Versión:** `1.1-hackaton-2026`
**Aplicación:** VARK AI (*"Administra tu negocio hablando."*)
**Responsable:** Roberto Adrian Espinal Leaños (persona física, bajo el nombre comercial Mexvark)

---

## 1. Identidad y domicilio del responsable

**Roberto Adrian Espinal Leaños**, persona física que opera bajo el nombre comercial **Mexvark** (nombre comercial no constituido como persona moral ni sociedad mercantil), con domicilio en **[domicilio reservado para la versión validada]**, es el responsable del tratamiento de los datos personales que se recaban y administran a través de la aplicación web VARK AI.

Para cualquier asunto relacionado con la protección de datos personales y el ejercicio de derechos ARCO, ponemos a tu disposición el siguiente medio de contacto oficial:

- **Correo electrónico de privacidad y derechos ARCO:** `[canal ARCO reservado para la versión validada]`
- **Asunto sugerido para solicitudes:** `Solicitud de derechos ARCO - VARK AI`
- **Canal de atención adicional:** `[CANAL DE ATENCIÓN ADICIONAL, SI SE HABILITA]`

---

## 2. Alcance y personas titulares a las que aplica

Este aviso de privacidad regula el tratamiento de datos personales en VARK AI y aplica a cuatro categorías de personas titulares:

1. **Comerciantes, propietarios y administradores (`owner` y `admin`):** Personas que crean una cuenta, configuran uno o más negocios, vinculan su cuenta receptora de cobros y administran la cartera y el equipo de su comercio.
2. **Usuarios autorizados del negocio (`staff` e invitados):** Colaboradores invitados por correo electrónico por un propietario o administrador para consultar cartera, registrar operaciones o emitir cobros según su rol.
3. **Clientes y pagadores registrados por el comercio:** Personas cuyos datos de identificación, contacto, adeudos, acuerdos o referencias de pago son capturados por el comerciante o su equipo para llevar el control de cobranza o solicitar pagos mediante CoDi.
4. **Visitantes y usuarios de prueba o demostración:** Personas que acceden a la portada pública, a la prueba de dictado en el navegador o a entornos controlados de evaluación del Hackatón México 2026.

**Delimitación de responsabilidad frente a clientes y pagadores del comercio:**
Respecto de las cuentas de usuario, perfiles, preferencias e invitaciones de la plataforma, **Roberto Adrian Espinal Leaños** (bajo el nombre comercial Mexvark) actúa como **responsable** del tratamiento. Respecto de los datos de clientes finales y pagadores que cada comercio decide capturar y administrar dentro de su espacio de negocio en VARK AI, cada comercio es responsable de contar con una base lícita y poner a disposición de sus clientes la información de privacidad correspondiente; Roberto Adrian Espinal Leaños proporciona la infraestructura tecnológica para dicho registro y, en lo aplicable a la integración de cobros CoDi, observa las obligaciones descritas en la sección 8 de este aviso. `[REQUIERE_REVISION_LEGAL: confirmar la cláusula de asignación de roles responsable/encargado entre el operador de VARK AI y cada comercio cliente en los Términos de Uso finales.]`

---

## 3. Datos personales que se recaban y tratan

Con base en la arquitectura real de VARK AI, los datos personales tratados se agrupan en las siguientes categorías:

### 3.1 Datos de identificación y cuenta de usuario
- Nombre completo (`public.profiles.full_name`).
- Correo electrónico de registro, inicio de sesión, recuperación de contraseña o invitación a un negocio (`auth.users.email`, `public.business_invitations.email`).
- Identificador técnico único de usuario y sesión de autenticación (`auth.users.id`, tokens de sesión administrados por Supabase Auth).
- Rol operativo dentro de cada negocio (`owner`, `admin` o `staff` en `public.business_members`).
- Preferencias de interfaz y voz (`public.user_preferences.voice_autoplay`, preferencia visual `vark-theme`).

### 3.2 Datos del negocio y de clientes capturados por el comercio
- Nombre comercial del negocio, zona horaria de acuerdos y días configurados para avisos de cobranza (`public.businesses`).
- Nombre o alias del cliente (`public.customers.name`).
- Dato de contacto opcional del cliente, como teléfono o correo (`public.customers.contact`).

### 3.3 Datos financieros, comerciales y de cobranza
- Adeudos registrados: concepto, descripción opcional, importe original en pesos mexicanos (MXN) y fecha de vencimiento (`public.debts`).
- Abonos manuales y reversiones auditables: monto, método (`efectivo`, `transferencia`, `otro`), referencia opcional, notas y fecha de pago (`public.debt_payments`).
- Operaciones del punto de cobro: conceptos, cantidades, precios unitarios, total, efectivo recibido, cambio y modalidad (`public.checkout_operations`, `public.checkout_items`, `public.checkout_payments`).
- Acuerdos y planes de pago: modalidad (`promise` o `plan`), parcialidades, fechas de vencimiento, asignaciones e historial de cambios (`public.payment_agreements`, `public.agreement_installments`, `public.agreement_allocations`, `public.agreement_history`).
- Solicitudes de cobro CoDi y evidencia de verificación: importes, referencia numérica de 7 dígitos (`num_ref`), identificador externo de QR (`codi_qr_id`), cadena e imagen del QR, identificador de transacción de Pey (`transaction_id`), identificador de entrega de webhook (`delivery_id`), fecha de pago y estado de conciliación (`public.payment_requests`, `public.payment_events`, `public.pey_qr_attempts`, `public.pey_webhook_events`, `public.pey_qr_reconciliation_checks`).
- Datos de presentación de cobro: canal (`qr`, `push` o `link`), concepto de hasta 40 caracteres y, únicamente en modalidad `push` de prueba, últimos 4 dígitos y huella criptográfica SHA-256 del teléfono (`public.vark_pay_presentations.phone_last_four`, `phone_fingerprint`). El número celular completo de una solicitud CoDi no se almacena en la base de datos.
- Identificadores técnicos de la cuenta receptora vinculada al proveedor de pagos: identificador ULID de cuenta o vinculación de credencial, estado CoDi y huellas criptográficas privadas de verificación (`public.payment_receiving_accounts`). En consultas técnicas de verificación, VARK AI únicamente lee hasta los últimos 4 dígitos de la CLABE (`clabeLast4`) y nunca almacena la CLABE completa en la base de datos.

### 3.4 Datos de interacción con el asistente (VARK Intelligence)
- Instrucciones en texto enviadas por el usuario y transcripciones resultantes del dictado.
- Contexto operativo de la sesión activa: historial acotado de turnos recientes, sección actual, preguntas pendientes y borradores de propuesta en `vark_ai_private.sessions` y `vark_ai_private.proposals` (con vigencia de 5 minutos y huella `digest` SHA-256 para VARK Confirm).

### 3.5 Datos de voz (VARK Voice)
- Flujo de audio en tiempo real (PCM 16 kHz) capturado únicamente después de que el usuario activa manualmente el micrófono, transmitido al proveedor de reconocimiento de voz para obtener texto editable.
- Texto generado por el servidor (máximo 280 caracteres por solicitud) para sintetizar respuestas habladas en formato MP3.
- Telemetría operativa de consumo sin contenido de audio ni texto: identificador de usuario y negocio, tipo de operación (`stt`, `batch` o `tts`), proveedor (`cartesia` o `elevenlabs`), modelo, conteo de caracteres, estado, código de error y latencia en milisegundos (`vark_ai_private.voice_usage`).

### 3.6 Datos técnicos y de operación en navegador
- Cookies de sesión de autenticación administradas en el servidor y preferencia de tema (`vark-theme`).
- Borradores temporales de formularios y del chat activo almacenados exclusivamente en `sessionStorage` del navegador del usuario.

### 3.7 Datos que VARK AI NO recaba
De acuerdo con el diseño actual verificado en el código:

- **No** recabamos contraseñas bancarias, NIP, números de tarjeta de crédito o débito, códigos CVV ni credenciales de banca móvil.
- **No** almacenamos cuentas CLABE completas de clientes ni de pagadores.
- **No** creamos ni almacenamos huellas vocales, perfiles biométricos de voz ni realizamos identificación biométrica del hablante.
- **No** solicitamos datos personales sensibles conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (origen racial o étnico, estado de salud, información genética, creencias religiosas, afiliación sindical, opiniones políticas o preferencia sexual). Recomendamos a los comercios no introducir datos sensibles en campos de texto libre como notas o descripciones.

---

## 4. Datos financieros y patrimoniales

Los adeudos, abonos, montos de venta, planes de pago, solicitudes de cobro CoDi y registros de verificación constituyen datos de naturaleza financiera o patrimonial. Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP, publicada en el Diario Oficial de la Federación el 20 de marzo de 2025), el tratamiento de datos financieros o patrimoniales requiere el **consentimiento expreso** de su titular, salvo en las excepciones legales aplicables cuando tengan el propósito de cumplir obligaciones derivadas de una relación jurídica entre el titular y el responsable.

VARK AI recabará manifestación expresa antes de habilitar el uso de cuentas con datos reales en producción, conforme al diseño de captura de consentimiento documentado en la matriz de cumplimiento del proyecto.

**Aclaración sobre naturaleza del servicio:** VARK AI es una herramienta de software administrativo y de conciliación operativa. **No es un banco, no es una institución de tecnología financiera, no capta, recibe ni custodia fondos de los comercios ni de los pagadores, y no procesa directamente transferencias interbancarias.** La liquidación de fondos ocurre entre las instituciones bancarias participantes de la red CoDi del Banco de México, utilizando la interfaz técnica (API) de Pey como canal de generación y notificación de cobros.

---

## 5. Finalidades del tratamiento

### 5.1 Finalidades primarias (necesarias para el servicio)
Tratamos tus datos personales únicamente para las siguientes finalidades necesarias para operar VARK AI:

1. Crear, autenticar y mantener tu cuenta de usuario, así como gestionar sesiones, confirmaciones de correo electrónico y recuperación de contraseña.
2. Administrar espacios de negocio aislados, membresías, roles (`owner`, `admin`, `staff`) e invitaciones de colaboradores.
3. Registrar y consultar clientes, adeudos, vencimientos, abonos manuales, reversiones auditables, ventas de mostrador y acuerdos de pago.
4. Generar reportes operativos y exportaciones solicitadas por el comercio en formato CSV o vista imprimible.
5. Solicitar cobros CoDi a través de la integración autorizada con Pey, mostrar el código QR correspondiente y conciliar pagos únicamente con evidencia verificada (VARK Verify).
6. Interpretar instrucciones en lenguaje natural por texto o voz para consultar información del negocio o preparar borradores de operación sujetos siempre a revisión y confirmación explícita del usuario (VARK Confirm).
7. Conservar borradores temporales en tu navegador para evitar pérdida de información ante cortes de conexión (VARK Resilient).
8. Prevenir abusos, controlar cuotas operativas por minuto, garantizar la seguridad del sistema, atender incidentes y cumplir obligaciones legales aplicables.

### 5.2 Finalidades secundarias (no necesarias para el servicio)
**Actualmente VARK AI no trata datos personales para finalidades secundarias.** En particular:

- No enviamos publicidad comercial ni correos de mercadotecnia de terceros.
- No vendemos, alquilamos ni comercializamos datos personales ni información financiera de los comercios o sus clientes.
- No realizamos perfilamiento crediticio ni publicidad comportamental.

En caso de que en una versión futura se incorporen finalidades secundarias (por ejemplo, encuestas opcionales de producto o comunicaciones promocionales), se actualizará este aviso y se ofrecerá un mecanismo claro y previo para negar o revocar tu consentimiento sin condicionar el acceso a las funciones principales.

---

## 6. Uso de inteligencia artificial (VARK Intelligence)

VARK AI utiliza un modelo de lenguaje externo (`z-ai/glm-5.3-flash`, desarrollado por Z.ai) accedido desde el servidor a través de **OpenRouter** con enrutamiento fijado exclusivamente a **Fireworks AI** (`fireworks/flex`), además de reglas deterministas propias en el servidor.

Para proteger tu información en este componente:

- **Qué se envía:** La instrucción que escribes o dictas, la fecha de referencia, la sección activa del panel y, cuando se trata de una continuación válida, el contexto acotado de turnos recientes o los nombres necesarios para desambiguar un borrador. Nunca se envían credenciales bancarias, contraseñas ni claves privadas.
- **Restricciones técnicas configuradas en el código:** Cada solicitud a OpenRouter incluye las banderas `provider.zdr: true` (Zero Data Retention) y `provider.data_collection: "deny"`, restringiendo el enrutamiento exclusivamente a `fireworks/flex` sin respaldos a otros proveedores (`allow_fallbacks: false`). El alcance contractual efectivo de estas banderas depende de los términos vigentes de OpenRouter y Fireworks AI (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` en el plan productivo final).
- **Supervisión humana obligatoria (sin decisiones únicamente automatizadas):** La inteligencia artificial solo interpreta intenciones y redacta respuestas o borradores. **El modelo nunca ejecuta de forma autónoma altas de clientes, registros de adeudos, abonos, reversiones ni emisiones de cobros CoDi.** Toda operación que modifica datos o genera un cobro pasa por validación en servidor y exige confirmación explícita del usuario mediante **VARK Confirm**. Ningún pago se marca como liquidado por texto de IA; se exige evidencia verificada del proveedor mediante **VARK Verify**.
- **Derecho de oposición frente a tratamientos automatizados:** Conforme a la LFPDPPP de 2025, puedes oponerte a tratamientos automatizados que produzcan efectos jurídicos o te afecten significativamente. Además, todas las funciones de VARK AI pueden operarse directamente desde las pantallas manuales del panel sin utilizar el asistente conversacional.

---

## 7. Uso de voz (VARK Voice)

El acceso al micrófono solo se solicita cuando el usuario presiona explícitamente el botón de voz y puede sustituirse en cualquier momento por entrada de texto editable.

1. **Reconocimiento de voz (Speech-to-Text):** Se realiza mediante **Cartesia** (modelo `ink-2` vía WebSocket en tiempo real y adaptador `ink-whisper` para grabaciones completas). El servidor de VARK AI emite un token temporal de 60 segundos con permiso acotado exclusivamente a `stt`; la clave de API nunca se expone al navegador. En la portada pública puede emplearse de forma local la Web Speech API del navegador del usuario, sujeta a las políticas del fabricante del navegador.
2. **Síntesis de voz (Text-to-Speech):** Las respuestas habladas se generan desde el servidor mediante **ElevenLabs** (modelo `eleven_multilingual_v2`, voz preseleccionada *Diana*) enviando únicamente el texto aprobado por el servidor (máximo 280 caracteres). Para mensajes frecuentes sin datos personales (por ejemplo, confirmación genérica de cobro generado, pago confirmado o mensaje fuera de alcance), VARK AI reproduce archivos MP3 estáticos pregrabados almacenados localmente en la aplicación, reduciendo envíos al proveedor externo.
3. **Almacenamiento de audio y no biometría:** VARK AI **no guarda archivos de audio crudo del usuario ni grabaciones de voz en su base de datos PostgreSQL**, y **no utiliza el audio para autenticación biométrica ni reconocimiento de identidad**.
4. **Advertencia sobre entrenamiento en proveedor de síntesis:** Según la documentación pública de ElevenLabs consultada el 4 de diciembre de 2026, los planes de autoservicio pueden habilitar por defecto el uso de solicitudes para mejora de modelos salvo que el titular de la cuenta desactive dicha opción en la configuración de privacidad o contrate un plan Enterprise con modo Zero Retention. La verificación y desactivación expresa de esta opción en la cuenta productiva es un requisito obligatorio antes de operar con datos reales (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`).

---

## 8. Integración con Pey (Koshi, S.A. de C.V.) y CoDi

Para la emisión de cobros digitales CoDi y su verificación, VARK AI se integra vía API con **pey®**, servicio operado por **Koshi, S.A. de C.V.** (en adelante, **Pey** o **Koshi**).

### 8.1 Delimitación de roles y responsabilidades
En congruencia con la Cláusula 9 de los Términos y Condiciones del API de Pey (`https://pey.mx/legal/terminos-api`), respecto de los datos de pagadores vinculados al servicio API:

- **Roberto Adrian Espinal Leaños** (como Integrador) asume el carácter de **responsable** frente a Koshi respecto de los datos enviados a través de la API y garantiza contar con el aviso de privacidad y las bases lícitas aplicables.
- **Koshi, S.A. de C.V.** actúa como **encargado** del tratamiento de los Datos de Pagadores en la prestación técnica del servicio API, tratando dicha información conforme a las instrucciones derivadas de la integración y bajo las medidas de seguridad establecidas en su contrato.
- Respecto de los datos recabados directamente por Koshi a través de su portal de negocios, sitio web o alta de cuenta del comercio, Koshi actúa como responsable conforme a su propio Aviso de Privacidad (`https://pey.mx/legal/aviso-de-privacidad`).

### 8.2 Datos intercambiados con Pey
- **Enviados a Pey al solicitar un QR CoDi (`POST /codi/qr`):** Importe en MXN, concepto depurado de hasta 40 caracteres sin acentos, vigencia en segundos (360 a 3,600 s), referencia numérica de 7 dígitos (`numRef`), identificador interno de solicitud (`varkRequest`) en metadatos y, en modo explícito, el identificador ULID de la cuenta receptora (`bankAccountId`). VARK AI no envía a Pey el nombre ni el correo de los clientes en el payload del QR, salvo que el comercio los escriba dentro del concepto de 40 caracteres.
- **Recibidos de Pey (respuesta API y webhooks `POST /api/webhooks/pey`):** Identificador de QR (`codiQrId`), cadena e imagen del QR, identificador de transacción (`transactionId`), monto, fecha de pago (`datePaid`), referencia (`numRef`), concepto, identificador de API key y, en su caso, identificador de cuenta receptora. Todos los webhooks se verifican criptográficamente con la librería `standardwebhooks` antes de procesarse y se corroboran con consultas autenticadas (`GET /transaction/codi/qr/{id}`).

### 8.3 Aviso de independencia institucional
Conforme a la Regla 16.3 del Hackatón México 2026 y a la naturaleza técnica de la integración, **VARK AI es un proyecto independiente desarrollado por el equipo Mexvark**. No constituye un banco ni institución regulada, no custodia dinero y no cuenta con aval, respaldo, patrocinio ni certificación oficial de **Koshi, S.A. de C.V. (pey®)** ni del **Banco de México**. Las marcas *CoDi®* y *pey®* pertenecen a sus respectivos titulares.

---

## 9. Encargados, remisiones y transferencias de datos

Para operar la plataforma, VARK AI realiza **remisiones** de datos personales a proveedores tecnológicos que actúan como encargados del tratamiento o prestadores de infraestructura, lo que puede implicar el alojamiento o tránsito internacional de información fuera de México (principalmente en Estados Unidos o la región de nube que el responsable configure en producción):

| Proveedor | Rol en VARK AI | Datos remitidos | Ubicación / DPA / Retención |
| --- | --- | --- | --- |
| **Supabase (Supabase Pte. Ltd.)** | Base de datos PostgreSQL, autenticación (Auth) y sincronización en tiempo real (Realtime). En desarrollo actual opera en instancia local Docker (`vark-ai-local`). | Cuentas, perfiles, negocios, clientes, adeudos, pagos, acuerdos, solicitudes CoDi y sesiones de IA. | Región AWS seleccionable al desplegar en nube; DPA disponible en consola. `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` región definitiva y firma de DPA. |
| **Koshi, S.A. de C.V. (pey®)** | Proveedor de API para emisión y verificación de cobros CoDi. | Importes, conceptos (<=40 caracteres), referencias numéricas, metadatos de solicitud y eventos de pago. | México / infraestructura del proveedor. Regido por Términos del API de Pey (Cláusula 9). `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` en entorno productivo del responsable. |
| **OpenRouter, Inc.** | Enrutador de API de inferencia para VARK Intelligence. | Instrucciones en texto, contexto acotado del turno y fecha de referencia, con banderas `zdr: true` y `data_collection: "deny"`. | Estados Unidos / internacional. `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` términos vigentes y ausencia de retención en cuenta productiva. |
| **Fireworks AI, Inc.** | Subencargado / proveedor de inferencia ejecutando `z-ai/glm-5.3-flash` (`fireworks/flex`). | Misma carga remitida vía OpenRouter para inferencia estructurada sin almacenamiento. | Estados Unidos / internacional. `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` cobertura ZDR y DPA aplicables vía OpenRouter. |
| **Cartesia, Inc.** | Reconocimiento de voz (STT `ink-2` / `ink-whisper`). | Flujo de audio PCM durante el dictado activo (vía token temporal de 60 s). | Estados Unidos / internacional. `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` plan contratado, retención y DPA (ZDR solo en Enterprise). |
| **ElevenLabs, Inc.** | Síntesis de voz (TTS `eleven_multilingual_v2`). | Texto de respuesta aprobado por el servidor (<=280 caracteres) cuando no existe frase pregrabada local. | Estados Unidos / internacional. `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` desactivación de entrenamiento (`Data use` opt-out) y plan/DPA. |
| **Proveedor de hospedaje web y túneles** | Hospedaje productivo de Next.js aún no desplegado públicamente (en pruebas locales se ha empleado ngrok solo para webhook de desarrollo). | Tráfico HTTP/TLS de la aplicación. | `[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]` proveedor final de hospedaje (p. ej. Vercel u otro) y su DPA antes del lanzamiento. |

**Envío manual opcional por WhatsApp (`wa.me`):** En las pantallas de Acuerdos y Cobros, VARK AI ofrece enlaces externos (`https://wa.me/...`) que abren la aplicación de WhatsApp en el dispositivo del comerciante con un texto editable precargado (recordatorio de pago o datos del cobro). VARK AI **no envía mensajes automáticamente** ni integra servidores de WhatsApp o Meta; si el comerciante decide pulsar el botón y enviar el mensaje, dicho envío queda bajo su control directo y sujeto al aviso de privacidad de WhatsApp / Meta.

**Transferencias a terceros distintos de encargados:** **Roberto Adrian Espinal Leaños** no realiza transferencias de datos personales a terceros para fines comerciales, publicitarios o de intermediación de datos. Únicamente podrán realizarse transferencias sin requerir consentimiento en los casos previstos por la LFPDPPP (por ejemplo, cumplimiento de obligaciones jurídicas o requerimiento fundado y motivado de autoridad competente).

---

## 10. Almacenamiento local, cookies, sesión y modo resiliente

VARK AI utiliza únicamente mecanismos técnicos estrictamente necesarios para autenticación, preferencias y continuidad operativa (**VARK Resilient**). No utiliza cookies de publicidad, rastreadores de terceros ni analítica de marketing.

| Mecanismo | Claves / alcance verificado en código | Datos guardados | Vigencia / borrado |
| --- | --- | --- | --- |
| **Cookies de sesión** | Cookies administradas por `@supabase/ssr` y `proxy.ts`. | Token de sesión autenticada para operar `/app`. | Durante la sesión activa; se invalidan al cerrar sesión. |
| **Cookie de tema** | `vark-theme` (`path=/; SameSite=Lax`). | Preferencia visual (`light`, `dark` o `system`). Sin datos personales. | 1 año (`max-age=31536000`). |
| **`localStorage`** | `vark-theme`. | Preferencia visual para evitar parpadeo al cargar. | Persistente hasta limpieza del navegador. |
| **`sessionStorage`** | `vark-draft:v1:<usuario>:<negocio>:<formulario>` y `vark-assistant-chat:<usuario>:<negocio>`. | Borradores de formularios en curso (sin contraseñas, tokens, audio ni teléfono de solicitud CoDi) y mensajes del chat activo en la pestaña. | Caduca a las 24 horas (borradores), al cerrar la pestaña o inmediatamente al cerrar sesión (`clearWorkspaceStorage`). |
| **Service Worker / Cache Storage** | Caché pública `vark-public-v1` (`public/vark-sw.js`). | Únicamente 5 archivos estáticos públicos (`/vark-offline.html`, `/vark-offline.js`, `/vark-192.png`, `/vark-512.png`, `/voice/pcm-capture.js`). **Nunca** almacena páginas privadas, respuestas de API ni datos personales o financieros. | Se depura automáticamente al actualizar versión del Service Worker. |
| **IndexedDB** | No utilizado. | Ninguno. | No aplica. |

---

## 11. Conservación y retención de datos

En la implementación actual de VARK AI ya existen plazos técnicos automáticos para datos efímeros:

- **Propuestas pendientes de VARK Confirm (`vark_ai_private.proposals`):** expiran a los **5 minutos** de su emisión.
- **Invitaciones a colaboradores (`public.business_invitations`):** expiran a los **7 días**.
- **Borradores en `sessionStorage`:** expiran a las **24 horas** o al cerrar sesión.
- **Tokens temporales de dictado Cartesia:** expiran a los **60 segundos**.
- **Códigos QR CoDi:** vigencia configurable entre **360 segundos (6 minutos)** y **3,600 segundos (1 hora)**; ventana de corroboración bancaria de respaldo de **24 horas**.

Para el resto de las categorías (cuentas activas, registros de adeudos y pagos conciliados, telemetría de voz y respaldos), los plazos definitivos de conservación y supresión constituyen una **propuesta técnica pendiente de aprobación por el responsable y validación fiscal/legal**, documentada en `docs/legal/MATRIZ_TRATAMIENTO_DATOS.md` y `docs/legal/PENDIENTES_LEGALES_VARK.md` (incluyendo la necesidad de definir el flujo de baja de cuentas creadoras de negocios, actualmente restringido por integridad referencial en `businesses.created_by`).

---

## 12. Derechos ARCO, revocación y limitación de uso o divulgación

Como titular de datos personales, tienes derecho a:

- **Acceso:** conocer qué datos personales tratamos sobre ti y las condiciones de su tratamiento.
- **Rectificación:** solicitar la corrección de datos inexactos o incompletos.
- **Cancelación:** pedir la eliminación de tus datos cuando consideres que no se requieren para las finalidades señaladas o haya concluido la relación jurídica, sujeto al periodo de bloqueo legal aplicable.
- **Oposición:** oponerte al tratamiento de tus datos por causa legítima o para fines específicos, incluido el derecho a oponerte a tratamientos únicamente automatizados que produzcan efectos jurídicos o te afecten significativamente.
- **Revocación del consentimiento y limitación de uso o divulgación:** revocar el consentimiento otorgado o solicitar limitar el uso de tus datos, tomando en cuenta que la revocación respecto de finalidades primarias puede impedir la continuación del servicio.

### 12.1 Procedimiento para ejercer tus derechos
Envía tu solicitud al correo electrónico **`[canal ARCO reservado para la versión validada]`** con el asunto sugerido **`Solicitud de derechos ARCO - VARK AI`**, indicando:

1. **Identificación del titular:** nombre completo y correo electrónico (o domicilio) para recibir notificaciones.
2. **Acreditación de identidad:** copia digital de identificación oficial vigente (INE, pasaporte o cédula profesional). Si actúas mediante representante legal, adjunta el instrumento que acredite la representación y la identificación de ambos.
3. **Derecho que ejerces:** especifica si solicitas **Acceso**, **Rectificación**, **Cancelación**, **Oposición** (incluida oposición a tratamientos automatizados), **Revocación del consentimiento** o **Limitación de uso o divulgación**.
4. **Descripción precisa:** detalle claro de los datos personales sobre los cuales solicitas el trámite. En caso de rectificación, indica las modificaciones exactas y adjunta la documentación de respaldo.
5. **Elementos de localización:** cualquier dato que facilite ubicar tu registro (por ejemplo, el correo electrónico registrado en VARK AI o el nombre del negocio).

**Trámite de la solicitud:**
1. Al recibir tu correo en `[canal ARCO reservado para la versión validada]`, revisaremos que la solicitud esté completa y te enviaremos acuse de recepción por el mismo medio.
2. Si falta información o documentación para acreditar tu identidad, podremos emitir un requerimiento de prevención por una sola vez dentro de los **5 días hábiles** siguientes; contarás con **10 días hábiles** para responder.
3. Evaluaremos la procedencia conforme a la LFPDPPP vigente y te notificaremos la resolución en un plazo máximo de **20 días hábiles**.
4. Si la solicitud procede, ejecutaremos el derecho solicitado dentro de los **15 días hábiles** siguientes a la notificación de respuesta.

**Importante sobre cancelación y registros financieros:** La cancelación de datos personales **no implica la eliminación inmediata de registros financieros, comprobantes de cobro CoDi, historial de pagos o bitácoras de conciliación** que deban conservarse para cumplir obligaciones legales, fiscales, mercantiles o de prevención de fraude y doble aplicación. En esos casos, los datos se someten primero a un **periodo de bloqueo** (donde ya no se tratan para operación cotidiana) y solo se suprimen definitivamente cuando concluye el plazo legal de conservación aplicable.

**Revocación del consentimiento y limitación de uso o divulgación:** Puedes revocar tu consentimiento o pedir la limitación del uso o divulgación de tus datos enviando un correo a `[canal ARCO reservado para la versión validada]` con el asunto `Solicitud de derechos ARCO - VARK AI`, indicando el alcance de tu petición. Considera que revocar el consentimiento respecto de finalidades primarias puede impedir la continuación del servicio en VARK AI.

### 12.2 Plazos de respuesta y ejecución (LFPDPPP vigente)
- **Prevención por información insuficiente:** dentro de los **5 días hábiles** siguientes a la recepción, podremos solicitarte información adicional por una sola vez, contando tú con 10 días hábiles para atenderla.
- **Resolución:** te comunicaremos la determinación adoptada en un plazo máximo de **20 días hábiles** contados desde la fecha en que se recibió la solicitud completa.
- **Ejecución:** si la solicitud resulta procedente, se hará efectiva dentro de los **15 días hábiles** siguientes a la fecha en que se comunique la respuesta.
- Los plazos anteriores podrán ampliarse una sola vez por un periodo igual cuando así lo justifiquen las circunstancias del caso.
- El ejercicio de derechos ARCO es gratuito; únicamente podrían cobrarse costos justificados de envío o reproducción si se solicita entrega física.
- En solicitudes de cancelación procedentes, los datos se someterán previamente a un **periodo de bloqueo** antes de su supresión definitiva cuando exista una obligación legal o plazo de prescripción aplicable.

### 12.3 Autoridad competente en México
Si consideras que tu derecho a la protección de datos personales ha sido lesionado o que existe alguna irregularidad en el tratamiento, puedes acudir ante la **Secretaría Anticorrupción y Buen Gobierno (SABG)**, autoridad federal competente en materia de protección de datos personales en posesión de los particulares conforme a la LFPDPPP publicada en el Diario Oficial de la Federación el 20 de marzo de 2025 (en sustitución del extinto INAI).

---

## 13. Medidas de seguridad y notificación de vulneraciones

VARK AI implementa medidas técnicas, administrativas y lógicas verificadas en el código fuente:

- **Aislamiento multiempresa en base de datos:** Políticas de Row Level Security (RLS) en PostgreSQL que impiden lecturas o escrituras cruzadas entre negocios y validan membresía y rol en el servidor.
- **Autenticación verificada en servidor:** Validación de sesión mediante `supabase.auth.getUser()` en rutas protegidas y manejo seguro de cookies HTTP.
- **Protección de secretos:** Las claves privadas de Supabase (`SUPABASE_SERVICE_ROLE_KEY`), Pey (`PEY_API_KEY`, `PEY_WEBHOOK_SECRET`), OpenRouter (`OPENROUTER_API_KEY`), Cartesia (`CARTESIA_API_KEY`) y ElevenLabs (`ELEVENLABS_API_KEY`) residen únicamente en el servidor y se excluyen de Git y del cliente.
- **Verificación criptográfica de pagos:** Los webhooks de Pey se validan mediante firma `standardwebhooks` con tolerancia temporal de ±300 segundos y corroboración autenticada por API (VARK Verify) antes de aplicar abonos o liquidar adeudos.
- **Autorización humana con huella criptográfica:** Las propuestas de escritura generadas por VARK Intelligence requieren confirmación explícita en VARK Confirm con `digest` SHA-256 vinculado a los parámetros exactos y expiración de 5 minutos.
- **Caché pública segregada:** El Service Worker excluye por diseño toda página privada, respuesta de API y dato personal o financiero.
- **Cifrado en tránsito:** Comunicación por HTTPS/WSS hacia los proveedores externos.

**Notificación de vulneraciones de seguridad:** En caso de ocurrir una vulneración de seguridad que afecte de forma significativa los derechos patrimoniales o morales de las personas titulares, **Roberto Adrian Espinal Leaños** la informará de manera inmediata una vez confirmada, para que puedan tomarse las medidas correspondientes. Adicionalmente, en cumplimiento de los Términos del API de Pey, el responsable notificará a Koshi dentro de las **24 horas** siguientes a que tenga conocimiento de cualquier incidente de seguridad que afecte o pueda afectar al servicio, las credenciales o Datos de Pagadores; recíprocamente, Koshi se obliga a notificar vulneraciones sobre Datos de Pagadores dentro de un plazo máximo de **72 horas**.

---

## 14. Cambios al aviso de privacidad

Este aviso de privacidad puede actualizarse para reflejar cambios normativos, mejoras en VARK AI o modificaciones en nuestros proveedores tecnológicos. Cualquier cambio sustancial se comunicará mediante publicación actualizada dentro de la aplicación (en la ruta de privacidad y en la sección de configuración) y, cuando proceda, mediante aviso al correo electrónico registrado. La fecha de última actualización aparecerá siempre en el encabezado.

---

## 15. Marco normativo y fuentes oficiales consultadas

| Fuente / Normativa | URL oficial | Fecha de consulta |
| --- | --- | --- |
| Ley Federal de Protección de Datos Personales en Posesión de los Particulares (DOF 20 de marzo de 2025) | `https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf` | 2026-12-04 |
| Reglas oficiales del Hackatón México 2026 | `https://hackatonmexico.com/reglas` | 2026-12-04 |
| Términos y Condiciones del API de Pey (Koshi, S.A. de C.V.) | `https://pey.mx/legal/terminos-api` | 2026-12-04 |
| Aviso de Privacidad de Pey (Koshi, S.A. de C.V.) | `https://pey.mx/legal/aviso-de-privacidad` | 2026-12-04 |
| Política de Privacidad y Trust Center de Supabase | `https://supabase.com/privacy` · `https://supabase.com/trust-center` | 2026-12-04 |
| Política de Privacidad y ZDR de OpenRouter | `https://openrouter.ai/privacy` | 2026-12-04 |
| Política de Privacidad de Fireworks AI | `https://fireworks.ai/privacy-policy` | 2026-12-04 |
| Política de Privacidad de Cartesia | `https://www.cartesia.ai/privacy` | 2026-12-04 |
| Política de Privacidad de ElevenLabs | `https://elevenlabs.io/privacy-policy` | 2026-12-04 |
