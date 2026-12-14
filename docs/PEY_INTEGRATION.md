# Integración con Pey y CoDi

El 2 de diciembre de 2026, Pey aceptó la API key de VARK en una consulta de solo lectura. El emisor real de QR CoDi está implementado y sigue apagado. La primera operación bancaria requiere una cuenta receptora validada y autorización expresa. [VARK Pay](VARK_PAY.md)

> La IA interpreta. El servidor valida. Pey confirma. PostgreSQL registra.

## Primera conexión de solo lectura

| Comprobación | Resultado |
| --- | --- |
| Autenticación | Confirmada con Bearer contra `https://api.pey.mx`. VARK validó que el cuerpo JSON de la respuesta contenía el arreglo `items`. |
| Primera solicitud | `GET /transaction/api-key`, HTTP `200`, 598 ms. El diagnóstico inicial no capturaba el encabezado del gateway. |
| Verificación del identificador | El mismo GET, HTTP `200`, 583 ms. El gateway devolvió `apigw-requestid: Hw-DlgV2IAMESwA=`. |
| Cuenta `pruebas` | El usuario reportó que figura como activa en el portal. La consulta de cuenta quedó pendiente porque falta `PEY_BANK_ACCOUNT_ID`. |
| Credencial local | Presente, distinta del ejemplo y con sintaxis Bearer válida. `.env.local` está excluido de Git. La clave no aparece en `HEAD` ni en los 133 archivos compilados para el navegador que se revisaron. |

Ejecuta `node --env-file=.env.local scripts/pey-check-account.mjs` en el servidor. La comprobación requiere solo `PEY_API_KEY`, consulta una página y descarta las transacciones y el cursor. Si `PEY_BANK_ACCOUNT_ID` contiene un ULID, el script agrega una consulta de cuenta y registra únicamente los metadatos HTTP y el estado CoDi. El código de salida `0` indica autenticación válida si no se configuró una cuenta, o autenticación válida y cuenta `ACTIVE` si se configuró. Consulta el campo `account` o `codiStatus` para distinguir los resultados.

