# VARK Verify

VARK Verify concilia los pagos digitales que se solicitan desde [VARK Pay](VARK_PAY.md) en **Cobros**. El historial de operaciones conserva el efectivo y el fiado. La pestaña **Pagos** muestra las solicitudes digitales, sus estados y el comprobante de una conciliación. El comprobante de simulación se identifica como local y carece de validez fiscal.

## Recorrido local

Prepara el proceso de desarrollo desde la raíz del proyecto. La CLI obtiene las credenciales del stack local y las conserva en el entorno del proceso.

```powershell
$verifyLocal = ((npm.cmd exec --offline --yes --package=supabase@3.4.0 -- supabase status -o json) -join "`n") | ConvertFrom-Json
if ($verifyLocal.API_URL -ne 'http://127.0.0.1:54321') { throw 'Se requiere Supabase Local' }
$env:NEXT_PUBLIC_SUPABASE_URL = $verifyLocal.API_URL
$env:SUPABASE_SERVICE_ROLE_KEY = $verifyLocal.SERVICE_ROLE_KEY
$env:VARK_VERIFY_LOCAL = '1'
$env:NODE_ENV = 'development'
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

En **Nuevo cobro**, puedes capturar conceptos de una venta o servicio, seleccionar un adeudo pendiente o combinar los dos. El adeudo determina al cliente en cobros parciales y compuestos. Revisa la distribución y crea la solicitud. La confirmación de esa pantalla solo guarda una solicitud pendiente.

En otra consola, carga las mismas variables locales sin imprimir las claves y usa `node scripts/verify-local.mjs <folio>`. Repite la llamada con `node scripts/verify-local.mjs <folio> <uuid-transacción>` para reenviar una transacción concreta. La herramienta acepta solo desarrollo con activación explícita y loopback. El historial muestra el estado y la evidencia tras recargar.

El saldo de una solicitud pendiente permanece intacto. Un cobro compuesto de $350 MXN de venta y $200 MXN de adeudo crea una recepción de $350 MXN y un abono de $200 MXN una vez conciliados los $550 MXN. La aplicación conserva la identificación de efectivo manual que ya existía.

## Integración real con Pey

Desde el Prompt 019, la pestaña **CoDi** de **Nuevo cobro** genera QR reales de Pey cuando el servidor tiene los pagos reales activados y el negocio es el piloto autorizado. La simulación y el cobro real nunca aparecen juntos: la simulación exige `VARK_VERIFY_LOCAL=1`, Supabase Local y una petición desde `localhost`; el cobro real exige `PAYMENT_PROVIDER=pey`, `PEY_LIVE_PAYMENTS_ENABLED=1` y simulación apagada.

El detalle de Cobros muestra **Esperando pago**, **Pago recibido**, **Pago verificado**, **Pago vencido** o **Error de conciliación**, según la evidencia y la vigencia. Al recibir una notificación firmada y consistente, marca **Pago recibido** y oculta el QR mientras verifica. El historial y el comprobante conservan la evidencia. La pantalla consulta `GET /api/pay/status` cada 4 s en primer plano durante la ventana del QR y los cinco minutos siguientes. Para CoDi continúa cada 30 s hasta 24 horas después del vencimiento mientras la solicitud siga abierta. El endpoint verifica la identidad y aplica RLS. Al perder la conexión se conserva el último estado conocido.

