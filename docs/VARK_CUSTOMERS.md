# VARK Customers 2.0 · Expediente comercial 360°

Estado: Sprint 1 implementado el 5 de diciembre de 2026 por Claude, sin commits, push ni despliegue. La migración se aplicó solo en Supabase Local.

## 1. Auditoría del módulo original

| Área | Antes del sprint | Decisión |
| --- | --- | --- |
| Directorio `/app/clientes` | Lista por nombre, 24 por página, búsqueda `imatch` en nombre y contacto sensible a acentos. Sin saldo, estado ni actividad. | Se conserva la ruta y la paginación. La lista pasa a la función `customer_directory`. |
| Ficha (`vista=detalle`) | `components/debts/customer-debts.tsx`: saldo de `debt_overview`, tres grupos de hasta 3 adeudos y enlace a acuerdos. Sin indicadores, actividad ni notas. | Sustituida por `components/customers/customer-profile.tsx`. El archivo anterior se eliminó porque solo lo usaba esta vista. |
| Datos | `customers` sin notas ni historial de ediciones. Saldos en `debt_balances` (vista con `security_invoker`). Abonos y reversiones en `debt_payments` / `debt_payment_history`. Evidencia de Verify en `payment_events` con el mismo `id` que el abono. Solicitudes CoDi en `payment_requests` con historial de estados. Acuerdos en `payment_agreements`, `agreement_installments`, `agreement_history` y `agreement_overview`. | Todo se reutiliza por lectura. No se cambian reglas de saldo, abonos, conciliación ni VARK Confirm. |
| Lo que no existía | Notas privadas, origen del abono en la vista, búsqueda sin acentos, segmentación, línea de tiempo unificada. | Migración aditiva `20261205210000_vark_customers_360.sql`. |

## 2. Arquitectura

```text
app/app/clientes/page.tsx              Directorio (RPC customer_directory) y vistas nuevo/editar/eliminar/detalle
components/customers/customer-profile.tsx   Ficha 360 (servidor): encabezado, indicadores, pestañas
components/customers/customer-timeline.tsx  Línea de tiempo (servidor)
components/customers/customer-notes.tsx     Notas (cliente): crear, editar, eliminar con confirmación
lib/domain/customers/profile-rules.ts  Reglas puras: segmentos, filtros, cursor, etiquetas, validación de notas
lib/domain/customers/profile-store.ts  Lecturas server-only (RPC y tablas con la sesión del usuario)
lib/domain/customers/note-actions.ts   Server actions de notas
supabase/migrations/20261205210000_vark_customers_360.sql
tests/sql/vark_customers_360.sql       Suite SQL (datos, deduplicación, paginación, RLS, roles, anon)
tests/customers/vark-customers.test.mjs Reglas puras + prueba HTTP con Auth y JWT reales
```

Navegación: la ficha sigue en `/app/clientes?negocio=…&vista=detalle&cliente=…`. La sección se elige con `seccion=resumen|actividad|adeudos|acuerdos|notas`, los filtros internos con `filtro` y `hoja`, y la línea de tiempo con el cursor `antes` + `clave`. La búsqueda, el filtro (`estado`), el orden (`orden`) y la página del directorio viajan con la ficha, así que «Volver al directorio» regresa al mismo listado.

Las acciones del encabezado reutilizan los flujos existentes: Registrar adeudo (`/app/adeudos?vista=nuevo&cliente=`), Registrar abono (abre el abono si hay un solo adeudo activo; con varios, abre la pestaña Adeudos), Crear acuerdo (`/app/acuerdos?vista=nuevo`), Preparar cobro (`/app/cobros`, con el adeudo precargado si solo hay uno) y Editar cliente.

## 3. Funciones de base de datos

Todas son `SECURITY INVOKER` salvo `customer_note_authors`, tienen `search_path` vacío, `EXECUTE` solo para `authenticated` y filtran por `p_business`. RLS limita cada tabla leída al negocio del usuario, así que un negocio o UUID ajeno devuelve `NULL` o cero filas.

