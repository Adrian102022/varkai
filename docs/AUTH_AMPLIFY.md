# Autenticación por correo en producción

## Incidente del 9 de diciembre de 2026

La función de producción devolvía «El enlace está incompleto» cuando `/auth/confirm` recibía un código PKCE en lugar de `token_hash`. Los logs mostraron un primer registro, una verificación atendida por Supabase y un registro repetido. En el proyecto había una cuenta y su correo ya estaba confirmado. Una verificación previa por un escáner de correo es compatible con esa secuencia. Los logs no identifican al cliente que abrió el enlace.

Supabase reportó **Site URL** `https://varkai.amplify.app`, la redirección `https://varkai.amplify.app/**`, 60 segundos entre envíos al mismo usuario y ningún bloque SMTP personalizado. La URL autorizada cubre ambos callbacks. La CLI mostró los asuntos remotos en inglés, pero no expuso el HTML. Las plantillas versionadas usan `.TokenHash`. El paso remoto por `/verify` coincide con un enlace atendido por Supabase antes de llegar a VARK AI. [Plantillas y escáneres de correo](https://supabase.com/docs/guides/auth/auth-email-templates) · [URLs de redirección](https://supabase.com/docs/guides/auth/redirect-urls)

La ruta de VARK presenta el botón de confirmación en GET y verifica en el POST explícito. Acepta `token_hash` para confirmar o recuperar y `code` con el verificador PKCE del navegador original. Usa redirecciones internas, no almacena el enlace en caché y omite el referer. Si la persona cambia de navegador, la plantilla con `TokenHash` evita depender del verificador PKCE. El reenvío de confirmación está disponible desde Registro, Iniciar sesión y la página de enlace inválido. Para una cuenta ya confirmada, corresponde iniciar sesión o recuperar la contraseña.

## Plantillas exactas propuestas para Supabase

| Ajuste de Auth | Asunto | HTML exacto |
| --- | --- | --- |
| Confirm signup | Confirma tu correo en VARK AI | [confirmation.html](../supabase/templates/confirmation.html) |
| Reset password | Restablece tu contraseña de VARK AI | [recovery.html](../supabase/templates/recovery.html) |

Mantén la verificación de correo. En el Dashboard de `vark-ai-dev`, copia cada archivo en la plantilla correspondiente una vez autorizado. Conserva **Site URL** en el origen HTTPS publicado. Si reemplazas el comodín por entradas exactas, incluye `https://varkai.amplify.app/auth/confirm` y `https://varkai.amplify.app/auth/confirm?next=/actualizar-contrasena`. Verifica ambas redirecciones en la versión desplegada. Prueba el enlace desde un navegador limpio y conserva el dominio de origen durante la transición.

## SMTP gratuito con Resend

1. Verifica un dominio de envío que el equipo controle con los registros DNS indicados por Resend. El hostname `varkai.amplify.app` es el destino web. Usa un dominio de correo cuyo DNS puedas administrar.
2. Crea una API key de envío con alcance al dominio. En Supabase **Authentication → Email → SMTP Settings**, configura un remitente de ese dominio con nombre **VARK AI**, host `smtp.resend.com`, puerto `587` con STARTTLS, usuario `resend` y la API key como contraseña. Guarda la credencial en Supabase.
3. Desactiva el seguimiento de clics en Resend para que el enlace llegue directamente a VARK AI. Ajusta los límites de Supabase dentro de la cuota del proveedor. El plan transaccional gratuito vigente incluye 100 mensajes diarios y 3,000 mensuales. [SMTP de Resend](https://resend.com/changelog/smtp-service) · [Precios de Resend](https://resend.com/pricing) · [SMTP en Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
4. Haz una prueba con Outlook y otra con un buzón externo. Abre el correo desde otro navegador, verifica que una vista previa del enlace no lo consume, confirma la sesión y repite el flujo de recuperación. En Amplify valida que el POST llega al mismo origen y que la sesión permanece al recargar. Si usas el plan gratuito de Supabase, la personalización de plantillas requiere SMTP propio en proyectos afectados por su política. [Personalización en el plan gratuito](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier)

La publicación de código y la configuración de Auth son pasos separados. Los cambios remotos a las plantillas requieren autorización. La cuenta existente, pagos y webhooks quedan fuera del cambio.
