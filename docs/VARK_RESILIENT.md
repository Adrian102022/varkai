# VARK Resilient

## Diagnóstico

El panel usa Next.js 16.4.6 y App Router. Antes del cambio, Chromium perdió el formulario de cliente al recargar a 390, 768 y 1440 px. El panel no reportó el corte de forma global. Cobros conservaba la clave de solicitud y parte de la edición en memoria. La consulta de cobros activos podía quedar pendiente sin un plazo. Voice tenía un plazo para el WebSocket después de crear la sesión, pero el permiso del micrófono y la solicitud inicial podían demorar el cierre.

La prioridad fue proteger las capturas y los estados financieros. El aviso de red usa el marco y los tokens existentes. El borrador tiene una señal local y un control para descartarlo. El informe de error distingue pérdida de conexión, disponibilidad del servicio, sesión y permisos.

## Conexión y recuperación

| Estado | Significado |
| --- | --- |
| `online` | El panel puede enviar consultas. El indicador permanece discreto. |
| `offline` | El navegador indica pérdida de red. Se conservan los borradores y los datos visibles se identifican como la última vista disponible. |
| `unstable` | La red es lenta o el primer sondeo falló. Se atenúan las animaciones decorativas y se reduce el tráfico de fondo. |
| `reconnecting` | El panel vuelve a comprobar la sesión y el negocio en el servidor. |
| `server_unavailable` | Han fallado varios sondeos. Hay un control para volver a comprobar. |
| `syncing` | La sesión y la membresía se comprobaron y el panel actualiza los datos. |

`GET /api/connection` es una consulta autenticada de solo lectura, con plazo y `Cache-Control: private, no-store`. El panel agrupa sondeos concurrentes, pausa el sondeo periódico al quedar oculto, amplía el intervalo después de los fallos y refresca los datos una vez que verifica la recuperación. La pérdida de autorización bloquea la vista anterior y las acciones. Restaurar una página desde la memoria de navegación vuelve a verificar la sesión antes de mostrarla.

El transporte a Supabase aplica plazos por petición. Los formularios separan la espera de una respuesta del resultado de la operación. El límite de errores de rutas permite volver a cargar la sección. En conexiones lentas se deshabilita el prefetch automático del marco, y Cobros adapta el intervalo de consulta. Las consultas periódicas de estado y la lógica existente de conciliación mantienen sus propios plazos.

## Borradores y operaciones

Los borradores admitidos viven en `sessionStorage`, con clave por cuenta, negocio, tipo de formulario y ficha cuando corresponde. Caducan a las 24 horas y se recuperan dentro de la misma pestaña después de recargar y volver a autenticar. Se incluyen los campos de clientes, adeudos, acuerdos, cobros, configuración, preferencias y el compositor de Intelligence. Cada formulario conserva únicamente los campos de edición definidos para esa pantalla. Los borradores de abono conservan importe y método. El teléfono de una solicitud CoDi queda en memoria. Se excluyen audio, credenciales, tokens, contraseñas y respuestas financieras del asistente. Cerrar sesión limpia las claves de VARK en esa pestaña.

Una desconexión permite seguir editando. La recuperación vuelve a leer los datos y conserva las capturas pendientes de revisar. El resultado de una operación solo se presenta como registrado si lo devuelve el servidor. Para un cobro, un abono, una solicitud CoDi o una autorización con respuesta interrumpida, `GET /api/recovery` consulta el resultado con la clave original. La migración de recuperación publica una función de solo lectura con comprobación de miembro, autor y, en VARK Confirm, sesión y alcance. Si el servidor aún no encuentra el resultado, el reintento explícito conserva la misma clave. En altas antiguas sin clave idempotente, la pantalla conserva el borrador y pide comprobar el directorio o el listado antes de descartar el intento.

Intelligence mantiene el hilo en memoria y conserva el texto sin enviar en la pestaña. Los plazos de espera dejan visible el texto para un reenvío consciente. Si la petición original sigue pendiente, el cliente retiene el bloqueo para esa consulta. Voice cierra las pistas de audio al perder conexión y puede dejar la transcripción parcial en el editor. Volver a usar el micrófono requiere otra acción del usuario.

## PWA y caché

El manifiesto inicia la aplicación en `/app`, con iconos de 192 y 512 px. El service worker de producción usa caché explícita para iconos, el procesador de audio público y la pantalla de recuperación. Los documentos se solicitan por red. Si esta falla, una navegación normal puede mostrar el documento público de recuperación, con acceso a la URL original cuando vuelva internet. El instalador depende del contexto seguro y del navegador.

Las páginas privadas, las respuestas RSC, la API, las sesiones y los datos de Supabase se sirven por red y quedan fuera de la caché del service worker. Las escrituras mantienen las validaciones del servidor y el gesto de VARK Confirm cuando corresponde. Las actualizaciones del worker se activan con el ciclo normal del navegador y eliminan las versiones anteriores de su propia caché pública. [Guía de PWA de Next.js](https://nextjs.org/docs/app/guides/progressive-web-apps)

## Verificación local del 4 de diciembre de 2026

Chromium comprobó recuperación al recargar offline en 390, 768 y 1440 px. Un proxy de pruebas interrumpió también la petición del service worker durante la recarga. Se comprobó el bloqueo de Cobros, Abonos y Verify, el saldo estable al reconectar, una sola alta ficticia, el borrado de borradores al salir y el aislamiento por negocio y cuenta. Se recuperaron los formularios de cliente, adeudo, acuerdo, configuración y el texto de Intelligence. Se simuló una demora de 1.500 ms para contrastar el aviso de conexión inestable y el resultado de una consulta. La prueba de Voice cortó el micrófono simulado, conservó la transcripción parcial y verificó que el corte no enviara otro turno.

| Ancho | LCP inicial previo → actual, entorno local | LCP con CPU ×4 | CLS con CPU ×4 | Latencia máxima de interacción con CPU ×4 |
| --- | ---: | ---: | ---: | ---: |
| 390 px | 820 → 160 ms | 424 ms | 0 | 72 ms |
| 768 px | 188 → 128 ms | 272 ms | 0 | 56 ms |
| 1440 px | 324 → 128 ms | 336 ms | 0 | 48 ms |

La primera columna compara capturas puntuales en un servidor local, con la captura final después de regresar de la pantalla offline. El calentamiento del navegador y el estado de navegación afectan esos valores. La prueba con CPU ×4 registró nueve interacciones por ancho. Sus duraciones describen ese recorrido de laboratorio. Falta una medición de INP representativa en dispositivos y sesiones reales. [Medición de Web Vitals](https://web.dev/articles/vitals-measurement-getting-started)

Pasaron 145 pruebas automatizadas con JWT locales, TypeScript, contraste y el build Webpack. ESLint pasó al excluir `supabase/.temp/`, que contiene un script preexistente con dos errores. La entrada de datos por micrófono físico y la instalación nativa en un dispositivo quedan pendientes. Los archivos de verificación están en `build/resilient-qa/`.