El OpenAPI no publica una ruta de listado de cuentas. Para consultar una cuenta registrada por la API, usa el `id` que devolvió el registro original o `bankAccountId` de una entrega verificada ya disponible. Para `pruebas`, revisa los datos de la cuenta en Finanzas del portal y confirma con Pey si el ULID existente es consultable con esta clave cuando la cuenta se dio de alta desde el portal. Vincular una cuenta en Desarrollador no demuestra que la API key la haya registrado. [Consultar cuenta](https://docs.pey.mx/docs/api/get-bank-account/) · [Cuenta bancaria actualizada](https://docs.pey.mx/docs/webhooks/bank-account/updated/) · [Configurar la API key](https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/)

## Validación de la cuenta y estado del piloto

El 2 de diciembre de 2026, el Prompt 024 confirmó que `PEY_API_KEY` sigue presente en `.env.local` y cumple la sintaxis Bearer. La aceptación de la clave se comprobó en el Prompt 023. En esta fase quedaron sin definir `PEY_API_KEY_ID`, `PEY_BANK_ACCOUNT_ID`, `PEY_PILOT_BUSINESS_ID`, `PEY_WEBHOOK_SECRET`, `PAYMENT_PROVIDER` y `PEY_LIVE_PAYMENTS_ENABLED`. La emisión permanece desactivada por defecto.

La configuración y los registros anteriores del proyecto no aportaron un ULID de `pruebas`. Supabase Local tenía cero vinculaciones y cero intentos QR. Los 22 eventos históricos con una cuenta receptora tenían identificadores de entrega de la suite ficticia. Por falta de ULID, quedó pendiente `GET /bank-account/{id}`. No se obtuvo código HTTP, estado CoDi, identificador de solicitud ni tiempo de respuesta. La indicación de cuenta activa procede del portal, según lo reportado.

Solicita a Pey el **ULID exacto de la cuenta CoDi «pruebas»** y la confirmación de que la API key vinculada puede consultar ese ULID mediante `GET /bank-account/{id}`. Para el piloto, confirma también el identificador público de la misma API key. Puedes usar un registro de alta existente o una entrega verificada que documente el vínculo. Pey puede devolver `404` si la cuenta pertenece a otra clave. [Consulta de cuenta](https://docs.pey.mx/docs/api/get-bank-account/) · [Evento de actualización bancaria](https://docs.pey.mx/docs/webhooks/bank-account/updated/)

La migración `20261129190000` está aplicada en Supabase Local. Los catálogos confirmaron RLS en ambas tablas, acceso a intentos por membresía del negocio y acceso restringido a cuentas receptoras. Las RPC de vinculación, reserva, cierre e ingestión son ejecutables por `service_role` y están bloqueadas para `anon` y `authenticated`. Las restricciones hacen únicos el intento por solicitud, el `numRef`, el IDC, la cuenta por proveedor y el único piloto habilitado.

## Contrato consultado

El 2 de diciembre de 2026 se consultó la especificación OpenAPI 3.1.1, versión de API `2026-10-20`. Todas las operaciones de consulta descritas usan Bearer. La especificación no declara scopes separados y limita el acceso a los recursos propios de la API key. Los errores documentados contienen `error.type`, `error.message` y `error.requestId`. El diagnóstico muestra el tipo y el identificador cuando están disponibles. [Documentación](https://docs.pey.mx/) · [OpenAPI](https://docs.pey.mx/openapi.json)

| Tema | Lo documentado | Uso en VARK |
| --- | --- | --- |
| Entorno | Un solo servidor, `https://api.pey.mx`, descrito como producción. El tutorial de API key anuncia un entorno de pruebas futuro y recomienda importes pequeños mientras tanto. | Todo QR creado es un cobro real. El cliente rechaza cualquier otra URL base. |
| Autenticación | API key como Bearer en `Authorization`. El OpenAPI incluye el error de autenticación `400 INVALID_REQUEST`. | `Authorization: Bearer <PEY_API_KEY>`, solo en el servidor. |
| `GET /transaction/api-key` | `200` con `items` y `nextToken`. Primera página de hasta 80 transacciones de la propia clave. Errores `400`, `429` y `500`. | Comprobación de autenticación sin `PEY_API_KEY_ID`, `PEY_BANK_ACCOUNT_ID` ni parámetros. |
| `POST /codi/qr` | `amount` (número, MXN, `0` = importe libre), `concept` (≤ 40), `expiration` en segundos (mínimo 360, con `0` para vigencia indefinida), `numRef` (`^[0-9]{1,7}$`), `generateImage`, `bankAccountId` opcional (ULID con `codiStatus: ACTIVE` cuando se envía) y `metadata` (≤ 50 pares planos). `201` devuelve `id` (IDC de Banxico), `qrString` y `qrImage` (PNG base64 o `null`). Errores `400`, `429`, `500`, `503` con `error.type` y `requestId`. | Importe fijo > 0, concepto sin acentos, vigencia de 360 s para el piloto, `numRef` de 7 dígitos único, imagen generada y `metadata.varkRequest`. VARK envía el ULID solo en modo explícito. |
| `GET /bank-account/{id}` | `200` con datos de la cuenta y `codiStatus` (`PENDING`, `PROCESSING`, `ACTIVE`, `ERROR`). Requiere ULID de una cuenta registrada con la misma API key. Errores `400`, `404 BANK_ACCOUNT_NOT_FOUND`, `429`, `500` y `503`. | Consulta de estado antes de vincular. El diagnóstico omite CLABE, titular, RFC y mensajes del proveedor. |
| `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}` | `200` con una transacción por ULID o con `items` y `nextToken` por IDC de QR. Cada transacción trae estado `PENDING` o `PAID`, importe, moneda y fecha cuando se pagó. Errores `400`, `404`, `429` y `500`. | Consulta de transacciones individuales o de QR aún pendiente. Los casos dudosos van a revisión manual. |
| Webhook `codi.qr.payment_received` | `amount` (MXN), `apiKeyId`, `bankAccountId` (solo si se envió al crear), `codiQrId`, `concept`, `datePaid` (Unix s), `metadata`, `numRef`, `transactionId` (ULID), `type`. Un QR puede pagarse varias veces antes de vencer; cada pago trae su propio `transactionId`. | Se valida cada campo y se concilia contra la solicitud. La moneda MXN se deriva del contrato, porque el webhook no trae campo de moneda. |
| Celular CoDi | Pey documenta `POST /codi/pn` y `codi.pn.payment_received`. El webhook devuelve `numRef`, `apiKeyId`, `transactionId` y `bankAccountId` si se solicitó, sin el ID de la solicitud push. | Emisión simulada. La conciliación real requiere una correlación comprobada y separada del QR. [Creación](https://docs.pey.mx/docs/api/create-push-notification/) · [Webhook](https://docs.pey.mx/docs/webhooks/codi/pn/) |
| Webhook `bank.account.updated` | Se emite cuando una cuenta registrada por API pasa a `ACTIVE`. Puede incluir CLABE y datos del titular. | El receptor verifica la firma, responde `204` y descarta el evento sin persistir datos ni modificar la cuenta. |
| Enlace de pago | El checkout alojado puede admitir CoDi, tarjetas, Apple Pay y Google Pay. Pey documenta la integración Stripe para los tres últimos y un webhook con transacciones, desglose y posibles comisiones. | Emisión simulada. Antes de activar, verificar métodos, condiciones de liquidación y comisiones de la cuenta. Conciliar cada transacción con su método, moneda, importe base y evidencia firmada. [Cuenta y API key](https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/) · [Creación](https://docs.pey.mx/docs/api/create-payment-link/) · [Webhook](https://docs.pey.mx/docs/webhooks/payment-link/status-update/) |
| Firma | Standard Webhooks. `webhook-id` es la clave de idempotencia. Verificar sobre el cuerpo original. | `standardwebhooks` 1.3.0: firma, timestamp (ventana de 5 min de la librería) y cuerpo crudo de máximo 64 KiB. |
| Registro del webhook | Portal → Desarrollador → engrane de la API key → URL → «Crear Webhook». **Una API key solo admite un webhook.** El secreto aparece al crearlo y puede rotarse. | Registro manual. VARK nunca crea ni sustituye webhooks. |

La documentación no especifica la política de reintentos de entregas, los códigos que Pey espera del receptor ni los límites de llamadas. Tampoco aclara si `numRef` enviado al crear se conserva en el webhook (el webhook lo describe como «asignado por Banxico»). Si cambiara, el evento queda en revisión con motivo «Referencia sin solicitud», sin aplicarse.

## Configuración

Variables solo de servidor, en `.env.local` (excluido de Git) o en el entorno del proceso. Ninguna lleva `NEXT_PUBLIC_`. [.env.example](../.env.example) contiene valores ficticios inválidos a propósito.

| Variable | Valor |
| --- | --- |
| `PAYMENT_PROVIDER` | `pey` para habilitar el emisor. Cualquier otro valor lo apaga. |
| `PEY_LIVE_PAYMENTS_ENABLED` | `1` para permitir cobros reales. Por defecto `0`. |
| `PEY_API_BASE_URL` | `https://api.pey.mx`. Otro valor apaga el emisor. |
| `PEY_API_KEY` | API key del portal. Nunca se imprime. |
| `PEY_WEBHOOK_SECRET` | Secreto `whsec_…` que muestra el portal al crear el webhook. |
| `PEY_RECEIVING_ACCOUNT_MODE` | `explicit` por defecto. Usa `api_key_default` para la cuenta CoDi vinculada en el portal. |
| `PEY_BANK_ACCOUNT_ID` | ULID de la cuenta receptora registrada en Pey para `explicit`. En `api_key_default`, deja la variable sin definir o vacía. |
| `PEY_PILOT_BUSINESS_ID` | UUID del único negocio autorizado para cobros reales. |
| `PEY_QR_EXPIRATION_SECONDS` | 360 segundos para el piloto. |
| `PEY_PILOT_MAX_AMOUNT` | Tope por cobro del negocio piloto. Predeterminado $0.01 MXN. Máximo interno $1,000.00 MXN, sujeto a los límites de la cuenta y el banco. |
| `VARK_DEV_TUNNEL_HOST` | Dominio único de ngrok, sin esquema ni comodines. |

El servidor exige `PAYMENT_PROVIDER=pey`, `PEY_LIVE_PAYMENTS_ENABLED=1`, simulación desactivada, configuración válida y negocio activo igual a `PEY_PILOT_BUSINESS_ID`. PostgreSQL coteja la huella privada del Bearer y el secreto del webhook con la vinculación habilitada del negocio. La modalidad explícita también exige el ULID bancario de una cuenta CoDi activa. La simulación local conserva su comprobación de loopback.

## Arquitectura

```mermaid
sequenceDiagram
    participant UI as Punto de cobro
    participant SA as Server Action
    participant PG as PostgreSQL
    participant P as Pey
    UI->>SA: Revisar y "Generar QR CoDi"
    SA->>PG: begin_pey_qr_with_credentials (cuenta autorizada, numRef, reserva única)
    alt reserva nueva
        SA->>P: POST /codi/qr (timeout 10 s, sin reintento)
        P-->>SA: 201 id + qrString + qrImage / error / sin respuesta
        SA->>PG: finish_pey_qr (created | failed | ambiguous)
    else reintento del mismo formulario
        PG-->>SA: estado guardado, sin llamar a Pey
    end
    UI->>UI: QR, importe, concepto, tiempo restante
    P->>SA: Webhook firmado codi.qr.payment_received
    SA->>PG: ingest_verify_pey → match_event
    UI->>PG: router.refresh() cada 4 s (RLS)
```

- `lib/integrations/pey/client.ts`: cliente HTTP sin dependencias de Next.js. Valida la entrada antes de enviar, usa `redirect: "error"`, `cache: "no-store"` y un timeout de 10 s en el diagnóstico y en el emisor. Cada llamada al proveedor se hace una sola vez.
- `scripts/pey-check-account.mjs`: diagnóstico de solo lectura que usa el cliente compartido.
- `lib/payments/pey-config.ts` y `pey-server.ts`: lectura de la configuración y compuerta del piloto.
- `lib/payments/pey-actions.ts`: Server Action `createPeyRequest`.
- `supabase/migrations/20261202203000_pey_credential_binding.sql` registra la autorización, reserva y conciliación por credenciales.
- `supabase/migrations/20261129190000_pey_codi_qr.sql`: `payment_receiving_accounts`, `pey_qr_attempts`, secuencia de `numRef`, `authorize_pey_account`, `begin_pey_qr` y `finish_pey_qr`.
- `components/checkout/codi-qr-panel.tsx` y `payment-auto-refresh.tsx`: pantalla de cobro y actualización automática.

### Clasificación de la respuesta de creación

| Respuesta | Resultado | Estado de la solicitud |
| --- | --- | --- |
| `201` con `id` y `qrString` válidos | `created` | Pendiente, con el IDC guardado como `external_request` |
| `201` incompleto o inválido, `500`, `502`, `504`, `503` sin error documentado, timeout o corte tras el envío | `ambiguous` | Revisión. No se reintenta. |
| `400` (incluye API key o cuenta no habilitada), `401`–`404`, `429`, `503 SERVICE_UNAVAILABLE`/`FLAGS_UNAVAILABLE`, error de red previo al envío o validación local | `failed` | Fallida. Se puede crear otra solicitud. |

Si el resultado no pudo guardarse, el intento queda en `started` y la pantalla lo presenta como revisión después de 60 s.

### Pagos duplicados

| Caso | Tratamiento |
| --- | --- |
| Reentrega del mismo webhook (`webhook-id` repetido) | `duplicate`, sin efectos |
| Mismo `transactionId` con otro `webhook-id` | `duplicate`, sin efectos |
| Segundo pago real al mismo QR (otro `transactionId`) | Evidencia independiente con motivo `already_confirmed`. La solicitud sigue confirmada, el ingreso y el abono no se duplican y la pantalla muestra una alerta. Sin devoluciones automáticas. |
| Webhook antes de guardar el QR | Revisión por identificador de QR discrepante |

Las claves únicas de `pey_webhook_events` y `payment_events`, el bloqueo `FOR UPDATE` de la solicitud y el índice de un solo evento aplicado por solicitud mantienen la atomicidad bajo concurrencia.

## Registro manual del webhook en Pey

1. Comprueba primero si la API key ya tiene un webhook: Desarrollador → engrane de la API key. Si existe uno, **no lo sustituyas** sin autorización del propietario. Una API key solo admite un webhook.
2. URL: `https://<VARK_DEV_TUNNEL_HOST>/api/webhooks/pey`.
3. Pulsa «Crear Webhook», copia el secreto a `PEY_WEBHOOK_SECRET` en `.env.local` y reinicia Next.js.
4. Revisa los intentos de entrega en «Webhook Logs». Allí Pey conserva el payload y la respuesta del endpoint.

El receptor devuelve `200` con `queued` o `duplicate` para evidencia de pago QR o push. Devuelve `204` para tipos firmados fuera de ese conjunto, incluido `bank.account.updated`. Devuelve `400` por encabezados o payload inválidos, `401` por firma inválida o fuera de la ventana de cinco minutos, `413` si el cuerpo supera 64 KiB y `503` si faltan el secreto o la persistencia. El `proxy.ts` de Supabase excluye `/api/*`. La validación usa los bytes originales y los encabezados `webhook-id`, `webhook-timestamp` y `webhook-signature`. La suite local usó firmas de prueba. Queda pendiente verificar una entrega real en «Webhook Logs». [Standard Webhooks en Pey](https://docs.pey.mx/docs/webhooks/introduction/)

### Estado del receptor tras el registro

El 2 de diciembre de 2026, el usuario informó que el webhook ya estaba registrado en Pey. Se confirmó que `PEY_WEBHOOK_SECRET` está presente en `.env.local` y que el SDK acepta su formato. El túnel activo había cambiado respecto del Prompt 025 y su API local confirmó `inspect: false`. Un `POST` público a `/api/webhooks/pey` con firma deliberadamente inválida devolvió `401 invalid_signature` en 576 ms. Esa respuesta confirma que el proceso de Next.js tiene un secreto cargado y que llegó a verificar la firma. La coincidencia del valor cargado con el secreto del portal sigue pendiente.

Pasaron las 14 pruebas de `tests/webhooks/pey-local.mjs`, TypeScript y ESLint. Las pruebas con firmas ficticias comprobaron los tres encabezados, el cuerpo original, la ausencia de persistencia ante una firma inválida, QR y push, deduplicación por entrega y transacción, descarte con `204` y fallo de persistencia con `503`. Una prueba aislada del SDK aceptó diferencias de tiempo de ±300 s y rechazó ±301 s.

Para cerrar la verificación, compara la URL registrada en Pey con el dominio vigente del túnel y revisa en «Webhook Logs» el acuse de una entrega auténtica en `/api/webhooks/pey`. Un evento de pago admitido devuelve `200` y un evento firmado que el receptor descarta devuelve `204`. Usa firmas ficticias únicamente sobre una instancia de prueba con su propio secreto. [Configurar webhooks](https://docs.pey.mx/docs/tutorials/getting-started/set-up-webhooks/) · [Historial de entregas](https://docs.pey.mx/docs/webhooks/introduction/#historial-de-entregas-de-webhooks)

## Preparación del piloto con una cuenta predeterminada

Pey usa la cuenta CoDi vinculada cuando se omite `bankAccountId`, como en el Prompt 031. El propietario coteja esa cuenta y el webhook de la misma clave. El script valida el Bearer con una lectura y PostgreSQL guarda una versión de la autorización y una huella privada del par de credenciales. El UUID de la vinculación se queda en VARK. [Crear QR CoDi](https://docs.pey.mx/docs/api/create-qr/)

Cada QR nuevo requiere un webhook firmado con el `apiKeyId` real y la confirmación del mismo `transactionId` como `PAID` en `GET /transaction/codi/qr/{id}`. Pey restringe la consulta a los QR de la clave que autentica el GET. Verify coteja importe, moneda, fecha, concepto, referencia, vigencia, IDC y destino. Si Pey aún no corrobora el pago, el receptor devuelve `503` y admite el reintento. El `201` conserva la solicitud pendiente. [Consulta por IDC](https://docs.pey.mx/docs/api/get-co-di-qr-transactions/) · [Webhook QR CoDi](https://docs.pey.mx/docs/webhooks/codi/qr/)

La evidencia histórica conserva su ID de clave y su conciliación original. Una nueva autorización cambia la versión, incluso si el destino en el portal cambió con las mismas credenciales. Revisa los QR abiertos antes de volver a autorizar. Para pausar solo la emisión, usa el interruptor global.

## Procedimiento para la primera prueba bancaria

1. Coteja en el portal la cuenta CoDi activa y el webhook de **la misma API key**, con el secreto correspondiente. Para el piloto predeterminado usa `PEY_RECEIVING_ACCOUNT_MODE=api_key_default` y deja `PEY_BANK_ACCOUNT_ID` vacío. En modo explícito usa el ULID de la cuenta activa.
2. Confirma el UUID del piloto y de su propietario. Conserva `PEY_PILOT_MAX_AMOUNT=0.01` y `PEY_QR_EXPIRATION_SECONDS=360`. Aplica `20261202203000_pey_credential_binding.sql` en Supabase Local después de las migraciones anteriores de Pey.
3. Coteja el endpoint HTTPS del webhook y desactiva la inspección del túnel. Comprueba el acuse si ya existe una entrega auténtica en «Webhook Logs».
4. Con autorización del propietario, ejecuta `node --env-file=.env.local scripts/pey-authorize-local.mjs <negocio-uuid> <propietario-uuid> --confirm-portal-binding --live`. El script valida el acceso a Pey por lectura y habilita la vinculación local.
5. Define `PEY_LIVE_PAYMENTS_ENABLED=1` y reinicia Next.js. En **Cobros → Nuevo cobro → CoDi**, captura $0.01 MXN, revisa la solicitud y pulsa **Generar QR CoDi**. Si la emisión queda en revisión, conserva el folio antes de intentar otro cobro.
6. Si se autoriza el pago, comprueba el acuse, el estado **Pago verificado · CoDi** y una sola aplicación al saldo. Con autorización continua, el botón permite emisiones manuales del piloto hasta que se cambie la vinculación o se apague el interruptor.

## Limitaciones conocidas

- La autenticación y un QR aislado sin ULID se verificaron en producción en etapas anteriores. Quedan pendientes la autorización del destinatario en VARK, la emisión desde VARK Pay y una entrega auténtica de Pey.
- La resolución de respuestas de creación ambiguas y el cierre periódico de solicitudes vencidas siguen pendientes.
- Si Pey no devuelve `qrImage`, VARK usa `qrString` para renderizar la imagen en el servidor. La comprobación de este respaldo con una respuesta real de creación sigue pendiente.
- Durante el piloto, cualquier miembro del negocio autorizado puede generar cobros, igual que en la simulación.
- Los webhooks push CoDi (`codi.pn.payment_received`) no traen identificador de QR y quedan en revisión.
