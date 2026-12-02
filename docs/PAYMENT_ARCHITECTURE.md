# Arquitectura de pagos

```mermaid
flowchart LR
    A[Conceptos y adeudo opcional] --> B[Solicitud pendiente]
    B --> C[Evento autenticado o fixture local]
    C --> D{Conciliación SQL}
    D -->|Evidencia y saldo válidos| E[Recepción de la venta y abono al adeudo]
    E --> F[Comprobante interno]
    D -->|Discrepancia o evidencia incompleta| G[Revisión con motivo]
```

`payment_requests` guarda referencia, proveedor, vencimiento, estado, cliente y destinos. `sale_amount` y `debt_amount` representan las dos asignaciones admitidas. El total se deriva en PostgreSQL con `numeric`. Una tabla de asignaciones se necesitará si se amplía el flujo a varios adeudos o a más de una venta en una solicitud.

`payment_events` registra evidencia normalizada, identificadores de entrega y transacción, decisión y motivo. Sus claves únicas impiden aplicar una transacción más de una vez. Un índice parcial admite solo un evento aplicado por solicitud. `payment_request_history` conserva cada transición para el negocio.

VARK Pay agrega la modalidad, el concepto público y, para celular de prueba, los últimos cuatro dígitos y una huella privada. `create_local_pay_request` llama a `create_verify_request` y guarda la presentación en la misma transacción. La FK compuesta vincula el negocio y la solicitud. VARK Verify conserva los importes, el estado y la conciliación. [VARK Pay](VARK_PAY.md)

La recepción de venta se registra en `checkout_payments` y el abono en `debt_payments`. Para ingresos, cuenta esas recepciones y abonos por separado. El importe de la solicitud y el total comercial sirven para el desglose. El fiado conserva su lógica previa y no genera una recepción al crearse. La conciliación guarda evidencia, distribuye el importe y cambia el estado dentro de una sola transacción.

## Estados

| Origen | Destinos que permite el motor |
| --- | --- |
| Pendiente | Procesando, confirmado, fallido, expirado, cancelado, revisión |
| Procesando | Confirmado, fallido, expirado, cancelado, revisión |
| Expirado, fallido o cancelado | Revisión al recibir una evidencia posterior |
| Confirmado o revisión | Estado protegido. Los eventos posteriores quedan registrados por separado. |

Solo la conciliación marca **Confirmado**. El vencimiento se valida usando la hora del pago. La transición administrativa a **Expirado** exige que haya llegado el vencimiento. Queda pendiente un proceso periódico para actualizar esa etiqueta en solicitudes que no reciben eventos.

El adaptador local emite referencias para fixtures. El emisor Pey (Prompt 019) reserva la solicitud en PostgreSQL antes de contactar al proveedor:

1. `begin_pey_qr` comprueba la cuenta receptora vinculada al negocio (`payment_receiving_accounts`), asigna un `numRef` de 7 dígitos desde una secuencia, crea la solicitud con `make_request()` y registra el intento en `pey_qr_attempts`. Devuelve `claimed=true` solo a la primera llamada con esa clave de solicitud.
2. Solo esa llamada ejecuta `POST /codi/qr`, una vez, sin reintentos.
3. `finish_pey_qr` guarda `created` (IDC como `external_request`, `qrString`, imagen), `failed` (la solicitud pasa a **Fallido**) o `ambiguous` (pasa a **Revisión**). No sobrescribe un resultado previo.

Mientras el QR no está guardado, `external_request` contiene `awaiting:<numRef>`, por lo que un evento que llegue antes queda en revisión. La conciliación sigue en `match_event()` y exige referencia, ID de API key, IDC, cuenta receptora, MXN, importe y vigencia. El vencimiento interno es la vigencia de Pey más 60 s para absorber la latencia de creación.

| Tabla | Contenido | Lectura |
| --- | --- | --- |
| `payment_receiving_accounts` | Negocio, API key ID, cuenta receptora, `codiStatus`, cobros reales activos, quién autorizó | Solo backend |
| `pey_qr_attempts` | Una fila por solicitud: `numRef`, concepto, vigencia, resultado, IDC, QR, HTTP y tipo de error | Miembros del negocio: estado, concepto y QR. Identificadores bancarios solo backend. |

Ver [Integración con Pey](PEY_INTEGRATION.md).
