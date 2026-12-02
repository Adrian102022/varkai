# Diseño multiempresa de VARK AI

Propuesta para revisión del proyecto `vark-ai-dev`, referencia `lkaklkvbxgpqwydkxvor`. Supabase CLI 3.4.0 generó la migración base y la incremental. Las dos se validaron primero en memoria y después en el stack Supabase local `vark-ai-local`. La rama `main`, marcada como `PRODUCTION`, queda pendiente de autorización y revisión del esquema existente.

## Relaciones

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "perfil"
    AUTH_USERS ||--o{ BUSINESSES : "creó"
    AUTH_USERS ||--o{ BUSINESS_MEMBERS : "tiene membresías"
    BUSINESSES ||--o{ BUSINESS_MEMBERS : "tiene miembros"
    BUSINESS_MEMBERS ||--o| BUSINESSES : "es owner de referencia"

    AUTH_USERS {
      uuid id PK
    }
    PROFILES {
      uuid id PK, FK
      text full_name
      timestamptz created_at
      timestamptz updated_at
    }
    BUSINESSES {
      uuid id PK
      text name
      uuid created_by FK
      uuid owner_membership_id FK
      timestamptz created_at
      timestamptz updated_at
    }
    BUSINESS_MEMBERS {
      uuid id PK
      uuid business_id FK
      uuid user_id FK
      text role
      uuid owner_membership_id "generado solo para owner"
      timestamptz created_at
    }
```

| Tabla | Propósito e integridad |
| --- | --- |
| `public.profiles` | Un perfil opcional por cuenta de `auth.users`, con nombre y marcas de tiempo. El perfil se puede crear después de confirmar la identidad. PostgreSQL lo elimina en cascada al eliminar su cuenta. |
| `public.businesses` | Identidad y nombre de cada negocio. `created_by` registra quién lo creó y usa `ON DELETE RESTRICT`. `owner_membership_id` identifica un `owner` del mismo negocio y es obligatorio. |
| `public.business_members` | Relación de muchos a muchos entre negocios y usuarios. El par `(business_id, user_id)` es único y el rol debe ser `owner`, `admin` o `staff`. La columna generada `owner_membership_id` toma el valor de `id` únicamente en filas `owner`. La restricción de propietario se comprueba también cuando se borran cuentas o membresías. |

Los nombres admiten de 1 a 120 caracteres con al menos un carácter distinto de espacio en blanco. Las marcas de tiempo usan `timestamptz`. Un trigger de cada tabla con `updated_at` actualiza esa columna con privilegios del invocador. Las claves primarias y la restricción única cubren sus columnas de búsqueda. Hay índices adicionales para `businesses.created_by` y `business_members.user_id`.

## Políticas y permisos

| Tabla | Lectura con `authenticated` | Escritura con `authenticated` |
| --- | --- | --- |
| `profiles` | `id = auth.uid()` | Inserta su propio perfil y cambia solo `full_name`. La política de actualización comprueba el propietario antes y después. |
| `businesses` | Membresía del usuario en el negocio consultado. | `owner` y `admin` pueden cambiar `name`. `USING` y `WITH CHECK` comprueban la pertenencia y el rol. El alta usa `create_business`. |
| `business_members` | `user_id = auth.uid()` | El alta de negocio crea su primera membresía. Las demás escrituras se reservan a procedimientos administrativos. |

La política de negocios consulta las membresías. La política de membresías solo compara `user_id` con `auth.uid()`, de modo que la dependencia no vuelve a `businesses`. Un ID de negocio y el `created_by` no otorgan acceso. Los roles se leen de PostgreSQL. Los datos de `user_metadata` quedan fuera de las decisiones de autorización.

La migración base revoca los permisos por defecto de `PUBLIC`, `anon`, `authenticated` y `service_role`. Las seis políticas y los permisos por columna se conservan. `authenticated` puede insertar `profiles(id, full_name)`, actualizar `profiles.full_name` y, según su rol, actualizar `businesses.name`. Los triggers gestionan `updated_at`. Los permisos del cliente excluyen `DELETE`, la modificación de `created_by` y `owner_membership_id` y las escrituras directas de membresías. `anon` carece de acceso a las tablas. [RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Permisos de la Data API](https://supabase.com/docs/guides/api/securing-your-api)

## Alta atómica y protección del owner

`public.create_business(p_name text)` usa el ID de `auth.uid()` como creador y primer `owner`. Rechaza llamadas sin identidad y sesiones de Auth con `is_anonymous`. Quita espacios exteriores del nombre y exige de 1 a 120 caracteres, con al menos uno que no sea espacio en blanco. Inserta el negocio y su membresía en la misma transacción y devuelve solo el UUID del negocio. Un error en cualquiera de las inserciones revierte toda el alta.

La RPC es la única función `SECURITY DEFINER` del núcleo. Su propietario de migración puede insertar en las dos tablas y `authenticated` recibe solo `EXECUTE` sobre `create_business(text)`. `PUBLIC`, `anon` y `service_role` quedan sin ejecución directa. El `search_path` está vacío. La función califica los esquemas, usa el rol fijo `owner` y no acepta identidad ni rol como entrada. La configuración de inicio anónimo de la instancia real sigue pendiente de revisión. [Seguridad de funciones de Supabase](https://supabase.com/docs/guides/database/functions#secure-a-database-function) · [Inicio anónimo en Supabase](https://supabase.com/docs/guides/auth/auth-anonymous)

La clave foránea diferida de `businesses(id, owner_membership_id)` exige al confirmar una membresía `owner` del mismo negocio. Una restricción única sobre `(business_id, owner_membership_id)` de `business_members` da soporte a la referencia. Este diseño conserva un propietario de referencia aunque haya varios y evita un trigger con privilegios elevados. Las políticas de acceso siguen usando las membresías, no la referencia al propietario. [Acciones referenciales de PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-FK)

| Operación | Comportamiento |
| --- | --- |
| Borrar o degradar al propietario de referencia | `NO ACTION` diferido rechaza el cambio al confirmar si el negocio sigue apuntando a esa membresía. Un `staff` o `admin` y una membresía de otro negocio son referencias inválidas. |
| Borrar cuenta | `created_by` conserva `RESTRICT` para las cuentas creadoras. Las demás bajas usan `CASCADE` para perfiles y membresías. Si desaparece la membresía de referencia, la clave foránea revierte la baja. |
| Borrar negocio | Es una operación administrativa. `CASCADE` elimina las membresías y desaparece la fila que exigía al propietario de referencia. |
| Transferir propiedad | Se gestiona administrativamente en una transacción. Se verifica al usuario de destino, se bloquea la fila del negocio, se confirma o asigna al nuevo `owner`, se actualiza la referencia y después se retira o degrada al anterior si corresponde. La autoría se mantiene. |

El `NOT NULL` del propietario evita que `SET NULL` deje un negocio sin dueño. La baja de un creador requiere una decisión separada sobre retención y autoría, incluso después de una transferencia. El MVP carece de endpoints de invitación, incorporación de miembros, cambios de roles, transferencia y eliminación. Estas operaciones quedan reservadas a un operador autorizado con acceso administrativo fuera de los permisos de la API de usuario.

## Incorporación y negocio activo

`/app` comprueba `getUser()` y lee en servidor las membresías del usuario con el cliente de su sesión. Sin membresías redirige a `/configurar-negocio`. Si tiene varias, muestra el selector de negocios y utiliza `/app?negocio=<id>` para identificar el elegido. Al abrir `/app` sin selección, muestra el negocio de la membresía más antigua. El UUID de la URL se compara con la lista obtenida bajo RLS y un UUID ajeno devuelve `404`. La identidad mostrada corresponde a la cuenta de la sesión y su rol en el negocio activo. El nombre se toma del perfil propio si existe o del correo verificado.

La acción de servidor vuelve a validar la identidad y normaliza el nombre antes de llamar a `create_business(p_name text)`. La migración `20261128043130` serializa las altas del mismo usuario con un bloqueo transaccional. Si la solicitud incluye `x-vark-onboarding: first-business`, la función comprueba la primera membresía después de tomar el bloqueo y devuelve `PT409` si ya existe una. Así un formulario reenviado, incluso desde otra pestaña, abre el espacio existente. La cabecera solo limita una llamada ya autorizada. Las llamadas habituales conservan la posibilidad de crear otro negocio y la asignación de `owner` sigue siendo atómica. [Cabeceras de la transacción en PostgREST](https://docs.postgrest.org/en/stable/references/transactions.html) · [Bloqueos de PostgreSQL](https://www.postgresql.org/docs/17/explicit-locking.html#ADVISORY-LOCKS)

## Directorio de clientes

`public.customers` pertenece a `public.businesses` por `business_id` obligatorio. Cada ficha guarda un UUID, nombre, contacto opcional y marcas de creación y edición. La aplicación normaliza los espacios y convierte el contacto en blanco a `NULL`. PostgreSQL valida el formato y la longitud. El nombre admite duplicados. La tabla guarda datos de contacto y fechas.

El índice `(business_id, name, id)` acota y ordena el listado por negocio y mantiene un desempate estable entre nombres iguales. La búsqueda por subcadena ignora mayúsculas y trata los caracteres introducidos como literales. Se evalúa sobre el negocio activo y se pagina en grupos de 24 fichas. El trigger existente actualiza `updated_at`.

| Operación | Owner | Admin | Staff |
| --- | --- | --- | --- |
| Consultar y buscar | Sí | Sí | Sí |
| Registrar | Sí | Sí | Sí |
| Editar nombre o contacto | Sí | Sí | Sí |
| Eliminar con confirmación | Sí | Sí | No |

Cuatro políticas RLS consultan `business_members` para aplicar la matriz. Los roles de la API reciben permisos explícitos. `authenticated` puede indicar `business_id` al crear una ficha, sujeto a RLS. En edición solo puede cambiar `name` y `contact`. `anon` y `service_role` carecen de acceso directo a la tabla. La acción de servidor usa la sesión del usuario y vuelve a comprobar membresía y rol. Una ficha se identifica en consultas y escrituras por negocio y UUID. La política de membresías conserva su lógica y la nueva tabla carece de funciones con privilegios elevados.

La FK de clientes a negocios usa `ON DELETE RESTRICT`. Para futuros registros históricos, las tablas dependientes deben usar una referencia con `ON DELETE RESTRICT` a la ficha, con integridad por negocio. La baja explícita informa si PostgreSQL devuelve `23503` y conserva los registros vinculados. La suite SQL prueba este caso con una referencia temporal dentro de una transacción revertida. [Restricciones de PostgreSQL](https://www.postgresql.org/docs/17/ddl-constraints.html#DDL-CONSTRAINTS-FK)

## Adeudos, abonos y saldos

`debts` guarda el negocio, cliente, creador, concepto, descripción opcional, importe original, vencimiento y fechas de auditoría. `debt_payments` conserva el negocio, adeudo, autor, importe, método, referencia, notas y fecha de cada abono. La FK compuesta `(business_id, client_id)` mantiene el cliente en el mismo negocio. La FK `(business_id, debt_id)` aplica la misma regla a los abonos. Las relaciones financieras y de autoría usan `ON DELETE RESTRICT`. Un cliente con adeudos queda protegido contra eliminación.

Los importes se guardan como `numeric` en MXN. Las restricciones exigen importes positivos de hasta 999,999,999,999.99 con dos decimales como máximo. La interfaz lee los importes como texto y usa `BigInt` para su parte entera al formatear. `debt_balances` resta la suma de abonos al importe original y aplica los estados en este orden: pagado si queda cero, vencido si queda saldo después del vencimiento en Ciudad de México, parcial si hubo abonos, y pendiente para el resto. `debt_overview` agrega las cuentas con saldo, los vencidos, los pagados y el saldo total. La vista y los indicadores respetan RLS por la identidad de la sesión.

| Operación | Owner | Admin | Staff |
| --- | --- | --- | --- |
| Consultar adeudos, historial e indicadores propios | Sí | Sí | Sí |
| Crear un adeudo del negocio | Sí | Sí | Sí |
| Registrar un abono mediante la RPC | Sí | Sí | Sí |
| Modificar o eliminar un adeudo o abono | No | No | No |

RLS autoriza lectura de ambas tablas por membresía y alta de adeudos para un cliente visible del mismo negocio. El creador se toma de `auth.uid()`. La Data API puede insertar solo las columnas de negocio, cliente, concepto, descripción, importe y vencimiento del adeudo. El historial carece de permisos de escritura directa y las dos tablas carecen de permisos de actualización y baja para las cuentas de la API.

`register_debt_payment` justifica `SECURITY DEFINER` porque concentra la escritura del historial y el bloqueo de filas. Tiene `search_path` vacío y ejecución limitada a `authenticated`. Verifica identidad, rol y negocio, bloquea la membresía para conservar la autorización durante la operación y bloquea el adeudo antes de calcular el saldo. La inserción y la actualización de la fecha del adeudo confirman juntas. La clave de solicitud devuelve el mismo UUID para el mismo abono y rechaza su reutilización con datos distintos. Se rechazan sobrepagos y nuevos abonos sobre saldos liquidados. Un eventual ajuste financiero requiere un mecanismo de reversión auditable.

## Diseño de autenticación para App Router

| Flujo | Comportamiento propuesto |
| --- | --- |
| Registro | `/registro` valida correo y contraseña en el servidor y llama a `signUp`. El enlace de confirmación usa el `token_hash` y `verifyOtp({ type: 'email', token_hash })`. Después de confirmar, `getUser()` verifica la cuenta y el usuario puede crear su propio perfil. |
| Inicio de sesión | `/iniciar-sesion` llama a `signInWithPassword` desde el servidor y verifica el usuario antes de redirigir a una ruta interna. Una cuenta sin membresías puede iniciar el alta con `create_business`. |
| Cierre de sesión | Una acción de servidor por `POST` llama a `signOut` con alcance `local`, actualiza las cookies y redirige al inicio público. |
| Recuperación | `/recuperar-contrasena` llama a `resetPasswordForEmail` y muestra el mismo mensaje para correos existentes y desconocidos. La confirmación de recuperación valida `token_hash` con `verifyOtp({ type: 'recovery', token_hash })` y redirige a `/actualizar-contrasena`. Esa ruta verifica `getUser()` y usa `updateUser` para guardar la nueva contraseña. |
| Rutas privadas | Cada consulta o modificación privada valida `getUser()` con el cliente de servidor ya disponible. Si falta el usuario, la sesión es anónima o hay error de validación, se bloquea el acceso. Los handlers también hacen la comprobación al inicio de cada petición. |

`getUser()` consulta el servidor de Auth. El proxy refresca las cookies de sesión y las rutas privadas y acciones comprueban la identidad antes de usarla. RLS vuelve a comprobar la pertenencia en cada consulta. Los enlaces de confirmación tienen destinos internos fijos y usan la lista autorizada de URLs en Supabase Auth. [Supabase Auth con contraseña](https://supabase.com/docs/guides/auth/passwords) · [Referencia de getUser](https://supabase.com/docs/reference/javascript/auth-getuser) · [Guía de Next.js para proteger rutas y acciones](https://nextjs.org/docs/app/guides/authentication)

El Prompt 011 verificó confirmación, cierre y recuperación con cuentas ficticias en Supabase Local y Mailpit. La configuración y validación del envío en un entorno alojado quedan pendientes de autorización.

## Migración y pruebas

- [Migración base](../supabase/migrations/20261128002908_multiempresa_rls.sql). Contiene las tablas, sus restricciones, los permisos y seis políticas RLS. Se conserva porque ya se había ejecutado en las pruebas en memoria del Prompt 003.
- [Migración incremental](../supabase/migrations/20261128004648_alta_negocio_y_proteccion_owner.sql). Añade la RPC y la clave foránea diferida. Para negocios existentes, elige una membresía `owner`. Si el creador es uno de ellos se prefiere esa membresía, en otro caso se usa la más antigua y su UUID desempata. Si un negocio carece de `owner`, toda la migración se revierte y requiere revisión de ese registro.
- [Migración de alta inicial](../supabase/migrations/20261128043130_alta_inicial_idempotente.sql). Mantiene la firma y los privilegios de la RPC y serializa el registro del primer negocio desde el onboarding.
- [Migración de clientes](../supabase/migrations/20261128045223_clientes_multiempresa.sql). Agrega el directorio, sus cuatro políticas y los permisos por operación y columna. [Pruebas SQL de clientes](../tests/sql/clientes_aislamiento.sql) y [pruebas HTTP con JWT locales](../tests/supabase/local-auth.mjs).
- [Migración de adeudos y abonos](../supabase/migrations/20261128051730_adeudos_abonos.sql). Agrega las relaciones financieras, la vista de saldos, los indicadores y el registro atómico de abonos. [Pruebas SQL de adeudos](../tests/sql/adeudos_integridad.sql).
- [Pruebas de aislamiento](../tests/sql/multiempresa_aislamiento.sql). Conservan las comprobaciones de A, B y C y agregan alta, rechazo de identidades y roles ajenos, fallo de la segunda inserción, columnas restringidas, eliminación y transferencia. La suite hace `ROLLBACK` al final.

En el Prompt 005, ambas migraciones y los nueve grupos de la suite pasaron en PostgreSQL 19.0 en memoria mediante PGlite 0.6.1. Se verificaron los `GRANT` de la RPC, la migración con datos existentes, el rechazo en `COMMIT` al borrar un propietario de referencia y la reversión del DDL cuando un negocio previo carece de `owner`. El entorno simuló Auth y los JWT. `npm run lint` y `npm run build` pasaron en ese hito.

En un stack local desechable de Supabase con ambas migraciones aplicadas, la suite se puede ejecutar por `psql`. Este ejemplo usa la dirección y el puerto por defecto del stack local.

```powershell
psql -X --set=ON_ERROR_STOP=1 --host=127.0.0.1 --port=54322 --username=postgres --dbname=postgres --file=tests/sql/multiempresa_aislamiento.sql
```

Antes de autorizar cambios en `main`, comprobar en solo lectura el historial y esquema, el propietario de las tablas y de la futura función, los permisos efectivos, la existencia de negocios previos sin `owner` y la versión de PostgreSQL del proyecto. El relleno de las referencias existentes escribe en `businesses`, por lo que se debe considerar su efecto sobre `updated_at` y los bloqueos de las tablas.

## Validación en Supabase local

Docker Desktop 4.98.0 con motor Linux 29.9.2 levantó PostgreSQL 17.12, Auth v2.198.0, PostgREST v16.6, Kong, Studio, Postgres Meta y Mailpit. La CLI 3.4.0 generó [la configuración JSONC](../supabase/config.jsonc) del proyecto `vark-ai-local`. La API, PostgreSQL, Studio y Mailpit reportaron direcciones en `127.0.0.1` en los puertos 54321 a 54324. [Formato de configuración de la CLI](https://supabase.com/docs/guides/local-development/cli/config-formats)

La inicialización aplicó `20261128002908` y `20261128004648`. El historial local confirmó ambas versiones. La consulta al catálogo verificó las tres tablas, las seis políticas, las claves foráneas e índices, la firma y seguridad de `create_business` y los permisos efectivos, incluidos los de columna. La suite SQL pasó en PostgreSQL 17.12 con roles y claims fijados por la propia suite. Incluyó el rechazo de borrado y degradación del `owner` de referencia, el `RESTRICT` sobre la cuenta creadora y los efectos de `CASCADE`. Las filas de esa suite se revirtieron.

La [prueba HTTP](../tests/supabase/local-auth.mjs) registró dos cuentas ficticias (ejecución `3b343855`), inició sesión y verificó los JWT emitidos por Auth local mediante `getUser()`. Cada cuenta creó su perfil y negocio por la Data API y recibió una membresía `owner`. PostgREST devolvió listas vacías para las lecturas y escrituras cruzadas por ID. B volvió a leer su negocio y perfil y confirmó que conservaban sus valores. La API rechazó escrituras directas de roles y membresías, el cambio de referencia y el borrado del último `owner`, el alta con parámetros de identidad o rol ajenos y el acceso anónimo. Los dos perfiles y negocios ficticios de la prueba HTTP quedaron en el volumen local.

La prueba HTTP acepta únicamente una URL base en `127.0.0.1` y toma la Publishable Key de variables de proceso. En una sesión PowerShell dedicada, con el stack local activo, se reproduce así. El valor se mantiene en el proceso.

```powershell
$varkStatus = ((npm.cmd exec --yes --package=supabase@3.4.0 -- supabase status -o json) -join "`n") | ConvertFrom-Json
$env:VARK_TEST_SUPABASE_URL = $varkStatus.API_URL
$env:VARK_TEST_SUPABASE_PUBLISHABLE_KEY = $varkStatus.PUBLISHABLE_KEY
node tests/supabase/local-auth.mjs
```

Dos arranques conservaron publicaciones comodín de Docker, incluso al solicitar una red con `com.docker.network.bridge.host_binding_ipv4=127.0.0.1`. Se detuvo solo `vark-ai-local` con conservación del volumen `supabase_db_vark-ai-local`. Se verificó el hash de `.env.local` al cierre. [Aislamiento del entorno local](https://supabase.com/docs/guides/local-development)

Con **Localhost by default** de Docker Desktop, los Prompts 008 y 009 publicaron únicamente en loopback. El Prompt 008 detuvo el stack porque el criterio vigente exigía solo IPv4. El Prompt 009 aceptó `127.0.0.1` y `::1`, reinició desde el respaldo del volumen y confirmó los cinco puertos (54321 a 54324 y 54327) solo en esas direcciones, sin `0.0.0.0`, `::` ni interfaces externas en Docker ni en Windows. Repitió la prueba HTTP con JWT reales (ejecución `d105ad1a`, código `0`): los datos ficticios del Prompt 006 persistieron y las nuevas cuentas confirmaron alta con primer `owner`, aislamiento de lecturas y escrituras, protección de roles y del último `owner`, y denegación anónima. El historial local conserva las dos migraciones y el catálogo las tres tablas con sus seis políticas. El stack quedó en ejecución.

## Punto de cobro universal

Cada fila de `checkout_operations` pertenece a un negocio, tiene uno o más conceptos en `checkout_items` y puede tener una recepción en `checkout_payments`. Los vínculos a cliente, adeudo, conceptos y recepción usan claves que incluyen `business_id`. Un fiado enlaza un solo adeudo y su estado consulta el saldo existente. El efectivo registra una recepción manual independiente. Los integrantes del negocio pueden leer mediante RLS, y las escrituras se validan y confirman en una sola transacción. [Arquitectura y modalidades](VARK_CHECKOUT.md)

## VARK Verify

La octava migración añade `payment_requests`, `payment_events` y `payment_request_history`. Cada solicitud puede apuntar a una operación de venta, un adeudo o ambos, con asignaciones exactas. Las FK compuestas y RLS conservan el ámbito de negocio. La evidencia con referencia desconocida queda sin negocio asignado y solo puede leerse desde el backend. [Arquitectura de pagos](PAYMENT_ARCHITECTURE.md) · [Seguridad](PAYMENT_SECURITY.md)

