# Procedimiento manual para solicitudes ARCO

Responsable: Roberto Adrian Espinal Leaños (Mexvark, VARK AI). Canal único autorizado: `adrianleanos102@outlook.com`. Fundamento: artículos 7, 21 a 34 y 40 de la LFPDPPP publicada en el DOF el 20 de marzo de 2025 (última reforma 14 de noviembre de 2025). En esta ley, «días» significa días hábiles (art. 3).

Este procedimiento es manual. VARK AI todavía no tiene borrado automático, purga programada ni baja de cuenta en la aplicación. No se deben prometer plazos de conservación ni eliminación que el sistema no ejecute.

## 1. Recepción (día 0)

1. Registrar la solicitud en una bitácora privada fuera del repositorio: fecha y hora de recepción, remitente, derecho solicitado (acceso, rectificación, cancelación, oposición, revocación del consentimiento o limitación de uso o divulgación) y folio interno.
2. Responder acuse de recibo con el folio y la fecha de recepción. El plazo corre desde esa fecha (art. 31).
3. Revisar que la solicitud incluya lo que pide el art. 28: nombre y medio para notificaciones, documentos de identidad o representación, descripción clara de los datos (salvo acceso), derecho que se ejerce y elementos para localizar los datos. En rectificación, también las modificaciones y su documentación (art. 30).
4. Si falta información, pedirla una sola vez por el mismo correo y anotarlo en la bitácora.

## 2. Identidad

- No pedir contraseñas, números completos de tarjeta o cuenta, ni CLABE.
- Validar identidad de forma proporcional: por ejemplo, que la solicitud llegue del correo de la cuenta registrada o mediante una identificación oficial con datos no necesarios ocultos. En acceso, entregar datos solo tras acreditar identidad o representación (art. 31).
- No conservar copias de identificaciones más allá de lo necesario para atender la solicitud.

## 3. Búsqueda y evaluación

1. Localizar los datos en Supabase de producción con una cuenta de administración, solo en modo lectura: perfil y Auth, negocios y membresías, clientes, adeudos, acuerdos y abonos, solicitudes y eventos CoDi, contexto de conversaciones de IA y uso de voz, y evidencia de aceptación legal.
2. Si la persona es cliente o pagador de un comercio, identificar al comercio y coordinar la respuesta con él cuando corresponda.
3. Verificar las causas de improcedencia del art. 33 y los supuestos en que no procede cancelar del art. 25 (por ejemplo, datos necesarios para un contrato o que deben conservarse por disposición legal, como registros financieros y de conciliación).
4. Registrar la decisión y su motivo en la bitácora.

## 4. Respuesta (máximo 20 días hábiles)

- Comunicar la determinación por el mismo medio de la solicitud, con motivos y, en su caso, pruebas (arts. 31 y 33). La negativa puede ser parcial.
- Si procede, hacerla efectiva dentro de los 15 días hábiles siguientes a la respuesta.
- Ambos plazos pueden ampliarse una sola vez por un periodo igual cuando las circunstancias lo justifiquen. Avisar la ampliación y su motivo antes de que venza el plazo.
- El trámite es gratuito; solo pueden cobrarse costos de reproducción, copias o envío (art. 34).
- Informar que, si no está de acuerdo, puede acudir a la Secretaría Anticorrupción y Buen Gobierno dentro de los 15 días hábiles siguientes a la respuesta, o desde que venza el plazo sin respuesta (art. 40).

## 5. Ejecución

Persona designada (art. 29): Roberto Adrian Espinal Leaños atiende y firma cada respuesta desde el correo autorizado. Toda operación se hace en Supabase de producción con una cuenta de administración, previa copia de seguridad y registro en la bitácora.

La siguiente tabla se verificó contra el esquema de la base el 13 de diciembre de 2026 (llaves foráneas y columnas reales):

| Derecho | Ejecución manual verificada | Límite técnico |
| --- | --- | --- |
| Acceso | Consultas de solo lectura sobre `profiles`, `business_members`, `businesses`, `customers`, `customer_notes`, `debts`, `debt_payments`, `payment_agreements`, `payment_requests`, `vark_ai_private.sessions` (`slots`, `turn`), `vark_ai_private.voice_usage`, `user_preferences` y `vark_legal_private.registration_acceptances`. Se entrega un archivo con los datos de la persona, sin datos de terceros. | Ninguno. No hay exportación automática en la aplicación. |
| Rectificación | `profiles.full_name`, `customers.name` y `customers.contact` se pueden actualizar. Un pago mal registrado se corrige con un movimiento de reversión (`debt_payments.reversal_of`), sin editar el historial. | Los registros financieros no se reescriben. |
| Bloqueo | Suspender el acceso de la cuenta con el bloqueo de usuario de Supabase Auth, anotar el bloqueo en la bitácora y dejar de usar los datos salvo para atender responsabilidades y obligaciones. | No existe una marca de bloqueo en las tablas; el bloqueo es operativo y documentado. |
| Supresión | Se pueden borrar `vark_ai_private.sessions`, `vark_ai_private.voice_usage`, `customer_notes` y `user_preferences`. Un cliente sin adeudos, cobros ni pagos se puede eliminar; uno con historial financiero se anonimiza (nombre genérico y `contact` vacío). | `businesses`, `debts`, `debt_payments`, `checkout_operations`, `payment_agreements`, `agreement_history` y `customer_notes` impiden borrar al usuario de Auth que los creó (`on delete restrict`), y `debts` impide borrar clientes con historial. Una cuenta con actividad financiera no se puede eliminar por completo: se bloquea, se anonimiza lo no financiero y se conserva lo financiero (art. 25). Borrar al usuario eliminaría en cascada su evidencia de aceptación legal; hacerlo solo al terminar el periodo de bloqueo. |
| Oposición, revocación o limitación | Dejar de usar los datos para la finalidad indicada. Si afecta datos necesarios para la cuenta, explicar el efecto (por ejemplo, el bloqueo y la baja). | Igual que bloqueo. |

- Si los datos se comunicaron a encargados (Supabase, AWS, Pey, ElevenLabs, Cartesia, OpenRouter), informarles la rectificación o cancelación cuando sigan tratándolos (art. 24) y documentar su respuesta.
## 6. Cierre

Registrar en la bitácora la fecha de respuesta, la fecha de ejecución, las ampliaciones y la evidencia del envío. Revisar la bitácora al menos una vez por semana para detectar plazos próximos a vencer.

## Pendientes técnicos relacionados

Ver `PENDIENTES_LEGALES_VARK.md`, sección 5: purga programada de conversaciones y registros técnicos, baja de cuenta en la aplicación, conservación de la evidencia de aceptación y reaceptación por cambio de versión.
