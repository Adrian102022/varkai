# VARK Acuerdos

30 de noviembre de 2026 · Prompt 021

## Operación

En **Acuerdos** puedes registrar una promesa o un plan sobre un adeudo existente. La agenda muestra los compromisos de hoy, próximos, vencidos, activos y cumplidos. El total comprometido pendiente incluye solo cuotas abiertas. Puedes buscar por cliente o concepto y filtrar por estado. Hay accesos desde el resumen, la ficha del cliente y el detalle del adeudo.

- Una promesa tiene una cuota. Un plan admite de 2 a 24 cuotas semanales, quincenales, mensuales o personalizadas. Semanal y quincenal avanzan 7 y 15 días. Mensual conserva el día original o usa el último día cuando el mes es más corto. Al dividir el importe, los primeros abonos absorben los centavos sobrantes. En el calendario personalizado se pueden indicar importes distintos y fechas en orden.
- La ficha muestra el saldo real, el compromiso, el progreso, las cuotas y el historial. Si queda una cuota anterior a hoy, el acuerdo abierto se muestra como vencido y conserva visible su avance. Reprogramar crea un calendario nuevo y vincula las dos versiones. Cancelar conserva el acuerdo, las cuotas anteriores, los abonos y el historial.
- Gestionar acuerdo permite reprogramar, cambiar fecha o importe, cancelar y registrar un abono recibido. VARK Confirm muestra el saldo, el importe y las consecuencias antes de autorizar. El flujo de abonos que ya existía en Adeudos conserva su entrada original y actualiza el acuerdo por el mismo registro financiero.
- Los recordatorios usan tres plantillas deterministas. Se pueden editar y copiar. Con un número válido se puede abrir WhatsApp con el borrador. El comerciante elige si desea enviarlo.

## Integración y seguridad

La migración `20261201025621_vark_acuerdos.sql` se generó con Supabase CLI 3.4.0 y quedó registrada solo en el stack local en `127.0.0.1:54322`.

| Entidad | Función |
| --- | --- |
| `payment_agreements` | Raíz del acuerdo ligada al adeudo del mismo negocio. Índice único parcial para un acuerdo abierto por adeudo. Guarda versión, notas y vínculo con el acuerdo sustituido. |
| `agreement_installments` | Calendario exacto. Una fecha por cuota, importes con dos decimales como máximo y `paid` entre cero y el importe. |
| `agreement_allocations` | Asigna partes de un abono real del libro a cuotas del mismo negocio y adeudo. Clave única por abono y cuota. Guarda origen manual, bancario verificado o simulación. |
| `agreement_history` | Eventos de alta, reprogramación, cancelación, abono asignado y cumplimiento. Guarda actor y fecha. |
| `agreement_overview` | Vista `security_invoker` que combina calendario con `debt_balances`. La agenda lee el día según `businesses.agreement_time_zone`. |

Cada tabla nueva tiene RLS y acceso de solo lectura para miembros autenticados. Las claves compuestas refuerzan que el adeudo, la cuota y el abono pertenecen al mismo negocio. Las funciones internas de aplicación y asignación están fuera de la Data API. La preparación reutiliza `ai_complete_turn` y la autorización usa `ai_confirm_reviewed`. El servidor y la base comprueban usuario, sesión, negocio, alcance, huella, caducidad, saldo y versión. El bloqueo de la fila del adeudo comparte el mismo orden con los escritores de abonos. Al repetir una autorización se devuelve su resultado previo.

La creación, reprogramación y cancelación son atómicas. Un acuerdo no escribe en `debt_payments` ni genera un adeudo nuevo. El trigger de un abono registrado usa el importe de esa entrada, recorre cuotas pendientes por fecha y asigna hasta cubrir el compromiso. Un abono adelantado puede cubrir una cuota futura. El dinero que excede el compromiso queda aplicado al saldo real por el libro existente. La antigüedad de una cuota se ordena por fecha prometida. Los abonos históricos registrados antes del acuerdo quedan en el libro y ya forman parte del saldo inicial revisado.

