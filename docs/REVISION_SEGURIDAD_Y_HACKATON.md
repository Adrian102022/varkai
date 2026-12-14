# Revisión de seguridad y del Hackatón México

## Seguridad de la aplicación

Se revisaron autenticación, accesos a negocios, RLS, propuestas de Intelligence, los datos que usa Voice y la recepción de evidencia CoDi. La separación por negocio se apoya en membresías y políticas, no en los parámetros de una URL. Las operaciones de escritura de propuestas validan sesión, negocio y autorización en el servidor. Se corrigió la normalización de la ruta de retorno de autenticación para que la redirección permanezca en el origen de la aplicación.

Las verificaciones locales cubren aislamiento y privilegios con las suites SQL del repo y JWT de Supabase Local. El alcance pendiente para un despliegue incluye comprobar permisos y secretos sobre la instancia destino, configurar monitoreo, confirmar el tratamiento de los proveedores y revisar el flujo en el dominio publicado. No se probaron objetivos externos.

## Reglas vigentes consultadas el 2 de diciembre de 2026

| Requisito | Evidencia o pendiente |
| --- | --- |
| Postulación hasta el 10 de diciembre a las 23:59, hora oficial del evento | Confirmar en el Portal nombre, reto e integrantes vinculados. |
| Entrega hasta el 12 de diciembre a las 23:59, hora oficial del evento | Confirmar descripción, demo pública, video de hasta tres minutos, acceso al repositorio, documentación e integrantes. |
| QR u otra solicitud CoDi creada mediante el API y reacción a su resultado | Hay recorridos locales con evidencia ficticia. La demostración con el proveedor se verifica en su bloque de integración. |
| Protección de datos de usuarios y pagadores | Los recorridos de prueba usan datos ficticios. El aviso de VARK AI requiere completar responsable, domicilio, contacto y mecanismo de consentimiento. |
| Derechos sobre código, datos, identidad y materiales | Revisar créditos, licencias y permisos de imágenes antes de publicar la entrega. |

[Reglas oficiales](https://hackatonmexico.com/reglas) · [Aviso de privacidad](AVISO_DE_PRIVACIDAD.md) · [Términos de uso](TERMINOS_DE_USO.md) · [Política de retención](TRATAMIENTO_Y_RETENCION.md)
