# Integración con Pey y CoDi

Al 29 de noviembre de 2026, el emisor real de QR CoDi está implementado y **apagado por defecto**. La primera operación bancaria sigue pendiente de una cuenta receptora validada y de autorización expresa. VARK Pay ofrece las tres modalidades con datos ficticios en Supabase Local. [VARK Pay](VARK_PAY.md)

> La IA interpreta. El servidor valida. Pey confirma. PostgreSQL registra.

## Contrato consultado

Fuentes: [documentación](https://docs.pey.mx/), [OpenAPI](https://docs.pey.mx/openapi.json), [Crear QR](https://docs.pey.mx/docs/api/create-qr/), [Consultar transacción](https://docs.pey.mx/docs/api/get-transaction/), [Webhook QR CoDi](https://docs.pey.mx/docs/webhooks/codi/qr/), [Webhooks](https://docs.pey.mx/docs/webhooks/introduction/), [Configurar webhooks](https://docs.pey.mx/docs/tutorials/getting-started/set-up-webhooks/).

| Tema | Lo documentado | Uso en VARK |
| --- | --- | --- |
| Entorno | Un solo servidor, `https://api.pey.mx`, descrito como producción. El tutorial de API key anuncia un entorno de pruebas futuro y recomienda importes pequeños mientras tanto. | Todo QR creado es un cobro real. El cliente rechaza cualquier otra URL base. |
| Autenticación | API key como Bearer en `Authorization`. Un error de credencial llega como `400 INVALID_REQUEST`. | `Authorization: Bearer <PEY_API_KEY>`, solo en el servidor. |
| `POST /codi/qr` | `amount` (número, MXN, `0` = importe libre), `concept` (≤ 40), `expiration` (segundos; `0` = sin vencimiento; mínimo 360), `numRef` (`^[0-9]{1,7}$`), `generateImage`, `bankAccountId` (ULID con `codiStatus: ACTIVE`), `metadata` (≤ 50 pares planos). `201` devuelve `id` (IDC de Banxico), `qrString` y `qrImage` (PNG base64 o `null`). Errores `400`, `429`, `500`, `503` con `error.type` y `requestId`. | Importe fijo > 0, concepto sin acentos, vigencia de 900 s, `numRef` de 7 dígitos único, imagen generada, cuenta explícita y `metadata.varkRequest`. |
| `GET /bank-account/{id}` | Devuelve `codiStatus` (`PENDING`, `PROCESSING`, `ACTIVE`, `ERROR`). `404 BANK_ACCOUNT_NOT_FOUND`. | Consulta de solo lectura antes de vincular. No se usa `POST /bank-account`. |
| `GET /transaction/{id}` y `GET /transaction/codi/qr/{id}` | Estado `PENDING` o `PAID`, importe, `currency`, `datePaid`. Solo transacciones de la propia API key. | Implementación de consulta pendiente; los casos dudosos van a revisión manual. |
| Webhook `codi.qr.payment_received` | `amount` (MXN), `apiKeyId`, `bankAccountId` (solo si se envió al crear), `codiQrId`, `concept`, `datePaid` (Unix s), `metadata`, `numRef`, `transactionId` (ULID), `type`. Un QR puede pagarse varias veces antes de vencer; cada pago trae su propio `transactionId`. | Se valida cada campo y se concilia contra la solicitud. La moneda MXN se deriva del contrato, porque el webhook no trae campo de moneda. |
| Celular CoDi | Pey documenta `POST /codi/pn` y `codi.pn.payment_received`. El webhook devuelve `numRef`, `apiKeyId`, `transactionId` y `bankAccountId` si se solicitó, sin el ID de la solicitud push. | Emisión simulada. La conciliación real requiere una correlación comprobada y separada del QR. [Creación](https://docs.pey.mx/docs/api/create-push-notification/) · [Webhook](https://docs.pey.mx/docs/webhooks/codi/pn/) |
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
| `PEY_API_KEY_ID` | ULID de la API key (`apiKeyId` en los webhooks). Debe coincidir con la vinculación en la base. |
| `PEY_WEBHOOK_SECRET` | Secreto `whsec_…` que muestra el portal al crear el webhook. |
| `PEY_BANK_ACCOUNT_ID` | ULID de la cuenta receptora propia ya registrada en Pey. |
| `PEY_PILOT_BUSINESS_ID` | UUID del único negocio autorizado para cobros reales. |
| `PEY_QR_EXPIRATION_SECONDS` | 360–3600. Por defecto 900. |
| `PEY_PILOT_MAX_AMOUNT` | Tope por cobro durante el piloto. Por defecto `50.00`. |
| `VARK_DEV_TUNNEL_HOST` | Dominio único de ngrok, sin esquema ni comodines. |

Los pagos reales se activan solo si se cumplen todas estas condiciones: `PAYMENT_PROVIDER=pey`, `PEY_LIVE_PAYMENTS_ENABLED=1`, `VARK_VERIFY_LOCAL` distinto de `1`, configuración completa y válida, el negocio activo es `PEY_PILOT_BUSINESS_ID` y la base tiene una vinculación `live_enabled` con `codiStatus ACTIVE` cuyo `api_key_id` y `bank_account_id` coinciden con el servidor. La simulación local exige lo contrario y además una petición desde loopback.

## Arquitectura

```mermaid
sequenceDiagram
    participant UI as Punto de cobro
    participant SA as Server Action
    participant PG as PostgreSQL
    participant P as Pey
    UI->>SA: Revisar y "Generar QR CoDi"
    SA->>PG: begin_pey_qr (cuenta autorizada, numRef, reserva única)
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

- `lib/integrations/pey/client.ts`: cliente HTTP sin dependencias de Next.js. Valida la entrada antes de enviar, usa `redirect: "error"`, `cache: "no-store"` y timeout, y clasifica el resultado.
- `lib/payments/pey-config.ts` y `pey-server.ts`: lectura de la configuración y compuerta del piloto.
- `lib/payments/pey-actions.ts`: Server Action `createPeyRequest`.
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

Respuestas del receptor: `200 {"status":"queued"|"duplicate"}` evidencia guardada; `204` tipo de evento ajeno a CoDi; `400` encabezados o payload inválidos; `401` firma inválida o fuera de ventana; `413` cuerpo mayor de 64 KiB; `503` secreto ausente o base de datos no disponible (Pey puede reintentar). El `proxy.ts` de Supabase excluye `/api/*`, así que la sesión no bloquea el webhook. Las peticiones del servidor de Pey no son navegadores, por lo que la página de aviso de ngrok gratuito no debería interceptarlas; confírmalo en «Webhook Logs» en la primera entrega.

## Procedimiento para la primera prueba bancaria

Requiere autorización expresa del propietario. Usa solo una cuenta propia y un importe mínimo.

1. **Migración local.** Con Supabase Local en marcha: `npx supabase migration up --local`. No uses `db reset` ni `db push`.
2. **Variables.** Completa en `.env.local` las variables de la tabla con `PAYMENT_PROVIDER=pey` y `PEY_LIVE_PAYMENTS_ENABLED=0`. Deja `VARK_VERIFY_LOCAL` sin definir o en `0`.
3. **Cuenta receptora (solo lectura).** `node --env-file=.env.local scripts/pey-check-account.mjs`. Debe responder `codiStatus: ACTIVE`. Si es `PENDING`, `PROCESSING` o `ERROR`, detente.
4. **Vincular la cuenta al negocio piloto.** `node --env-file=.env.local scripts/pey-authorize-local.mjs <negocio> <propietario>` y, tras revisar el resultado, repite con `--live`. Una cuenta no puede vincularse a dos negocios y solo un negocio puede tener cobros reales.
5. **Túnel.** `VARK_DEV_TUNNEL_HOST=<dominio>`, `npm run dev` y `ngrok http --url=https://<dominio> 3000` (`--domain` en versiones anteriores de ngrok). Solo el puerto 3000.
6. **Webhook.** Regístralo según la sección anterior.
7. **Activar.** `PEY_LIVE_PAYMENTS_ENABLED=1`, `PEY_PILOT_MAX_AMOUNT=1.00` y reinicia.
8. **Cobro.** En Cobros → Nuevo cobro → CoDi, captura un concepto de $1.00, revisa y pulsa «Generar QR CoDi». Paga **una sola vez** desde tu propia app bancaria.
9. **Verificar.** La pantalla debe pasar a «Pago verificado · CoDi» sin recargar. Compara `transactionId` en la evidencia y en «Webhook Logs», y el abono en tu cuenta.
10. **Apagar.** Vuelve a `PEY_LIVE_PAYMENTS_ENABLED=0` al terminar.

Si algo queda en revisión, no generes otro QR para la misma venta hasta revisar el portal de Pey.

## Limitaciones conocidas

- No hay pruebas contra la API real: no hay entorno de pruebas y no se autorizó crear cobros. Las pruebas usan mocks y fixtures.
- La consulta de transacciones (`GET /transaction/codi/qr/{id}`) para resolver casos ambiguos y el proceso periódico que marca como vencidas las solicitudes sin pago están pendientes.
- Si Pey no devuelve `qrImage`, la pantalla no puede dibujar el QR: el proyecto no tiene librería de QR y la instalación de paquetes no estaba disponible.
- Durante el piloto, cualquier miembro del negocio autorizado puede generar cobros, igual que en la simulación.
- Los webhooks push CoDi (`codi.pn.payment_received`) no traen identificador de QR y quedan en revisión.