Verify guarda la evidencia aplicada antes del abono correspondiente y comparte su identificador. El trigger usa esa relación para distinguir el origen. Un CoDi pendiente carece de una entrada de abono y deja intactos el saldo y el progreso. [RLS en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Bloqueos de PostgreSQL](https://www.postgresql.org/docs/17/explicit-locking.html)

## Intelligence y Voice

El intérprete determinista reconoce promesas, división en cuotas, agenda de hoy y vencidos, nueva fecha y borradores de recordatorio. Pide cliente, adeudo, importe o fecha cuando hacen falta. En un plan con varias cuotas pendientes, la edición del calendario se continúa en su ficha. El día se resuelve con la zona guardada por negocio, `America/Mexico_City` por defecto. `viernes` significa el siguiente viernes disponible, incluido hoy si es viernes. El valor de zona pertenece a la configuración del negocio. Esta entrega no añade una pantalla para cambiarlo.

La transcripción final llega al mismo intérprete que el texto. VARK Voice conserva su síntesis existente y las respuestas cortas. La demo y GLM en shadow mantienen el circuito anterior. Las mutaciones quedan pendientes de autorización visual. «Sí» y los intentos de saltar Confirm se bloquean.

## Validación ejecutada

| Comprobación | Evidencia |
| --- | --- |
| Pruebas automatizadas | 93 pasaron, incluidas las de Acuerdos, Pay, Verify, Intelligence, voz y el Action Engine. La suite de Auth local comprobó registro, login, roles y aislamiento con JWT reales. |
| PostgreSQL local | Diez suites SQL con rollback. En Acuerdos se verificaron el calendario, centavos, vencimiento, CoDi en espera, evidencia Pey ficticia y RLS. |
| Auth y concurrencia | JWT locales comprobaron creación idempotente, cuatro cuotas, parcial y anticipado, CoDi simulado y duplicado, cambio de saldo tras la propuesta, reprogramación, cancelación y separación entre negocios. Dos altas en paralelo dejaron un único acuerdo. Dos abonos simultáneos de $400 cubrieron el compromiso de $500 una sola vez y dejaron el saldo del adeudo en $200. |
| Navegador | En Chromium integrado, con datos ficticios, se comprobó agenda, búsqueda, cuatro cuotas, historial y edición y copia de recordatorio. Una instrucción escrita abrió Confirm y guardó una promesa de $300 con saldo real de $800 intacto. Confirm cubrió el viewport de escritorio y móvil emulado de 390 × 844. La revisión de cancelación mostró las cuotas y al cerrarla devolvió el foco. |
| Análisis de frontend | Lint, TypeScript, contraste y build con Webpack. El comando de build con Turbopack falló en Windows al iniciar el proceso hijo de PostCSS. |

La prueba de voz inyectó un mensaje final ficticio de Ink y verificó el contrato compartido y el bloqueo de «sí». El navegador de prueba tuvo voz desactivada por proceso. Quedan pendientes el micrófono físico y la prueba en Chrome nativo. Los screenshots de la agenda, la ficha y Confirm se obtuvieron en el navegador integrado. Las pruebas no llamaron a Cartesia, OpenRouter, WhatsApp ni a la API bancaria de Pey. Se preservaron `.env.local`, el volumen y los datos existentes.

## Repetir las pruebas locales

`node --test tests/payments/vark-agreements.test.mjs` corre la prueba de reglas sin red. Para incluir la parte JWT deben estar presentes `VARK_TEST_SUPABASE_SERVICE_ROLE_KEY` y `VARK_TEST_SUPABASE_PUBLISHABLE_KEY` con las claves locales. El script restringe las llamadas a `http://127.0.0.1:54321`. Ejecuta `tests/sql/vark_agreements.sql` contra el contenedor local con `psql -v ON_ERROR_STOP=1`. La suite SQL revierte sus fixtures. La suite JWT usa cuentas `example.test` y negocios ficticios nuevos.
