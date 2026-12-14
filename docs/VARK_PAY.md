# VARK Pay

VARK Pay es la experiencia de cobro digital del negocio en **Cobros → CoDi**. VARK Verify registra la solicitud, protege sus importes y concilia la evidencia. Las tres modalidades de demostración usan Supabase Local y se identifican como simulaciones hasta en el comprobante.

| Modalidad | Experiencia en Supabase Local |
| --- | --- |
| QR CoDi | Importe fijo, concepto público, referencia y cuenta regresiva. El mostrador ocupa toda la pantalla y se cierra con el botón de salida o Escape. Compartir abre el selector nativo cuando admite archivos. También se puede descargar el PNG, que lleva la leyenda de simulación. |
| Celular CoDi | Teléfono mexicano de diez dígitos, con selección opcional de un cliente. La revisión previa muestra el destinatario y el importe. El seguimiento muestra la terminación del número. |
| Enlace de pago | Enlace ficticio en el dominio reservado `.invalid`. Se puede copiar o abrir el mensaje de WhatsApp prellenado con el aviso de simulación. El estado se sigue desde el detalle de la solicitud. |

## Recorrido local

Desde el proyecto, obtén la configuración del stack en el proceso. Mantén el servidor en loopback y deja vacío `VARK_DEV_TUNNEL_HOST`. El guard de VARK Pay se cierra por completo si se configura un túnel.

