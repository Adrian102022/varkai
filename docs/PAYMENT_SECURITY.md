# Seguridad y evidencia de pagos

- Las solicitudes, la evidencia asignada y su historial se leen mediante RLS de membresía. Los eventos de referencias desconocidas quedan reservados al backend. Las FK compuestas incluyen el negocio al relacionar clientes, ventas, adeudos y evidencia.
- Las RPC de escritura se limitan a `service_role`. Las funciones elevadas están en un esquema ajeno a la Data API y usan `search_path` vacío. Crear solicitudes exige una comprobación de identidad en el servidor y vuelve a comprobar la membresía dentro de PostgreSQL. El identificador de actor atribuye el registro y no reemplaza la autorización.
- El receptor verifica el cuerpo original, la firma y la ventana de entrega. La evidencia de Pey guarda referencias e identificadores necesarios y el importe decimal. Los metadatos personales y las credenciales quedan fuera de la persistencia y de los logs.
- Para el QR CoDi, conciliar exige igualdad de referencia, ID de API key, ID de QR, cuenta receptora, moneda MXN, importe y vigencia. MXN deriva del contrato de ambos eventos CoDi documentados. Una segunda transacción de un QR, referencia desconocida, importe discrepante, pago tardío o evidencia incompleta queda en revisión. [QR CoDi](https://docs.pey.mx/docs/webhooks/codi/qr/) · [Push CoDi](https://docs.pey.mx/docs/webhooks/codi/pn/)
- El bloqueo de la fila de adeudo coincide con el que usan los abonos manuales. La conciliación recalcula el disponible tras adquirirlo y registra revisión si el saldo cambió. Los conflictos de escritura revierten evidencia, recepción y estado juntos.
- La configuración de simulación requiere desarrollo, autorización explícita y Supabase en loopback. La consola local usa la clave administrativa de ese stack. El frontend carece de un control para confirmar pagos digitales.

## Cobros reales con Pey (Prompt 019)

- Las credenciales de Pey viven solo en variables de servidor sin `NEXT_PUBLIC_`. El cliente HTTP solo acepta `https://api.pey.mx`, no sigue redirecciones y no escribe la API key en errores ni logs.
- Los pagos reales están apagados por defecto. Requieren `PAYMENT_PROVIDER=pey`, `PEY_LIVE_PAYMENTS_ENABLED=1`, simulación apagada, el negocio piloto configurado y una vinculación activa en la base que coincida con la API key y la cuenta del servidor.
- Una cuenta receptora pertenece a un solo negocio (`unique(provider, bank_account_id)`) y solo un negocio puede tener cobros reales a la vez. La vinculación exige rol `owner` y una cuenta con `codiStatus ACTIVE`, consultada en modo de solo lectura. VARK no registra cuentas en Pey.
- Cada solicitud admite una sola llamada de creación, reservada con el mismo candado consultivo de la solicitud. Un timeout o una respuesta incierta no se reintenta: queda en revisión con la evidencia HTTP.
- La simulación exige loopback y se apaga por completo al configurar `VARK_DEV_TUNNEL_HOST`. La aplicación rechaza cabeceras de host, IP reenviada, protocolo u origen que indiquen acceso externo. El QR simulado codifica un texto de prueba y el enlace usa el dominio reservado `.invalid`.
- `next.config.ts` acepta un único dominio de túnel (`VARK_DEV_TUNNEL_HOST`) en lugar de comodines de ngrok.
- `GET /api/pay/status` exige `getUser()` y la lectura queda sujeta a RLS y al negocio de la solicitud. Devuelve el estado, el estado de preparación del QR y el número de eventos con caché desactivada. La página vuelve a cargar al detectar un cambio.
- El modo mostrador muestra el importe, el concepto público y el QR. El teléfono completo se procesa en el servidor, se persisten únicamente su terminación y una huella HMAC por solicitud protegida por privilegios de columna.

## Correcciones futuras

Conserva el evento original y la línea temporal. Una corrección autorizada se modelará como un asiento compensatorio vinculado al evento y a la recepción original, con importe, motivo, actor y fecha. Antes de habilitarlo harán falta permisos específicos, política de reintentos y reglas de revisión. Los reembolsos y el reprocesamiento de referencias desconocidas requieren un flujo posterior.