| Función | Devuelve | Fuentes |
| --- | --- | --- |
| `customer_profile(business, client)` | JSON con saldo, originales, abonado, vencidos, activos, parciales, liquidados, próximo vencimiento, último pago, desglose manual / verificado / simulado, solicitudes pendientes, acuerdos y estado. `NULL` si el cliente no es visible. | `debt_balances`, `debt_payment_history`, `agreement_overview`, `agreement_history`, `payment_requests` |
| `customer_timeline(business, client, before, before_key, limit)` | Eventos ordenados por `(occurred_at desc, event_key desc)`, máximo 100 por página. | `customers`, `debt_balances`, `debt_payment_history`, `debt_payments`, `checkout_operations`, `payment_requests`, `payment_agreements`, `agreement_history` |
| `customer_directory(business, search, status, sort, limit, offset)` | Clientes con saldo, vencidos, activos, última actividad, estado y conteo total. | `customers`, `debt_balances`, `debt_payments`, `agreement_history`, `payment_requests` |
| `customer_note_authors(business)` | `user_id` y `full_name` de los integrantes. Nunca correos. Solo responde a miembros. | `business_members`, `profiles` |
| `vark_search_text(text)` | Texto en minúsculas, sin acentos y con espacios normalizados. | — |
| `customer_segment(...)` | Estado comercial. | — |

La vista `debt_payment_history` recibió una columna final `origin` (`manual`, `verified`, `simulation`) derivada de `payment_events.provider` (`pey` → verificado, `local` → simulación). Las columnas y reglas anteriores no cambiaron.

### Línea de tiempo

| Evento | Fuente | Notas |
| --- | --- | --- |
| Cliente registrado | `customers.created_at` | |
| Ficha actualizada | `customers.updated_at` | Solo la última edición. **Limitación:** no hay historial de ediciones anteriores y no se inventa. |
| Adeudo registrado | `debts.created_at` | Origen «Punto de cobro» si existe `checkout_operations` de crédito. |
| Abono / reversión | `debt_payment_history` | Una fila por abono. La evidencia de Verify comparte el `id`, así que el pago verificado no se duplica. Un abono revertido se marca y la reversión aparece como evento propio con su motivo. |
| Adeudo liquidado | Último movimiento de un adeudo con saldo cero | **Limitación:** no existe `settled_at`. Si un adeudo se liquidó, se revirtió y se volvió a liquidar, solo se muestra la liquidación vigente. |
| Solicitud de cobro CoDi | `payment_requests` | Se muestra «Solicitado» con su estado. Nunca cuenta como dinero recibido. |
| Acuerdo creado, reprogramado, cancelado o cumplido | `agreement_history` | Los eventos `payment` y `reversal` del acuerdo se excluyen porque repiten el mismo abono. |

Cada rama aplica el cursor y su propio `limit` antes de unirse, así que una página no lee el historial completo.

### Estado comercial (sin scoring)

Reglas en orden de prioridad, visibles en la ficha:

1. **Con adeudos vencidos**: al menos un adeudo con saldo y vencimiento pasado.
2. **Con saldo pendiente**: saldo por cobrar sin vencidos.
3. **Cliente nuevo**: alta en los últimos 30 días y sin saldo.
4. **Cliente activo**: sin saldo y con movimientos comerciales (adeudos, abonos, acuerdos o solicitudes) en los últimos 90 días.
5. **Sin adeudos pendientes**: el resto.

La etiqueta es solo de consulta. No modifica saldos ni permisos y no calcula riesgo.

## 4. Notas privadas

Tabla `customer_notes(id, business_id, client_id, author_id, content, created_at, updated_at)`.

- FK compuesta `(business_id, client_id)` → `customers`, con `on delete cascade`: si un owner/admin elimina un cliente sin historial financiero, sus notas se eliminan con él.
- `author_id` toma `auth.uid()` por defecto y no tiene `GRANT` de inserción, así que no se puede suplantar.
- Contenido de 1 a 1,000 caracteres con al menos un carácter visible. `updated_at` lo mantiene el trigger existente.
- RLS: leer e insertar como miembro no anónimo; editar y eliminar el autor o un owner/admin. `staff` no puede tocar notas ajenas.
- Las server actions validan sesión, membresía y UUID en el servidor y nunca registran el contenido. Ninguna función de Intelligence lee la tabla (la suite SQL lo comprueba) y las notas no aparecen en comprobantes.

## 5. Rendimiento

Medido en Supabase Local con un negocio ficticio de 2,001 clientes, 6,500 adeudos y 13,000 abonos (transacción revertida):

| Consulta | Tiempo |
| --- | --- |
| `customer_profile` de un cliente con 500 adeudos y 1,000 abonos | 14 ms |
| `customer_timeline`, primera página de 21 | 21 ms |
| `customer_timeline` con cursor | 14 ms |
| `customer_directory` por nombre | 66 ms |
| `customer_directory` filtrado por saldo y ordenado por saldo | 65 ms |
| `customer_directory` con búsqueda | 41 ms |