```powershell
$payLocal = ((npx.cmd --no-install supabase status -o json) -join "`n") | ConvertFrom-Json
if ($payLocal.API_URL -ne 'http://127.0.0.1:54321') { throw 'Se requiere Supabase Local' }
$env:NEXT_PUBLIC_SUPABASE_URL = $payLocal.API_URL
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = $payLocal.PUBLISHABLE_KEY
$env:SUPABASE_SERVICE_ROLE_KEY = $payLocal.SERVICE_ROLE_KEY
$env:VARK_VERIFY_LOCAL = '1'
$env:PAYMENT_PROVIDER = 'local'
$env:PEY_LIVE_PAYMENTS_ENABLED = '0'
$env:VARK_DEV_TUNNEL_HOST = ''
npm.cmd run dev -- --hostname 127.0.0.1 --port 3100
```

1. Inicia sesión en el negocio de prueba. En **Nuevo cobro**, captura los conceptos, un adeudo pendiente o ambos. Selecciona **CoDi**.
2. Elige la modalidad. Escribe un concepto que pueda leer el cliente y usa **Notas** para la información interna. Revisa el total antes de crear la solicitud.
3. Consulta el detalle. Para simular evidencia, en otra consola con la misma configuración local y `NODE_ENV=development`, ejecuta `node scripts/verify-local.mjs <folio>`. El folio es el UUID del parámetro `pago`. Repite con el mismo UUID de transacción como segundo argumento para probar una entrega duplicada.
4. El comprobante muestra el importe confirmado, la hora, la referencia, el desglose y la evidencia. El check respeta la preferencia de movimiento reducido. Se mantuvo sin sonido para el uso en mostrador.

La cuenta regresiva indica el fin de la ventana de uso y retira los controles de distribución. La etiqueta definitiva y el destino de un pago tardío dependen del estado y la evidencia que guarda Verify. Al perder la conexión, se conserva el último estado conocido. El detalle reintenta al recuperar la conexión y ofrece **Actualizar estado**. Los estados ambiguos dirigen a revisión antes de generar otra solicitud.

## Implementación

- `lib/payments/presentation.ts` concentra la validación del concepto, el teléfono y el origen local. Las acciones de pago reutilizan `parseVerifyForm` y las RPC de Verify. Estas son las entradas para un futuro asistente que prepare una captura y solicite confirmación al operador.
- `20261129191700_vark_pay_presentations.sql` guarda modalidad y concepto con FK compuesta y RLS por negocio. La RPC `create_local_pay_request` delega a Verify y guarda ambos registros en la misma transacción. Un reintento con la misma clave recupera el folio original si coinciden los datos. Cambiar el contenido con la misma clave genera un conflicto.
- El servidor procesa el número completo. En la nueva tabla quedan la terminación y una huella HMAC diferente por solicitud. Los clientes autenticados solo pueden leer la terminación del número de solicitudes de su negocio.
- `GET /api/pay/status` verifica la sesión y consulta con RLS. Devuelve únicamente los estados y el conteo de evidencia. El modo mostrador presenta exclusivamente el importe, el concepto público, el QR y las instrucciones.

## Activación bancaria

El 2 de diciembre de 2026 Pey aceptó la API key de VARK con `HTTP 200` en `GET /transaction/api-key`. El diagnóstico comprueba que el servidor puede leer con esa credencial. La cuenta `pruebas` figura activa según el usuario y su estado por API queda pendiente del ULID y del acceso a esa cuenta. El emisor real sigue apagado. [Resultado de la conexión](PEY_INTEGRATION.md#primera-conexión-de-solo-lectura)

El piloto admite $0.01 MXN y emite con vigencia de 360 segundos. PostgreSQL reserva un único intento para la vinculación verificada y conserva el IDC al guardar un `201` válido. En la cuenta predeterminada el adaptador omite el ULID bancario. La solicitud queda pendiente hasta que Verify corrobora el pago. Ante un resultado ambiguo, VARK conserva el folio para revisión y evita repetir el POST. [Requisitos del primer QR](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

Pey documenta un servidor de producción y señala que el entorno dedicado de pruebas está pendiente. La primera operación real exige una cuenta CoDi activa vinculada al negocio piloto, credenciales de servidor, webhook registrado, tope y autorización expresa. [Documentación de Pey](https://docs.pey.mx/) · [Procedimiento de activación](PEY_INTEGRATION.md)

- **QR** usa el adaptador que reserva una sola llamada a Pey por solicitud. Un segundo pago recibido en el mismo QR va a revisión sin repetir la aplicación al saldo. [Crear QR](https://docs.pey.mx/docs/api/create-qr/) · [Evento de pago QR](https://docs.pey.mx/docs/webhooks/codi/qr/)
- **Celular** requiere correlación verificable del aviso con la solicitud antes de habilitar la emisión. El webhook documenta la referencia, la API key y la transacción, y admite la cuenta receptora cuando se solicitó. [Crear notificación](https://docs.pey.mx/docs/api/create-push-notification/) · [Evento de pago push](https://docs.pey.mx/docs/webhooks/codi/pn/)
- **Enlace** requiere comprobar los métodos habilitados y las comisiones y liquidación de la cuenta. Pey documenta CoDi, tarjetas, Apple Pay y Google Pay en su checkout, con Stripe para los tres últimos. La redirección del cliente solo sirve para navegación. La conciliación requiere el evento firmado, la identidad del enlace y la transacción con su método, moneda, desglose y estado. [Crear enlace](https://docs.pey.mx/docs/api/create-payment-link/) · [Configurar cuenta y API key](https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/) · [Evento del enlace](https://docs.pey.mx/docs/webhooks/payment-link/status-update/) · [Consultar transacción](https://docs.pey.mx/docs/api/get-transaction/)

## Validación

El 29 de noviembre de 2026 se aplicaron en Supabase Local la migración de presentaciones y la migración de QR pendiente. Pasaron lint, build, TypeScript, seis suites SQL sobre PostgreSQL local, verificación de foco y contraste, Auth con JWT reales, 11 pruebas del adaptador Pey, 13 del receptor y 4 de VARK Pay. La última prueba de VARK Pay requiere las variables locales `VARK_TEST_SUPABASE_PUBLISHABLE_KEY` y `VARK_TEST_SUPABASE_SERVICE_ROLE_KEY`. Sin ellas `npm run test:pay` ejecuta las pruebas puras y reporta omitida la de integración.

Chrome recorrió VARK Pay en Turbopack a 1365 y 390 px con datos ficticios. Se comprobó la descarga PNG directa, la salida de mostrador por teclado, la recuperación de conexión, la confirmación de las tres modalidades, el vencimiento y la evidencia tardía en revisión. El check apareció tras conciliar y respetó movimiento reducido. El build ejecutado localmente en modo producción ocultó las opciones y devolvió HTTP 404 en la consulta simulada, con el flag de simulación activo en el proceso. Las pruebas de origen usaron cabeceras de túnel y peticiones reenviadas.

Chrome comprobó el mensaje prellenado de WhatsApp. El selector nativo para compartir archivos en un teléfono físico queda pendiente de revisión.

[QR en escritorio](capturas/vark-pay/qr-escritorio.png) · [Mostrador móvil](capturas/vark-pay/mostrador-movil.png) · [Celular móvil](capturas/vark-pay/celular-movil.png) · [Enlace móvil](capturas/vark-pay/enlace-movil.png) · [Comprobante móvil](capturas/vark-pay/comprobante-movil.png)

## Archivos del hito

- Nuevos en código y pruebas. `app/api/pay/status/route.ts`, `lib/payments/presentation.ts`, `lib/payments/qr-image.ts`, `supabase/migrations/20261129191700_vark_pay_presentations.sql`, `tests/payments/vark-pay.test.mjs`.
- Actualizados en la interfaz. `app/app/cobros/page.tsx`, `components/checkout/checkout-form.tsx`, `components/checkout/verify-draft.tsx`, `components/checkout/codi-qr-panel.tsx`, `components/checkout/payment-auto-refresh.tsx`, `components/checkout/verify-records.tsx`.
- Actualizados en servidor y herramientas. `lib/domain/debts/store.ts`, `lib/payments/actions.ts`, `lib/payments/pey-actions.ts`, `lib/payments/providers.ts`, `lib/payments/requests.ts`, `scripts/verify-local.mjs`, `package.json`, `package-lock.json`.
- Nuevo manual y capturas. `docs/VARK_PAY.md` y `docs/capturas/vark-pay/`. Documentación actualizada en `docs/CONTEXTO_Y_CONTINUIDAD.md`, `docs/CHANGELOG.md`, `docs/PEY_INTEGRATION.md`, `docs/VARK_VERIFY.md`, `docs/PAYMENT_ARCHITECTURE.md` y `docs/PAYMENT_SECURITY.md`.