Verify cruza el IDC y la referencia con la solicitud reservada. Si el evento incluye `metadata.externalMetadata.varkRequest`, ese UUID debe coincidir con la misma solicitud. Conserva el ID de clave que Pey declara en el evento y exige localizar el `transactionId` como `PAID` por Bearer. Contrasta moneda, importe, fecha, concepto y destino. PostgreSQL cambia el estado a confirmado, aplica el pago y registra su evidencia en la misma transacción. Las restricciones de entrega y transacción conservan un solo pago incluso si llega primero el respaldo. [Integración con Pey](PEY_INTEGRATION.md#preparación-del-piloto-con-una-cuenta-predeterminada)

Cada QR se concilia a lo sumo una vez. Un segundo pago real al mismo QR queda como evidencia en revisión, con una alerta en el comprobante, sin duplicar ingresos ni abonos. Los webhooks push carecen de identificador de QR y quedan para revisión. Detalle, configuración y procedimiento de la primera prueba bancaria: [Integración con Pey](PEY_INTEGRATION.md).

El receptor verifica las firmas Standard Webhooks sobre el cuerpo original. Una entrega válida de `bank.account.updated` recibe `204` y se descarta antes de llamar a la conciliación. Para QR de cuenta predeterminada, Pey puede omitir `bankAccountId` o enviarlo como `null`. Ambos representan un destino implícito. Si la solicitud tiene cuenta explícita, la conciliación sigue exigiendo que el ULID recibido coincida con el destino reservado. Si el contenido firmado se rechaza, Next.js registra el nombre del campo y el identificador de entrega. Los valores del payload y la firma se quedan fuera de ese registro.

## Respaldo periódico en Supabase Local

El proceso revisa solicitudes abiertas de QR en modalidad `api_key_default` para el negocio piloto. Cada pasada reserva hasta diez solicitudes, de una en una, para evitar que dos procesos consulten el mismo IDC. La reserva vence en un minuto si el proceso se interrumpe. Una respuesta vacía permite un intento al minuto y los errores del proveedor introducen una espera de hasta quince minutos. El modo periódico excluye solicitudes conciliadas, conflictos con varios pagos y QR vencidos hace más de 24 horas. El modo dirigido permite revisar un QR antiguo que siga abierto.

El respaldo consulta cada IDC mediante GET con el Bearer de Pey. Exige una lista completa, con un máximo de tres páginas. Si hay un solo pago CoDi en MXN con estado `PAID`, PostgreSQL compara monto, concepto, IDC, referencia local y fecha del pago con la solicitud antes de aplicar el asiento.

Ejecuta una pasada con una fecha inicial ISO 8601 con zona horaria. Agrega `--watch` para repetirla cada minuto después de terminar la anterior. Para limitar una pasada a una solicitud, usa `--request <uuid>` en lugar de `--watch`. El ejemplo de fecha delimita el recorrido y se debe ajustar al periodo autorizado.

```powershell
node --env-file=.env.local scripts/pey-reconcile-local.mjs --since "2026-12-04T00:00:00-06:00" --watch
```

El proceso requiere Supabase Local y arranca por separado. Tras iniciarlo, puede conciliar solicitudes que cumplan la fecha de corte incluso si la emisión de QR está apagada. Detén el proceso con Ctrl+C. `pey_qr_reconciliation_checks` conserva el último resultado, el código de error, la fecha de consulta y el total de intentos por solicitud. `payment_events` conserva la transacción aplicada o enviada a revisión. Un `delivery_id` nulo en esos eventos de Pey identifica evidencia obtenida por consulta autenticada. Una entrega posterior firmada conserva su propio `webhook-id` y no vuelve a aplicar la transacción.

La referencia `[referencia reservada]` se concilió mediante una consulta dirigida al IDC `[IDC reservado]`. Supabase Local conservó el pago del proveedor del 3 de diciembre a las 13:30:37 y registró la conciliación a las 13:48:08, hora de Ciudad de México. La operación quedó con un pago de caja verificado por $0.01 MXN. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-03--codex--conciliación-del-primer-pago-real-de-vark-pay)

En el Prompt 024 la suite local volvió a verificar la firma, el rechazo de duplicados y la conciliación de un QR ficticio. La inspección del normalizador confirmó que exige un ULID en `transactionId`. La suite SQL con rollback comprobó discrepancias de importe, cuenta, moneda, identidad y fecha, además del aislamiento por negocio. Pey documenta los importes CoDi de estos eventos en MXN. Verify usa esa moneda para la conciliación y la compara con la solicitud. La revisión de un segundo pago conserva su evidencia sin duplicar el abono. [Webhook QR CoDi](https://docs.pey.mx/docs/webhooks/codi/qr/) · [Preparación del receptor](PEY_INTEGRATION.md#registro-manual-del-webhook-en-pey)

[Arquitectura](PAYMENT_ARCHITECTURE.md) · [Seguridad](PAYMENT_SECURITY.md)

## 2026-12-03 · Codex · Reintento de verificación CoDi desde Cobros

El detalle de Cobros inicia el respaldo cuando una solicitud de cuenta predeterminada está en «Pago recibido». GET conserva su función de lectura. El reintento se solicita mediante POST autenticado al mismo endpoint con un encabezado de la aplicación. El servidor obtiene la referencia, el IDC y las credenciales de registros y configuración propios. Solo consulta a Pey por GET y vuelve a leer el estado persistido.

La pantalla conserva el estado recibido cuando falla el proveedor. «Reintentar verificación» vuelve a consultar la misma solicitud y respeta la reserva y la espera del respaldo. La consulta automática se limita a las 24 horas posteriores al vencimiento. El proceso periódico sigue cubriendo solicitudes abiertas sin una pestaña activa.

La migración 20261204030614_pey_verify_status_retry.sql se verificó solo en una instancia ficticia. Activarla en la base habitual requiere coordinar el momento para evitar reprocesar la referencia [referencia reservada] mientras esté protegida.
