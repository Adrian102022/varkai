# Validación del rediseño de VARK AI

1 de diciembre de 2026 · Codex

## Capturas y cambios observados

Las 44 capturas originales y las 68 del rediseño se tomaron a **390 × 844** y **1440 × 900** en Chrome. La línea base se generó con una copia del código original. Los dos entornos usaron el comercio ficticio Abarrotes La Estación y los mismos tipos de registros. Las fechas y los folios corresponden a cada ejecución. [Capturas originales](capturas/prompt-022/antes/) · [Capturas del rediseño](capturas/prompt-022/despues/)

| Superficie | Antes | Después |
| --- | --- | --- |
| Inicio y dictado | El resumen del producto y sus módulos precedían al dictado. [Móvil](capturas/prompt-022/antes/inicio-390.png) · [Escritorio](capturas/prompt-022/antes/inicio-1440.png) | El titular y el dictado comparten el primer bloque. La prueba conserva el campo editable y el micrófono requiere una acción. [Móvil](capturas/prompt-022/despues/inicio-390.png) · [Escritorio](capturas/prompt-022/despues/inicio-1440.png) |
| Acceso y alta de negocio | El formulario iniciaba el envío con un manejador de cliente. [Acceso](capturas/prompt-022/antes/login-1440.png) · [Alta](capturas/prompt-022/antes/configurar-negocio-390.png) | Acceso, registro, recuperación y cambio de contraseña usan formularios de acción de servidor y muestran el estado de envío. El alta comparte los controles y el contexto de incorporación. [Acceso](capturas/prompt-022/despues/login-1440.png) · [Registro](capturas/prompt-022/despues/registro-390.png) · [Recuperación](capturas/prompt-022/despues/recuperar-390.png) · [Alta](capturas/prompt-022/despues/configurar-negocio-390.png) |
| Resumen | Cuatro tarjetas independientes. [Móvil](capturas/prompt-022/antes/resumen-390.png) · [Escritorio](capturas/prompt-022/antes/resumen-1440.png) | El saldo y la actividad reciente están juntos. La gráfica muestra recuentos de adeudos vigentes, vencidos y pagados. En el ejemplo hay uno, uno y cero, con saldo pendiente de $2,050.00 MXN. [Móvil](capturas/prompt-022/despues/resumen-390.png) · [Escritorio](capturas/prompt-022/despues/resumen-1440.png) |
| Clientes | Directorio y alta con la misma cabecera. [Directorio](capturas/prompt-022/antes/clientes-390.png) | Campo de búsqueda con etiqueta visible, título según la tarea y fichas con acciones propias. [Directorio](capturas/prompt-022/despues/clientes-390.png) · [Ficha](capturas/prompt-022/despues/cliente-ficha-1440.png) |
| Adeudos | El estado se elegía en el formulario de filtros. [Listado](capturas/prompt-022/antes/adeudos-390.png) | Los accesos a vigentes, vencidos y liquidados actualizan la URL y conservan el cliente y la búsqueda. El formulario mantiene las opciones detalladas. [Listado](capturas/prompt-022/despues/adeudos-390.png) · [Ficha](capturas/prompt-022/despues/adeudo-ficha-1440.png) |
| Acuerdos | Los filtros convivían con las tarjetas de cada acuerdo. [Agenda](capturas/prompt-022/antes/acuerdos-1440.png) | La agenda destaca el importe comprometido y los estados. Los registros se organizan en filas con progreso, saldo y fecha de la siguiente cuota. [Agenda](capturas/prompt-022/despues/acuerdos-1440.png) · [Captura](capturas/prompt-022/despues/acuerdo-nuevo-390.png) |
| Cobros, Pay y Verify | Captura, historial y pagos usaban botones de igual peso. [Cobros](capturas/prompt-022/antes/cobros-1440.png) · [Verify](capturas/prompt-022/antes/verify-390.png) · [QR de referencia previo](capturas/vark-pay/qr-escritorio.png) | Pestañas por tarea, total visible y recibo de revisión. El QR simulado se distingue por texto y Verify muestra el historial y la evidencia de conciliación. [Revisión](capturas/prompt-022/despues/cobro-revision-390.png) · [QR](capturas/prompt-022/despues/pay-qr-1440.png) · [Mostrador](capturas/prompt-022/despues/pay-mostrador-390.png) · [Verify](capturas/prompt-022/despues/verify-390.png) |
| Intelligence, Voice y Confirm | El borrador operativo duraba hasta salir de la página. [Intelligence](capturas/prompt-022/antes/inteligencia-390.png) | El borrador se recupera al volver o recargar en la misma pestaña. La demo preserva su propio texto durante la visita. Voice avisa si el micrófono se deniega. Confirm distingue importe, efecto sobre el saldo y botones de decisión. [Intelligence](capturas/prompt-022/despues/inteligencia-1440.png) · [Voz](capturas/prompt-022/despues/voice-permiso-denegado-390.png) · [Confirm](capturas/prompt-022/despues/confirm-390.png) |

