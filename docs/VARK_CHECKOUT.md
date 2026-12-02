# Punto de cobro de VARK AI

## Uso

Abre **Nuevo cobro** desde el resumen o la navegación del negocio. Escribe un concepto libre, su precio en pesos mexicanos y una cantidad. Agrega, edita o quita conceptos antes de elegir la modalidad. El total se actualiza durante la captura. La pantalla de revisión muestra el desglose y exige una confirmación explícita.

| Modalidad | Operación | Recepción de dinero |
| --- | --- | --- |
| Efectivo | Acepta un cliente opcional. Solicita cuánto se recibió y muestra el cambio. | La confirmación crea un registro separado por el importe aplicado. La recepción queda identificada como manual. |
| Fiado | Exige un cliente del negocio y fecha de vencimiento. Genera un solo adeudo aunque haya varios conceptos. | La operación deja saldo pendiente. Los abonos se registran por el flujo de Adeudos. |
| CoDi | La pantalla identifica la modalidad como pendiente de integración. | La captura queda en espera del flujo de solicitudes y de la confirmación de VARK Verify. |

**Historial** muestra fecha, conceptos, cliente cuando existe, modalidad, importe y estado. El comprobante interno identifica el registro manual o el estado de liquidación. Incluye el folio interno y la leyenda **Sin validez fiscal**.

## Datos y permisos

La séptima migración añade tres tablas. El historial conserva el total comercial separado del dinero recibido.

- `checkout_operations` guarda negocio, cliente opcional, modalidad, total, notas, autor, fecha y vínculo exclusivo con el adeudo para fiado.
- `checkout_items` guarda posición, concepto, precio unitario y cantidad dentro de la operación.
- `checkout_payments` guarda una recepción por operación. El efectivo conserva importe aplicado, efectivo recibido y cambio. El campo `verification` distingue registro manual de confirmación futura.

Los importes se calculan con centavos enteros en TypeScript y `numeric` en PostgreSQL. Cada operación acepta de 1 a 30 conceptos y cada cantidad va de 1 a 999. El importe total tiene el mismo máximo que un adeudo. El servidor vuelve a validar el contenido y PostgreSQL deriva el importe a partir de los conceptos.

La acción de servidor comprueba la sesión y el negocio mediante la membresía existente. La RPC pública `create_checkout` es `SECURITY INVOKER`. Su implementación privilegiada vive en `vark_checkout_private`, fuera de los esquemas de la Data API. Verifica identidad y membresía, y puede escribir operación, conceptos y recepción o adeudo dentro de una sola transacción. Las tablas conceden lectura a los miembros mediante RLS y reservan la escritura a ese camino.

La clave de solicitud se limita al negocio y se combina con el autor y una huella del contenido normalizado. Dos confirmaciones concurrentes de la misma solicitud devuelven el mismo folio. Reutilizar la clave con otros datos produce un conflicto. La pestaña conserva la clave de una confirmación pendiente para reintentar tras un fallo. Después de una recarga se debe reconstruir la captura o consultar el historial. Solo se conserva la clave en el navegador.

Al liquidar un fiado, su comprobante consulta el saldo existente en `debt_balances`. Para reportes futuros, las fuentes de recepción son `checkout_payments` para efectivo directo y `debt_payments` para abonos. Los totales por operación representan ventas y el saldo de un fiado se contabiliza una sola vez en su adeudo.

## Preparación para VARK Verify y VARK Voice

Las reglas de `lib/domain/checkout/rules.ts` y el servicio `recordCheckout` se pueden reutilizar desde un futuro flujo de voz con revisión explícita. El Prompt 017 incorporó la recepción manual. VARK Verify extiende el comprobante para distinguir registros manuales, pendientes, simulaciones y pagos con evidencia verificada.

VARK Verify añadió solicitudes digitales y conciliación en Supabase Local, con un adaptador ficticio y evidencia separada del registro manual. La misma captura puede combinar conceptos nuevos y un abono a un adeudo. La confirmación de una solicitud real queda pendiente de un emisor Pey autorizado. También queda pendiente revisar la captura y el comprobante con lector de pantalla. [VARK Verify](VARK_VERIFY.md)