La ficha hace una sola ronda de lecturas en paralelo (perfil, zona horaria, adeudos activos y la sección abierta). Las pestañas solo consultan su sección. No hay cachés de saldos ni cálculos financieros en el navegador. Los índices existentes (`debts_business_client_idx`, `debt_payments_history_idx`, `payment_requests_client_lookup`, `agreement_history_scope_idx` y la clave única de `payment_agreements`) cubren las uniones; solo se añadieron índices para notas. El directorio calcula los agregados del negocio completo para poder filtrar y ordenar por saldo: con decenas de miles de clientes convendrá una tabla resumen o un índice trigram (`pg_trgm` no está instalado).

La búsqueda se envía al pulsar **Aplicar** o Enter, sin consultas por pulsación, así que no hace falta debounce.

## 6. Preparación para VARK Intelligence

No se implementó ningún agente ni se tocó `lib/ai`, GLM, OpenRouter ni VARK Voice. Herramientas de lectura que podrá usar un sprint posterior, siempre con el negocio activo validado en servidor y la sesión del usuario:

| Herramienta futura | Fuente lista |
| --- | --- |
| `customer.profile` | `customer_profile(business, client)` |
| `customer.balance` | `customer_profile → debts.pending` (o `debt_overview`) |
| `customer.debts` | `debt_balances` filtrada por `client_id` |
| `customer.payments` | `debt_payment_history` con la columna `origin` |
| `customer.agreements` | `agreement_overview` filtrada por `client_id` |
| `customer.history` | `customer_timeline` con cursor |
| `customer.notes` | **No disponible por defecto.** Requiere una política de acceso explícita antes de exponer notas al modelo. |

Todas son de solo lectura y no deben encadenar escrituras. Las escrituras siguen pasando por VARK Confirm.

## 7. Pruebas

- `tests/sql/vark_customers_360.sql`: cliente sin adeudos, con uno, con varios, con abonos parciales, liquidado, con vencidos, con acuerdo, sin actividad reciente y con historial extenso (121 eventos paginados sin repetidos y en orden estricto). Distinción manual / verificado / simulado, solicitud pendiente, reversión, deduplicación de abonos con acuerdo, saldos iguales a `debt_balances`, búsqueda sin acentos, mayúsculas, espacios, dígitos y comodines, filtros y orden. Seguridad: owner, admin y staff; otro negocio; UUID ajeno; inserción en otro negocio; edición sin permiso; sesión anónima de Auth y rol `anon`.
- `tests/customers/vark-customers.test.mjs`: reglas puras y una prueba HTTP con cuentas reales de Supabase Auth local, invitación real de `staff`, idempotencia del abono, RLS de notas y llamadas sin sesión.

Ejecución:

```powershell
docker cp tests/sql/vark_customers_360.sql supabase_db_vark-ai-local:/tmp/t360.sql
```

```powershell
docker exec supabase_db_vark-ai-local psql -U postgres -d postgres -v ON_ERROR_STOP=1 -f /tmp/t360.sql
```

```powershell
node --test tests/customers/vark-customers.test.mjs
```

La prueba HTTP necesita `VARK_TEST_SUPABASE_SERVICE_ROLE_KEY` y `VARK_TEST_SUPABASE_PUBLISHABLE_KEY` de `npx supabase status -o env`. Copia los archivos SQL con `docker cp`: si se envían por tubería desde Windows PowerShell 5.1 los acentos se corrompen.

## 8. Limitaciones y pendientes

- La edición de un cliente conserva solo la última fecha. Un historial de cambios requeriría una tabla de auditoría.
- La liquidación se deriva del último movimiento; no se reconstruyen liquidaciones anteriores a una reversión.
- Las ventas de contado o CoDi sin adeudo (`checkout_operations` de efectivo) no se muestran en la línea de tiempo del cliente. Las solicitudes CoDi sí.
- Las notas muestran las 50 más recientes.
- No se aplicó en Supabase remoto. Antes de hacerlo, revisar el historial de migraciones remoto en solo lectura y pedir autorización.
- Lectores de pantalla reales y dispositivos físicos no se probaron.

Capturas con datos ficticios en [docs/capturas/customers-360](capturas/customers-360/).
