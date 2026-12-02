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

La pantalla del pago muestra el QR, el importe exacto, el concepto, el estado, el tiempo restante, la referencia copiable y las instrucciones para el pagador. Consulta `GET /api/pay/status` cada 4 s mientras la solicitud está abierta y la pestaña es visible. El endpoint verifica la identidad y aplica RLS. La pantalla conserva el último estado conocido al perder la conexión. La confirmación depende de la conciliación en PostgreSQL.

Cada QR se concilia a lo sumo una vez. Un segundo pago real al mismo QR queda como evidencia en revisión, con una alerta en el comprobante, sin duplicar ingresos ni abonos. Los webhooks push carecen de identificador de QR y quedan para revisión. Detalle, configuración y procedimiento de la primera prueba bancaria: [Integración con Pey](PEY_INTEGRATION.md).

[Arquitectura](PAYMENT_ARCHITECTURE.md) · [Seguridad](PAYMENT_SECURITY.md)