## Pruebas de navegador

- La matriz cubrió **204 combinaciones** de pantalla y ancho a **320, 375, 390, 768, 1024 y 1440 px**. Cada documento tuvo un encabezado principal. No se observó desbordamiento del documento ni de los diálogos, controles visibles sin etiqueta ni errores de JavaScript en las ejecuciones finales.
- Se inició sesión por POST, se creó un negocio ficticio y se comprobó el retorno al panel. El envío original antes de hidratar podía escribir campos de acceso en la URL. El rediseño usa `useActionState` con las acciones existentes.
- Se registró una cuenta ficticia y se comprobó el aviso para confirmar el correo. Se solicitó una recuperación por el proveedor local y se cargó el formulario de cambio de contraseña con sesión. [Formulario](capturas/prompt-022/despues/actualizar-con-sesion-390.png)
- Se buscó a Alma Demostración por nombre y se filtraron los adeudos vencidos desde el acceso directo. El filtro incluyó el adeudo vencido y excluyó el vigente.
- Se preparó una promesa de $200.00 MXN, se revisó su fecha en VARK Confirm y se canceló con Escape. El foco regresó al botón de revisión. Una promesa posterior se confirmó en la UI y apareció en la agenda y su ficha. El saldo permaneció en $2,050.00 MXN. [Acuerdo en Confirm](capturas/prompt-022/despues/acuerdo-confirm-390.png) · [Ficha](capturas/prompt-022/despues/acuerdo-ficha-1440.png)
- Se revisó un cobro en efectivo de $125.50 MXN con $150.00 MXN recibidos y $24.50 MXN de cambio. **Volver a editar** conservó el precio. Se creó una solicitud CoDi simulada por QR y se abrió el modo mostrador. El comprobante de Verify de $100.00 MXN recibió un evento local desde el fixture.
- Se cargaron las presentaciones de celular y enlace con solicitudes de prueba y se verificó el aviso de simulación en ambas. [Celular](capturas/prompt-022/despues/pay-push-390.png) · [Enlace](capturas/prompt-022/despues/pay-link-390.png)
- El borrador de Intelligence sobrevivió al cambio de modo y a la recarga. El navegador pidió micrófono solo al pulsar **Hablar** y el rechazo simulado conservó la alternativa escrita. Se canceló una propuesta de $120.00 MXN con Escape. El foco volvió al editor y el saldo siguió en $2,050.00 MXN.
- Resumen tuvo cero animaciones activas con `prefers-reduced-motion: reduce`. En el navegador integrado, **Ir al dictado** llevó el foco a la sección enlazada.

## Verificación técnica

| Comprobación | Resultado |
| --- | --- |
| ESLint y TypeScript sin emisión | Aprobados |
| Contraste de foco, texto y estados | 5.26:1 en claro y 10.02:1 en petróleo. Aprobados los pares de texto, estados y borde del campo de la prueba existente. |
| Impeccable `detect --json app components` | Cero avisos con la escala tipográfica actualizada en `DESIGN.md`. |
| Dominio, pagos, acuerdos, voz y benchmarks | 102 pruebas aprobadas, incluidas las integraciones con JWT locales. |
| Auth y aislamiento | Aprobados el registro por API, el inicio de sesión, la concurrencia de alta y los comprobantes de aislamiento en Auth/PostgREST local. |
| SQL | Diez suites pasaron con `ROLLBACK`. |
| Webhook Pey y Verify | 13 pruebas aprobadas con firmas y transacciones ficticias. |
| Build de producción | Turbopack compiló con `npm run build`. En desarrollo, Webpack devolvió intermitentemente un JSON truncado al recompilar. La matriz final se ejecutó con Turbopack. |

## Alcance pendiente

El control de voz se comprobó con una configuración ficticia y un permiso denegado. Sigue pendiente repetir captura, reproducción y movimiento con micrófono real, móviles físicos y lector de pantalla. El historial contiene el caso semántico conocido de «mercancía que vence mañana». El rediseño no editó el intérprete.

La línea base contemporánea incluye las rutas principales y el detalle de Verify. El QR activo previo corresponde a la captura histórica enlazada en la tabla. VARK Confirm abierto y el rechazo de micrófono tienen capturas posteriores en esta ronda.
