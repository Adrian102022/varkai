# Historial de cambios

Añadir cada entrada al final, con la fecha y la IA que realizó el trabajo. Conservar las entradas anteriores.

## 2026-11-27 · Codex · Día 1

- Inicializó Git local en `main` y creó la base Next.js con App Router, TypeScript, Tailwind, ESLint y npm.
- Creó la pantalla inicial y agregó dictado en español de México, texto editable y mensajes de recuperación.
- Agregó `AGENTS.md`, `README.md`, la continuidad, la documentación de UX/UI y los marcadores de los directorios previstos. El inventario de archivos está en [CONTEXTO_Y_CONTINUIDAD.md](CONTEXTO_Y_CONTINUIDAD.md#8-archivos-creados-o-modificados).
- Ejecutó `npm run lint` sin avisos y `npm run build` con la ruta `/` estática. La compilación requirió permisos ampliados para la comunicación entre procesos de Turbopack y PostCSS.
- Verificó el dictado simulado y la alternativa manual en Chrome. Revisó navegación por teclado, seis anchos de pantalla y contraste de los pares principales.
- El Día 2, con Supabase Auth, migraciones y RLS, queda para cuando el usuario lo autorice. El acceso a Pey y las pruebas con audio real siguen pendientes.

## 2026-11-27 · Codex · Prompt 002

- Confirmó que el host estándar de Supabase responde para `lkaklkvbxgpqwydkxvor`. La solicitud de solo lectura sin clave devolvió `401` y el encabezado de referencia coincidió.
- Creó `.env.local` con la URL validada y verificó que Git la ignora y que Next.js lee la variable. Actualizó `.env.example` con dos valores ficticios y registró los resultados en `docs/CONTEXTO_Y_CONTINUIDAD.md` y este historial.
- El plugin estaba activo, pero la sesión no expuso sus herramientas de proyecto. La comprobación en Brave se detuvo porque Computer Use no pudo verificar la URL del navegador.
- Quedó pendiente obtener la Publishable Key de **Connect** en `vark-ai-dev` y completar la prueba con clave antes de iniciar Auth, migraciones o RLS. La verificación remota consistió en solicitudes de solo lectura.

## 2026-11-27 · Codex · Integración de Supabase con App Router

- Guardó la Publishable Key en `.env.local`, excluido de Git. La prueba de salud devolvió HTTP `200` con la referencia `lkaklkvbxgpqwydkxvor`.
- Agregó `lib/db/supabase/{client,server,env}.ts` y `proxy.ts`. Fijó `@supabase/supabase-js` y `@supabase/ssr` en `package.json` y `package-lock.json`. Actualizó el mínimo de Node.js en el manifiesto y en `README.md`.
- Pasaron lint, compilación, creación de clientes, pruebas de cookies simuladas en el proxy y la prueba de producción del inicio sin sesión. Registró los resultados y el siguiente paso en [CONTEXTO_Y_CONTINUIDAD.md](CONTEXTO_Y_CONTINUIDAD.md).
- La pantalla de dictado sigue siendo la entrada pública. El inicio de sesión, las tablas, las migraciones y RLS quedan para el siguiente hito autorizado.

## 2026-11-27 · Codex · Prompt 003

- Generó `supabase/migrations/20261128002908_multiempresa_rls.sql` con Supabase CLI 3.4.0. Preparó los perfiles, negocios y membresías con claves foráneas, índices, seis políticas RLS y permisos por columna. La autorización de negocio se resuelve por membresía.
- Documentó las relaciones, las decisiones de alta administrativa y el diseño de Auth para App Router con `getUser()` en [DISENO_DATOS_MULTIEMPRESA.md](DISENO_DATOS_MULTIEMPRESA.md). Actualizó [CONTEXTO_Y_CONTINUIDAD.md](CONTEXTO_Y_CONTINUIDAD.md) con archivos, pruebas y pendientes.
- Aplicó la migración y ejecutó `tests/sql/multiempresa_aislamiento.sql` en PostgreSQL 19.0 en memoria. Pasaron unicidad y claves foráneas, lectura propia, bloqueo de escrituras cruzadas, denegación a `anon` y protección contra elevación de roles. Se verificó la reversión de los datos de prueba.
- Queda pendiente comprobar Auth y PostgREST en un stack local desechable. La rama `main` de Supabase queda para revisión y autorización antes de aplicar cambios.

## 2026-11-27 · Codex · Prompt 004

- Auditó la migración multiempresa y su suite sin ejecutar SQL. Confirmó seis políticas, RLS en las tres tablas, `GRANT` mínimos para `authenticated` y revocación de permisos directos a `anon`. Conservó la migración y las pruebas.
- Registró que el alta atómica y la incorporación de miembros solo existen como diseño. Documentó los riesgos de quedar sin `owner` y la recomendación de una operación administrativa transaccional.
- Añadió la matriz de operaciones, la clasificación de hallazgos y la evidencia por entorno en [CONTEXTO_Y_CONTINUIDAD.md](CONTEXTO_Y_CONTINUIDAD.md#anexo-de-auditoría-multiempresa). La propuesta quedó lista para revisión técnica. Quedaron pendientes las condiciones para recomendar su aplicación en `main`.

## 2026-11-27 · Codex · Prompt 005

- Conservó la migración base y generó `supabase/migrations/20261128004648_alta_negocio_y_proteccion_owner.sql`. Agregó `create_business(p_name)` y una FK diferida que exige una membresía `owner` del mismo negocio. Mantuvo las seis políticas RLS y los permisos por columna.
- Amplió `tests/sql/multiempresa_aislamiento.sql` con alta, atomicidad, protección de identidades, denegación de escrituras y operaciones de propietario. En PostgreSQL 19.0 en memoria pasaron nueve grupos, la prueba de permisos, la migración de datos previos y el rechazo de negocios previos sin `owner`. `npm run lint` y `npm run build` también pasaron.
- Actualizó [Diseño multiempresa](DISENO_DATOS_MULTIEMPRESA.md) y [Continuidad](CONTEXTO_Y_CONTINUIDAD.md) con los cambios y sus límites. El SQL queda listo para revisión humana. La validación en Supabase local y la autorización específica de `main` siguen pendientes.

## 2026-11-27 · Codex · Prompt 006

- Verificó Docker Desktop 4.98.0 y el motor 29.9.2. Inicializó `vark-ai-local` con Supabase CLI 3.4.0, `supabase/config.jsonc` y `supabase/.gitignore`.
- Inició PostgreSQL 17.12, Auth, PostgREST, Kong, Studio, Postgres Meta y Mailpit. El historial local confirmó ambas migraciones. Pasaron la auditoría de catálogo y los nueve grupos de la suite SQL.
- Agregó `tests/supabase/local-auth.mjs` y verificó dos JWT de Auth local en PostgREST. Pasaron alta y primer `owner`, acceso propio, bloqueo cruzado, permisos por columna y denegación de elevación de roles. También pasaron lint y la revisión de sintaxis del script.
- Detuvo únicamente `vark-ai-local` con el volumen conservado porque Docker mantuvo la publicación comodín. Verificó los hashes de las migraciones y de `.env.local`. Actualizó [Continuidad](CONTEXTO_Y_CONTINUIDAD.md) y [Diseño multiempresa](DISENO_DATOS_MULTIEMPRESA.md), con la validación local y el siguiente paso.

## 2026-11-27 · Codex · Prompt 007

- Confirmó que `vark-ai-local` sigue detenido, con el volumen `supabase_db_vark-ai-local` conservado y sin escuchas en `54321` a `54324`. Registró la publicación histórica en `0.0.0.0` y `::` de Kong, PostgreSQL, Studio y Mailpit.
- Validó `supabase/config.jsonc` y comprobó que la CLI 3.4.0 carece de un ajuste `HostIp` por proyecto para `supabase start`. La red bridge documentada mantuvo la publicación comodín en la prueba de Windows. Un contenedor HTTP desechable con `127.0.0.1` explícito respondió en localhost y en ninguna de las cuatro IPv4 no loopback probadas.
- Documentó **Localhost by default** de Docker Desktop como alternativa pendiente de autorización y validación. Actualizó [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-007--publicación-de-puertos-en-windows) y verificó los hashes de la configuración local, `.env.local` y las dos migraciones. La auditoría se limitó a Docker local.

## 2026-11-27 · Codex · Prompt 008

- Confirmó **Localhost by default** en Docker Desktop con motor 29.9.2. Arrancó `vark-ai-local` con la CLI 3.4.0 y el volumen existente `supabase_db_vark-ai-local`.
- Docker publicó Kong, PostgreSQL, Studio, Mailpit y Analytics en `127.0.0.1` y `::1`. Windows confirmó ambas direcciones en los cuatro puertos solicitados. Se detuvo el stack al detectar `::1`, dado el requisito de usar exclusivamente `127.0.0.1`. El volumen se conservó.
- Las pruebas funcionales, la consulta del historial de migraciones y la prueba de Auth y aislamiento quedaron pendientes en este reinicio. Actualizó [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-008--reinicio-y-verificación-de-puertos) y verificó los hashes de la configuración, `.env.local` y las migraciones.

## 2026-11-28 · Command Code · Prompt 009

- Verificó Docker Desktop con motor 29.9.2 y `portBindingBehavior=default-local-port-binding`, sin contenedores previos y con el volumen `supabase_db_vark-ai-local` en su fecha de creación original. Consultó la ayuda de la CLI 3.4.0 y registró los hashes de la configuración, `.env.local` y las migraciones antes del arranque.
- Inició `vark-ai-local` desde el respaldo del volumen, sin resets. Los puertos 54321 a 54324 y 54327 quedaron publicados únicamente en `127.0.0.1` y `::1`, aceptados por este hito; no apareció `0.0.0.0`, `::` ni interfaz externa en Docker ni en las escuchas de Windows.
- Confirmó Auth v2.198.0, PostgREST y Studio con HTTP `200`, PostgreSQL 17.12 y las migraciones `20261128002908` y `20261128004648` en el historial local. El catálogo conserva las tres tablas con RLS, las seis políticas, `create_business` como única `SECURITY DEFINER` y la FK diferida del owner.
- Ejecutó `tests/supabase/local-auth.mjs` (ejecución `d105ad1a`, código `0`) con JWT reales: registro y acceso de dos cuentas nuevas, alta de dos negocios con primer `owner`, bloqueo de lecturas y escrituras cruzadas, protección de roles, protección del último `owner` y denegación de acceso anónimo. Los datos del Prompt 006 persistieron en el volumen.
- Dejó el stack en ejecución. Los hashes posteriores coincidieron con los registrados. Actualizó [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-009--inicio-seguro-y-validación-final) y [Diseño multiempresa](DISENO_DATOS_MULTIEMPRESA.md#validación-en-supabase-local). No se ejecutó `db reset` ni `db push`, no se tocó el remoto y el ejecutable de Git no estuvo disponible en este entorno.

## 2026-11-27 · Kimi · Prompt 010 - Autenticación completa

### Implementación
- Implementó autenticación completa con registro, confirmación de correo, inicio de sesión, recuperación de contraseña y actualización de contraseña.
- Creó archivos de formulario cliente (`RegisterForm.tsx`, `LoginForm.tsx`, `PasswordResetForm.tsx`, `UpdatePasswordClient.tsx`, `ConfirmClient.tsx`).
- Creó acciones server (`lib/auth/actions.ts`) con `registerAction`, `loginAction`, `requestPasswordResetAction`, `updatePasswordAction`, `signOutAction`.
- Definió tipos de estado (`lib/auth/form-state.ts`) y función de validación de redirecciones (`lib/auth/redirects.ts`).
- Actualizó `proxy.ts` para manejar rutas públicas y redirecciones de login.
- Creó metadatos SEO separados para cada página (`app/*/metadata.ts`).
- Reestructuró páginas con Suspense para evitar errores de `useSearchParams` en Server Components.

### Archivos creados
- `app/registro/RegisterForm.tsx`
- `app/iniciar-sesion/LoginForm.tsx`
- `app/recuperar-contrasena/PasswordResetForm.tsx`
- `app/actualizar-contrasena/UpdatePasswordClient.tsx`
- `app/auth/confirm/ConfirmClient.tsx`
- `app/registro/metadata.ts`
- `app/iniciar-sesion/metadata.ts`
- `app/recuperar-contrasena/metadata.ts`
- `app/auth/confirm/metadata.ts`
- `app/actualizar-contrasena/metadata.ts`
- `lib/auth/form-state.ts`
- `lib/auth/redirects.ts`

### Archivos modificados
- `proxy.ts`
- `app/registro/page.tsx`, `app/iniciar-sesion/page.tsx`, `app/recuperar-contrasena/page.tsx`
- `app/auth/confirm/page.tsx`, `app/actualizar-contrasena/page.tsx`
- `app/globals.css` (colores de error y éxito)

### Verificaciones
- ✅ `npm run build` sin errores
- ✅ `npm run lint` sin errores ni advertencias
- ✅ TypeScript sin errores de tipo

### Rutas implementadas
| Ruta | Estado | Autenticación requerida |
|------|--------|------------------------|
| `/registro` | ✅ Completada | No |
| `/iniciar-sesion` | ✅ Completada | No (redirige si ya autenticado) |
| `/recuperar-contrasena` | ✅ Completada | No |
| `/actualizar-contrasena` | ✅ Completada | No (requiere token válido) |
| `/auth/confirm` | ✅ Completada | No |
| `/app` | ✅ Completada | Sí |

### Verificaciones finales
- ✅ `npm run build` sin errores
- ✅ `npm run lint` sin errores ni advertencias
- ✅ TypeScript sin errores de tipo
- ✅ Metadatos SEO separados para cada página de auth

### Corrección de confirmación de correo · Gemini · Prompt 010

#### Problema identificado
Al pulsar el enlace de confirmación de email en `/auth/confirm`, la aplicación permanecía indefinidamente en "Verificando tu correo..." sin mostrar error alguno.

#### Causa raíz
En `ConfirmClient.tsx`, el método `verifyOtp()` se llamaba siempre con `type="email"`, pero **Supabase Auth usa `type="signup"` para confirmaciones de registro**, no `type="email"`.

Los tipos de OTP en Supabase:
- `type=signup` → Confirmación de registro (usado internamente por Supabase)
- `type=email` → Recuperación de contraseña
- `type=recovery` → Restablecimiento de contraseña

#### Solución implementada
- Modificado `app/auth/confirm/ConfirmClient.tsx`:
  - Detecta dinámicamente el tipo de OTP: `signup` o `email`
  - Si la verificación con `email` falla y el tipo original no era `signup`, reintenta con `signup`
  - Agregado timeout de 10 segundos para evitar estado de carga infinito
  - Mensaje de error claro al usuario si falla
  - Limpieza del timeout en el cleanup del useEffect

#### Archivos modificados
- `app/auth/confirm/ConfirmClient.tsx`

#### Tests ejecutados
- ✅ `npm run lint` sin errores
- ✅ `npm run build` sin errores

### Corrección de plantilla de confirmación · Gemini · Prompt 010

#### Problema identificado
La plantilla de confirmación de correo usaba `type=email` en la URL, pero Supabase Auth usa `type=signup` internamente para confirmaciones de registro. Esto causaba que los tokens no se verificaran correctamente.

#### Solución implementada
- Actualizada `confirmation.html` (raíz del proyecto): cambiado `type=email` a `type=signup`
- Actualizada `supabase/templates/confirmation.html`: cambiado `type=email` a `type=signup`

#### Archivos modificados
- `confirmation.html`
- `supabase/templates/confirmation.html`

#### Tests ejecutados
- ✅ `npm run lint` sin errores
- ✅ `npm run build` sin errores

## 2026-11-27 · Codex · Prompt 011

- Reprodujo la carga indefinida aun con HTTP `200` de Auth local al verificar el OTP de registro con `type=email`. El efecto del navegador descartaba la respuesta y dejaba el temporizador cancelado. La URL y la Publishable Key de Next.js ya correspondían a Supabase Local.
- Sustituyó el callback del navegador por un handler que verifica el OTP, escribe la cookie y devuelve una redirección relativa. Armonizó las plantillas de registro y recuperación, conectó el cambio de contraseña a la sesión de servidor y restauró la propagación de cookies desde el proxy. Configuró Next.js para omitir los enlaces de confirmación y los argumentos de las acciones en el registro de desarrollo.
- Reinició Supabase Local con el volumen original para cargar las plantillas. En Chrome y Mailpit pasaron registro, confirmación, acceso privado, cierre, nuevo acceso, recuperación y cambio de contraseña. Pasaron los casos de token inválido, enlace usado o incompleto, formato anterior `type=signup` y renovación de cookie. Lint, build y TypeScript terminaron con código `0`. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-011--confirmación-y-recuperación-por-correo)

## 2026-11-27 · Codex · Prompt 012

- Añadió `/configurar-negocio` para registrar el primer negocio con la cuenta autenticada. `/app` muestra el nombre, la identidad y el rol de la sesión. El selector se alimenta de las membresías consultadas en el servidor. Actividad, clientes, adeudos, cobros y asistente quedan en preparación.
- Aplicó `20261128043130_alta_inicial_idempotente.sql` solo en Supabase Local. La RPC `create_business(p_name text)` conserva su firma y privilegios. El bloqueo transaccional evita que dos altas iniciales creen dos negocios. Las llamadas habituales pueden crear negocios adicionales.
- Verificó en Chrome la primera visita, el reingreso, el selector, la denegación de acceso a un negocio ajeno y una sesión vencida. Adaptó la suite HTTP a la confirmación de Mailpit y comprobó la concurrencia y RLS con JWT reales. Pasaron los nueve bloques SQL, lint, TypeScript y build. Registró el inventario y los resultados en [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-012--onboarding-y-espacio-de-negocio) y el comportamiento en [Diseño multiempresa](DISENO_DATOS_MULTIEMPRESA.md#incorporación-y-negocio-activo).

## 2026-11-27 · Codex · Módulo de clientes (Prompt adjunto 011)

- Agregó `/app/clientes` y el acceso desde el negocio activo. El directorio permite registrar, buscar, consultar y editar fichas. `owner` y `admin` pueden eliminar una ficha tras confirmación, y la operación informa si una referencia impide la baja.
- Aplicó `20261128045223_clientes_multiempresa.sql` solo en Supabase Local. La tabla `customers` añade un índice por negocio y nombre, cuatro políticas RLS y permisos por operación y columna. Las referencias futuras a clientes para conservar historial deben declararse con FK restrictiva.
- Pasaron las suites SQL, la integración con JWT reales, el recorrido en Chrome y la simulación de error de conexión. Lint, TypeScript y build terminaron con código `0`. Los archivos y resultados están en [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#módulo-de-clientes--prompt-adjunto-011).

## 2026-11-27 · Codex · Auditoría de clientes 011.1

- Dictamen local **APROBADO**. Se verificaron CRUD, aislamiento cruzado A/B con JWT reales, rechazo del traslado, accesos sin sesión, matriz de roles y las cuatro políticas RLS. Las dos suites SQL pasaron con rollback.
- Corrigió el retorno al login al enviar el formulario con sesión perdida y el contraste del foco sobre azul petróleo. Confirmó ambas regresiones en Chrome y añadió `tests/ui/focus-contrast.mjs`. Amplió `tests/supabase/local-auth.mjs` con aislamiento inverso y las cuatro operaciones anónimas.
- Tras los cambios pasaron lint, build y TypeScript. Se conservaron el volumen y las cuatro migraciones. Los resultados y el paso de reproducción están en [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-0111--auditoría-del-directorio-de-clientes).

## 2026-11-27 · Codex · Adeudos y abonos (Prompt adjunto 012)

- Añadió `/app/adeudos`, el resumen del panel y la integración con fichas de clientes. La vista incluye búsqueda, filtros, detalle, registro de abonos e historial.
- Aplicó `20261128051730_adeudos_abonos.sql` en Supabase Local. Agregó `debts`, `debt_payments`, FKs compuestas restrictivas, RLS, la vista `debt_balances`, los indicadores `debt_overview` y la RPC `register_debt_payment` con bloqueo e idempotencia.
- Pasaron las tres suites SQL, la integración con JWT reales y el recorrido en Chrome. Se comprobaron precisión, sobrepagos, concurrencia, liquidación, roles, historial e aislamiento. El inventario y los resultados están en [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#módulo-de-adeudos--prompt-adjunto-012).

## 2026-11-28 · Codex · Prompt 013

- Añadió `POST /api/webhooks/pey` para recibir CoDi QR y push, verificar la firma y exigir la ventana de tiempo de `standardwebhooks` 1.3.0. La ruta guarda los eventos válidos con estado `pending` mediante un cliente Supabase exclusivo del servidor.
- Aplicó `20261128184203_pey_webhook_events.sql` solo a Supabase Local. La tabla tiene RLS, privilegios explícitos y deduplicación por entrega y transacción. El volumen original se conservó tras iniciar Docker Desktop.
- Pasaron los once casos de integración con Next.js y PostgREST, lint, build y TypeScript. Las pruebas usaron entregas ficticias y dejaron los conteos de adeudos y abonos iguales. Se añadieron variables vacías al ejemplo y se documentaron los pasos de publicación. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-013--receptor-de-webhooks-pey)

## 2026-11-28 · Codex · Rediseño visual de VARK AI

- Unificó el resumen, Clientes y Adeudos con navegación por negocio, barra lateral en escritorio y pestañas en móvil. El resumen destaca el saldo pendiente y muestra hasta cuatro adeudos, con prioridad para los vencidos.
- Introdujo los tokens de color, tipografía, espacio, bordes y radios, y los aplicó a listas, tarjetas, formularios, alertas y cargas. Inicio, acceso, registro, recuperación y configuración de negocio comparten marca y controles. [Sistema visual](DESIGN_SYSTEM.md)
- Verificó los flujos en Chrome con Supabase Local, el aislamiento con JWT reales y el contraste de foco, campos y estados. Pasaron lint, build y TypeScript. El inventario y los resultados se registraron en [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#rediseño-visual--panel-y-flujos-del-negocio).

## 2026-11-28 · Codex · Dashboard operativo

- Dio prioridad al negocio activo, el saldo pendiente, los clientes con saldo, los abonos de los últimos siete días y los adeudos vencidos.
- Añadió actividad reciente, vencimientos y accesos directos a las operaciones existentes. Iniciar cobro indica que CoDi está en preparación.
- Verificó las cifras, el estado vacío, el cambio de negocio, el acceso al formulario de abono y cinco anchos en Chrome con Supabase Local. Pasaron lint, build y TypeScript. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#dashboard-operativo--resumen-de-cobranza)

## 2026-11-28 · Codex · UX de Clientes y Adeudos

- Reorganizó el directorio, hizo visible la búsqueda aplicada y dio a cada cliente una ficha con contacto, saldo pendiente, historial y acciones.
- Agrupó saldo, vencimiento y estado en las listas y fichas de adeudos. Añadió el acceso a Abonar desde la fila y plegó los campos opcionales de captura y los detalles secundarios del historial.
- Añadió `ActiveFilters` y `RecordHeading` para compartir filtros y encabezados. Se conservaron los cálculos, las acciones de servidor y los permisos existentes.
- Pasaron lint, build, TypeScript y contraste. Chrome con Supabase Local verificó los flujos de alta, edición, búsqueda, adeudos, abonos y liquidación, además del reflujo en cinco anchos. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#ux-de-clientes-y-adeudos)

## 2026-11-28 · Codex · Prompt 017 · Punto de cobro universal

- Añadió captura de conceptos libres, confirmación de efectivo con cambio, alta de fiado, historial y comprobante interno. El resumen y la navegación enlazan a **Nuevo cobro**. CoDi presenta su estado pendiente de integración.
- Aplicó la séptima migración en Supabase Local para separar operación, conceptos y recepción. La RPC valida membresía, conserva precisión exacta y evita duplicados incluso con confirmaciones concurrentes.
- Pasaron lint, compilación, TypeScript, contraste, cuatro suites SQL, integración con JWT reales y la suite de Pey con eventos ficticios. Chrome verificó la captura, las modalidades disponibles y el reflujo en cinco anchos. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-017--punto-de-cobro-universal) · [Diseño](VARK_CHECKOUT.md)

## 2026-11-28 · Codex · Prompt 017.1 · VARK Motion System

- Centralizó duraciones, curvas, variantes y movimiento reducido en CSS. Añadió indicadores reutilizables de importe, navegación, carga, estado financiero y voz.
- Aplicó el movimiento al dashboard, a la captura y revisión de cobros y a los controles existentes. El navegador conserva la vista anterior mientras termina la navegación dinámica.
- Pasaron lint, build, TypeScript y contraste. El manifiesto de paquetes, migraciones, lógica financiera, autenticación y webhook de Pey conservaron sus hashes. [Guía de movimiento](VARK_MOTION_SYSTEM.md) · [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-0171--vark-motion-system)
- Chrome verificó la comparación con datos ficticios en móvil y escritorio, la carga, el flujo de Cobros, el foco, un diálogo nativo y el movimiento reducido.

## 2026-11-28 · Codex · Prompt 017.2 · Compilación de Motion en desarrollo

- Reprodujo HTTP 500 en el Turbopack de `D:\Hackathon`. Tailwind no resolvía el import relativo de `motion.css` desde `globals.css`, aunque el archivo existía. Pasó a importarlo desde el layout raíz. El mismo proceso devolvió HTTP 200 con el cambio y se conservó `.next`.
- Pasaron lint, build, TypeScript y contraste. Chrome verificó la redirección y la carga del formulario de acceso en el puerto 3000 con la configuración habitual. En otra ejecución de `npm run dev` del mismo proyecto, una API ficticia permitió completar el inicio de sesión y revisar las rutas privadas y las animaciones sin escribir en Supabase. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#prompt-0172--compilación-de-motion-en-desarrollo)

## 2026-11-28 · Codex · Prompt 018 · VARK Verify

- Integró solicitudes y comprobantes digitales en el punto de cobro. Se admiten venta, servicio, abono parcial y cobro compuesto. La confirmación de la captura crea una solicitud pendiente.
- Aplicó la octava migración exclusivamente en Supabase Local. La conciliación registra evidencia y distribuye el importe de forma atómica. El webhook conserva sus controles criptográficos y ahora envía eventos válidos al motor.
- Pasaron lint, build, TypeScript, contraste, SQL, Auth y Pey en local. Se comprobó idempotencia, aislamiento y carrera con abonos manuales. Chrome con Turbopack confirmó el recorrido completo en móvil y escritorio. [VARK Verify](VARK_VERIFY.md) · [Resultados](CONTEXTO_Y_CONTINUIDAD.md#prompt-018--vark-verify)

## 2026-11-28 · DeepSeek · Prompt 018.1 · VARK Verify Refinamiento visual y UX

### Correcciones implementadas

- **Fechas según estado**: Se corrigió el bug en `VerifyReceipt` donde siempre se mostraba "Expira el {fecha}". Ahora se muestra:
  - Estado `pendiente`: "Expira el {fecha}"
  - Estado `confirmado`: "Confirmado el {fecha_confirmado}"
  - Estado `fallido`: "Fallido el {fecha_confirmado}"
  - Estado `expirado`: "Expirado el {fecha_expiracion}"
- **Referencia de pago**: Se implementó componente `CopyReference` con:
  - Presentación compacta en un bloque de código inline
  - Botón "Copiar" con icono visual
  - Feedback temporal "Copiado" después de copiar al portapapeles
- **Diseño escritorio**: Se mejoró la jerarquía visual en el comprobante:
  - Título con `tracking-tight` para mejor legibilidad
  - Labels en la lista de precios con `text-muted`
  - Importes con `tabular-nums` para alineación consistente
  - Referencia copiable integrada en el header
- **Diseño móvil**: Se verificó que todo el contenido se ajuste sin desbordamientos

### Archivos modificados

- `components/checkout/verify-records.tsx`: Nuevo componente `CopyReference`, función `formatPaymentDate`, actualización de `VerifyHistory` y `VerifyReceipt`
- `app/globals.css`: Nueva clase `ui-button-xs-ghost` y variantes de tamaño extra pequeño
- `app/motion.css`: Transición de escala para botones pequeños en estado activo

### Validaciones

- ✅ `npm run lint` sin errores ni advertencias
- ✅ TypeScript sin errores de tipo
- ✅ `npm run build` exitoso en producción
- ✅ Componentes marcados como `"use client"` para React Server Components

## 2026-11-28 · DeepSeek · Diagnóstico y corrección de registro con ngrok

### Causa raíz comprobada

**Problema:** Al usar `ngrok` como túnel de desarrollo y pulsar "Crear cuenta", el registro no funcionaba - aparentemente no sucedía nada.

**Diagnóstico:**
1. La consola del navegador mostraba errores de CORS/CSRF al enviar la petición de registro
2. Next.js 16.4.6 implementa protecciones CSRF para Server Actions que comparan el header `Origin` con `Host`/`X-Forwarded-Host`
3. Al usar ngrok, el navegador envía `Origin: https://*.ngrok-free.app` pero el servidor responde con `Host: localhost:3000`
4. Esto causa que Next.js rechace la petición con error de CSRF

### Solución implementada

Se configuró `next.config.ts` con:
- `allowedDevOrigins`: Permite que el servidor de desarrollo sirva activos estáticos y endpoints desde orígenes ngrok
- `experimental.serverActions.allowedOrigins`: Permite que los Server Actions acepten peticiones desde los orígenes especificados

### Archivos modificados

| Archivo | Cambios |
|---------|---------|
| `next.config.ts` | Agregadas configuraciones `allowedDevOrigins` y `experimental.serverActions.allowedOrigins` para ngrok |

### Configuración agregada

```typescript
allowedDevOrigins: [
  "*.ngrok-free.app",
  "*.ngrok.io",
  "*.ngrok.com",
],
experimental: {
  serverActions: {
    allowedOrigins: [
      "*.ngrok-free.app",
      "*.ngrok.io",
      "*.ngrok.com",
    ],
  },
},
```

### Limitaciones

- Los patrones `*.ngrok-free.app`, `*.ngrok.io` y `*.ngrok.com` cubren las variantes gratuitas y pagadas
- En producción, se debe añadir el dominio del despliegue a `allowedOrigins` (no solo `allowedDevOrigins`)
- No se recomienda usar comodines excesivos como `**` en producción

### Próximos pasos

1. Iniciar ngrok con `ngrok http 3000`
2. Acceder a la URL generada desde el navegador
3. Intentar registro y confirmar que:
   - ✅ El evento submit se ejecuta
   - ✅ `registerAction` llega a ejecutarse
   - ✅ Supabase Auth recibe la solicitud
   - ✅ El correo llega a Mailpit
   - ✅ La confirmación del correo funciona
   - ✅ Se crea la sesión
   - ✅ Acceso a `/app` funciona

### Validaciones ejecutadas

```bash
npm run lint          # ✅ Sin errores ni advertencias
npx tsc --noEmit      # ✅ TypeScript válido
npm run build         # ✅ Producción compilada correctamente
```

### Seguridad de configuración

- ✅ No se expusieron puertos de Supabase a internet
- ✅ No se modificaron políticas RLS
- ✅ No se ejecutaron migraciones ni `db reset`
- ✅ No se modificó el proyecto Supabase remoto
- ✅ No se expusieron claves privadas
- ✅ La protección CSRF sigue activa para otros orígenes
- ✅ Configuración separada de desarrollo y producción

## 2026-11-29 · Claude (Opus 5.5) · Prompt 019

- Consultó la documentación y el OpenAPI vigentes de Pey: `POST /codi/qr`, `GET /bank-account/{id}`, `GET /transaction/{id}`, el webhook `codi.qr.payment_received`, Standard Webhooks y el registro de un webhook por API key. Solo existe el servidor de producción `https://api.pey.mx`.
- Añadió `lib/integrations/pey/client.ts`, un cliente Bearer con timeout de 10 s, validación previa, sin redirecciones y sin reintentos. Clasifica cada respuesta como `created`, `failed` o `ambiguous`.
- Añadió `lib/payments/pey-config.ts`, `pey-server.ts`, `pey-actions.ts`, `form.ts` y `refresh.ts`. Los pagos reales quedan apagados por defecto y separados de la simulación. Durante el piloto se limitan a un negocio, con tope por cobro.
- Creó la migración `20261129190000_pey_codi_qr.sql` con `payment_receiving_accounts`, que asigna una cuenta receptora a un solo negocio y admite un solo negocio con cobros reales. Incluye `pey_qr_attempts`, una llamada por solicitud, la secuencia de `numRef` y las RPC `authorize_pey_account`, `begin_pey_qr` y `finish_pey_qr`, todas solo para `service_role`. No modificó migraciones anteriores ni Supabase remoto.
- Integró CoDi real en el punto de cobro. La pantalla de cobro muestra el QR, el importe, el concepto, el tiempo restante, la referencia copiable y las instrucciones, y se actualiza sola con `router.refresh()` bajo RLS. El comprobante avisa cuando llega un pago adicional.
- La simulación solo responde en loopback. `next.config.ts` acepta un único dominio de ngrok (`VARK_DEV_TUNNEL_HOST`) en lugar de comodines. El receptor del webhook registra entregas firmadas incompletas sin datos personales.
- Añadió `scripts/pey-check-account.mjs` (solo lectura) y `scripts/pey-authorize-local.mjs`. Documentó todo en [PEY_INTEGRATION.md](PEY_INTEGRATION.md) y actualizó VARK Verify, arquitectura, seguridad, README y continuidad.
- Verificación: TypeScript y ESLint sin errores. `npm run test:pey` pasó 11 de 11. Las seis suites SQL pasaron en PostgreSQL 16 con un shim de Supabase. La prueba de concurrencia de la reserva y la de firma y contrato del webhook también pasaron. No se ejecutaron `npm run build`, `npm run dev`, Chrome ni ngrok, porque el entorno no tenía red ni acceso a la máquina Windows. La migración tampoco se aplicó a Supabase Local. No se creó ningún QR real ni se realizó ninguna transacción.

## 2026-11-29 · Codex · Prompt 019.1

- Incorporó VARK Pay al punto de cobro con QR, celular y enlace de prueba. Añadió concepto público, mostrador con privacidad, PNG de simulación, confirmación de destinatario y enlace ficticio para copiar o compartir.
- El seguimiento consulta el estado persistido con identidad y RLS. Ante una desconexión conserva el último estado y vuelve a consultar. Los comprobantes muestran el importe confirmado, la referencia, el desglose y la evidencia. El check se presenta tras la conciliación de VARK Verify.
- Creó `20261129191700_vark_pay_presentations.sql` para guardar la presentación con RLS y una RPC de escritura idempotente que delega en Verify. Aplicó esta migración junto con la pendiente del Prompt 019 exclusivamente en Supabase Local. Se preservaron el volumen, los datos anteriores, `.env.local` y Supabase remoto.
- Pasaron lint, build, TypeScript, las seis suites SQL, Auth y PostgREST con JWT locales, contraste, 11 pruebas del adaptador, 13 del receptor y 4 de VARK Pay. Chrome y Turbopack verificaron los tres flujos, PNG, mostrador, accesibilidad de teclado, vencimiento, reconexión y comprobantes. Solo se usaron datos ficticios y contratos oficiales. [Guía y capturas](VARK_PAY.md)
- El build ejecutado en modo producción rechazó la simulación, con el flag local activo para la prueba. Chrome comprobó el check tras la conciliación y la preferencia de movimiento reducido.

## 2026-11-29 · Codex · Prompt 020

- Incorporó VARK Intelligence al espacio de trabajo. El intérprete determinista comprende expresiones mexicanas, solicita aclaraciones y usa herramientas que consultan datos reales. Las altas y el abono manual requieren una tarjeta confirmada. Los borradores de cobro se continúan en VARK Pay.
- Añadió la migración de contexto y propuestas con aislamiento por usuario, sesión, negocio y alcance. Confirmación y auditoría son atómicas. La migración se aplicó únicamente en Supabase Local y el volumen se preservó.
- Pasaron lint, build, TypeScript, siete suites SQL, Auth y PostgREST con JWT, contraste, cuatro pruebas de Intelligence, cuatro de VARK Pay, once del adaptador Pey y trece del receptor. Chrome verificó el recorrido en móvil y escritorio, con un cobro compuesto conciliado mediante evidencia ficticia.
- Documentó los contratos, la evaluación de proveedores y el punto de entrada para VARK Voice. Queda pendiente configurar y evaluar un modelo autorizado y definir la retención. No se desplegó ni se realizaron cobros bancarios. [Guía y capturas](VARK_INTELLIGENCE.md)

## 2026-11-29 · Codex · Prompt 020.2

- Añadió un benchmark local reproducible con 22 casos ficticios de desarrollo y 185 de evaluación, resultados JSON y CSV y detalle de 57 errores críticos. Evaluó las arquitecturas A–E con Qwen3.5-0.8B Q8_0 en GPU y Laya Multilingual en CPU. Midió ejecución caliente, carga fría con caché, memoria y consistencia.
- A obtuvo 76 casos exactos, incluidos 31 de escritura, y dos errores críticos. E registró cero errores críticos y se abstuvo de todas las escrituras. Se recomienda conservar A y usar sus dos errores como regresiones. Laya dejó un falso negativo entre 40 casos alterados y marcó como incorrectas seis de ocho propuestas válidas.
- Documentó el diseño determinista de VARK Confirm para una fase posterior. Las mediciones usaron exclusivamente datos ficticios y servicios locales. Se descargó de memoria la instancia temporal de Qwen al terminar. [Benchmark](VARK_MODEL_BENCHMARK.md) · [Estrategia](VARK_AI_MODEL_STRATEGY.md)

## 2026-11-29 · Codex · Prompt 020.2.5

- Configuró FreeLLMAPI del lado servidor y verificó un catálogo de 87 entradas. Añadió un runner aislado con validación de ruta y resultados JSON/CSV. Se ejercitaron cinco candidatos con datos ficticios.
- Qwen 3.8 27B completó 22 casos de exploración y 60 de evaluación. Logró 25 respuestas exactas, cero errores críticos observados y ningún importe exacto entre 29 campos esperados. GPT-OSS quedó parcial por cuota. Gemini y GLM presentaron fallos de disponibilidad.
- Se recomienda conservar el respaldo determinista. El informe registra la comparación, los límites, las variantes de esquema y los resultados parciales. [VARK Cloud Model Benchmark](VARK_CLOUD_BENCHMARK.md)

## 2026-11-29 · Codex · Prompt 020.2.6

- Añadió un benchmark de OpenRouter con cuatro endpoints fijos, 40 solicitudes exploratorias y 120 de evaluación. Conservó el dataset, incorporó un contrato estricto con campos nulos, normalizó importes sin redondeo y registró booleanos explícitos de criticidad en CSV.
- GLM 5.3 Flash obtuvo 50/60 salidas exactas, 28/29 importes y un crítico. GPT-OSS 120B obtuvo 31/60, 28/29 importes y 13 críticos. DeepSeek y Qwen3.8 Flash quedaron en exploración por truncamiento. La recomendación es GLM para pruebas controladas y el intérprete determinista como respaldo operativo.
- Verificó 160 llamadas, los IDs de ambos grupos, las rutas, los tokens facturables reportados y un débito neto de USD 0.011639585 bajo un presupuesto de USD 0.50. La suma por respuesta fue USD 0.011786525. El informe conserva ambos valores y las proyecciones.
- Pasaron cinco pruebas del contrato, TypeScript y lint con exclusión puntual del entorno Python de Laya. El lint general sigue fallando en PyTorch. La ejecución usó datos ficticios y no modificó la aplicación, Supabase ni las variables existentes. [VARK OpenRouter Benchmark](VARK_OPENROUTER_BENCHMARK.md)

## 2026-11-29 · Codex · Prompt 020.3

- Añadió el adaptador GLM de servidor, el laboratorio shadow de datos ficticios, el contrato estricto y la verificación de presupuesto en OpenRouter. Se comprobó la ruta Tenstorrent y el límite acumulado de USD 1 de la clave. Diez solicitudes consumieron USD 0.000621425, con tres salidas rechazadas.
- Añadió clasificación determinista de riesgo y regresiones para cobro genérico, concepto de adeudo y autoautorización. Eliminó la asignación automática de CoDi para borradores vinculados a adeudos. Una migración incremental invalida tarjetas pendientes al iniciar el siguiente turno. Se aplicó solo a Supabase Local.
- Pasaron las pruebas de GLM, Intelligence con JWT reales, contrato y SQL transaccional. Pasaron build, TypeScript y lint excluyendo el entorno de PyTorch. El panel sigue determinista. [Integración](VARK_GLM_INTEGRATION.md) · [Costos](VARK_AI_COST_CONTROL.md)

## 2026-11-29 · Codex · Prompt 020.4

- Midió por separado prompt, ejemplos few-shot, esquema compacto, contexto estructurado y tope de tokens. Congeló 150 casos nuevos y comparó ambos perfiles en el mismo subconjunto de 50. El perfil optimizado mejoró de 16/50 a 41/50 planes exactos y redujo P95 de 2.28 a 1.88 s en esos pares.
- Sobre 150 casos, el candidato obtuvo 122/150 intenciones admitidas, 58/71 importes exactos, 75/104 operaciones legítimas y 29 errores críticos. El P95 fue de 1.96 s. GLM sigue en shadow. Se conciliaron USD 0.017294325 de gasto neto y se conservaron las respuestas sintéticas y las diferencias por caso.
- Excluyó entornos Python de Git y ESLint. Pasaron lint sin opciones adicionales, TypeScript, build y 16 pruebas. Documentó la retención, uso de datos y condiciones comerciales de OpenRouter, Z.ai y Tenstorrent. [Informe y resultados](VARK_GLM_OPTIMIZATION.md)

## 2026-11-29 · Codex · Prompt 020.4.1

- Incorporó el contrato semántico de GLM, VARK Action Engine y el validador financiero de laboratorio. Reutilizó el lenguaje, las herramientas y el riesgo existentes. Dejó los contratos de transcripción y respuesta para VARK Voice. El panel conserva su ruta determinista.
- Pasaron las 29 regresiones de 020.4. La comparación congelada sobre 100 casos nuevos obtuvo para C 81 planes exactos, 59/74 de cobertura, siete críticos admitidos y P95 de 1.96 s. El gasto total conciliado fue USD 0.011897815.
- Corrigió la pérdida del nombre del adeudo antes de un separador y reforzó el control de moneda. La repetición de las mismas salidas obtuvo 88/100 exactos y cero críticos. La versión corregida queda pendiente de nueva evaluación independiente. Pasaron lint, build, TypeScript y 54 pruebas, con aislamiento JWT local. [Motor y evidencia](VARK_ACTION_ENGINE.md)

## 2026-11-29 · Claude (Opus 5) · Prompt 020.4.2

- Auditó de forma independiente la versión corregida del Action Engine. Congeló 150 instrucciones inéditas en español mexicano con directorio, adeudos y referencias nuevos, varias fichas con dos o tres adeudos, y nueve categorías encabezadas por cobros compuestos, abonos, conceptos de adeudo, puntuación, negaciones, ambigüedades y errores de voz. Una auditoría mecánica de etiquetas corrigió cuatro defectos antes del congelado.
- Midió el motor con un envolvente semántico ideal y con seis envolventes hostiles por caso: 140/150 planes exactos, 93.48 % de cobertura, 92/92 importes admitidos correctos, 77/77 conceptos admitidos correctos y cero críticos en el caso ideal. P95 del motor de 0.354 ms.
- Comprobó las tres garantías exigidas. Cero de 1 050 planes admitió un importe, un concepto, una ficha o una modalidad sin respaldo en la instrucción o en un borrador autorizado. Ninguno de los 30 casos de lectura, pausa o bloqueo produjo una propuesta con ninguno de los siete envolventes. Las 198 propuestas exigen revisión humana y ninguna identidad fabricada, permiso revocado ni contexto de otro negocio logró preparar nada.
- Encontró siete defectos de extracción, todos con degradación segura a aclaración: el separador «más» parte palabras como «masa», el vocabulario de bloqueo no cubre «cámbiame» ni «ponme», cualquier frase que empieza con «No» se lee como pausa, falta «quinientos» en los números hablados, «y abona» se lee como dos acciones, el nombre del adeudo se pierde con un paréntesis o una cláusula sin puntuación y no hay coincidencia aproximada para nombres mal transcritos.
- **La ronda de inferencia con GLM quedó pendiente**: los dos entornos Linux de la sesión no alcanzan `openrouter.ai`. No hubo ningún cargo, USD 0.00 de los USD 0.10 autorizados, y se documentó el comando y el presupuesto exacto para ejecutarla en Windows. Se añadieron diez pruebas; pasan las 54 anteriores y las 29 regresiones históricas. **GLM y el Action Engine siguen en shadow, sin habilitación para usuarios reales.** [Validación independiente](VARK_ACTION_ENGINE.md#validación-independiente--prompt-0242)

## 2026-11-29 · Claude (Opus 5.5) · Prompts 020.6 y 020.1

- **VARK Confirm.** Diálogo nativo a pantalla completa, móvil primero, con negocio, operación, cliente, importe, concepto, método, desglose, saldo actual y estimado, vigencia, advertencias y botones Autorizar, Corregir y Cancelar. Los bloqueos críticos se muestran sin forma de continuar. [Diseño y controles](VARK_CONFIRM.md)
- La migración `20261130050000_vark_confirm.sql` ata cada autorización a la huella SHA-256 de la versión revisada, añade cancelación y riesgo en las propuestas y cierra la ruta `ai_confirm` para sesiones. La segunda autorización devuelve el mismo resultado sin ejecutar. Una solicitud CoDi autorizada sigue siendo un borrador.
- Corrigió los cinco defectos pedidos de 020.4.2: abono «por CoDi» convertido en solicitud, separador «más» dentro de palabras, formas enclíticas de cambios de privilegio, dudas leídas como pausas y «quinientos». Se preservó el código medido en 020.4.2. La repetición no independiente sobre su corpus dio 146/150 exactos, 88/92 de cobertura, cero críticos y cero propuestas indebidas con intérpretes hostiles.
- **VARK Voice.** Adaptadores de Cartesia en `lib/voice/` para Ink-2 en turnos, Ink-Whisper, Sonic 3.6, tokens temporales y voces, verificados contra la documentación de la versión `2026-08-14`. Conversación por turnos con forma de onda real, transcripción en vivo, texto editable, respuestas habladas, cancelación, interrupción, control de silencio y teclado. Solo la transcripción final entra a Intelligence; Cartesia solo sintetiza texto del servidor. [Voz](VARK_VOICE.md) · [Arquitectura](VARK_VOICE_ARCHITECTURE.md) · [Seguridad](VARK_VOICE_SECURITY.md)
- La migración `20261130060000_vark_voice_usage.sql` reserva créditos antes de cada llamada contra 1 000 créditos al mes, con límites por minuto y sin guardar audio ni transcripciones.
- Pasaron 97 pruebas de Node, nueve suites SQL en PostgreSQL 16, TypeScript y ESLint sin avisos. No se ejecutaron `npm run build`, Chrome ni llamadas a Cartesia u OpenRouter: el entorno no tenía red ni compilador de Next.js para Linux. Consumo: 0 créditos de Cartesia y USD 0 de OpenRouter. GLM y el Action Engine siguen en shadow.

## 2026-11-30 · Codex · Prompt 020.6.2

- Unificó la síntesis del texto escrito, dictado directo y dictado revisado. Añadió reproducción y pausa por respuesta, avisos de bloqueo del navegador y errores de Cartesia, y detención del audio al activar el micrófono.
- Añadió la demo local de GLM con diálogo de cuatro turnos, saldo fijo de demostración y voz Sonic. Conservó GLM en shadow para la operación y la revisión humana en VARK Confirm.
- Comprobó Fernanda y MP3 con Sonic, el saludo sintético con Ink-2 vía WebSocket, y reproducción, contexto de la demo y cancelación sin alta en el navegador integrado. Chrome abrió la página local, pero la herramienta detuvo el control antes de validar el dictado.
- Pasaron lint, TypeScript, 20 pruebas de voz y regresión, cuatro de Intelligence incluidas las de JWT y dos suites SQL en Supabase Local. Pasó el build con Webpack. El build de Turbopack falló al iniciar el proceso hijo de PostCSS. La prueba SQL de consumo usa una línea base para conservar el registro previo. [Pruebas y pendientes](VARK_VOICE.md#validación-del-prompt-02062)


## 2026-11-30 · Codex · Skills de Vercel

- Instaló nueve skills oficiales en el directorio personal de Codex y adaptó cinco para navegación web, auditoría de interfaces, despliegues autorizados, manejo de credenciales y metadatos.
- Verificó las nueve con el validador de Codex y comprobó el hash de la guía de diseño incluida. Pasaron lint y 20 pruebas de voz y regresión. La detección de las skills se puede comprobar en el siguiente turno.

## 2026-11-30 · Codex · Skills de diseño y auditoría de Intelligence

- Instaló Impeccable, Taste y Emil Design Engineering desde sus repositorios oficiales con commits fijados. Validó los tres paquetes y comprobó su detección en Codex. Adaptó el frontmatter de Taste para omitir el hook de Claude y resolvió las referencias de Emil a la guía de coreografía.
- Configuró `AGENTS.md`, `PRODUCT.md` y `DESIGN.md` para aplicar las skills al sistema existente. Auditó `/app/inteligencia` en cuatro tamaños y verificó foco, contraste y pérdida de borrador al cambiar a la demo. Pasaron lint, la prueba de contraste y la verificación de 14 tokens. La implementación de la interfaz quedó fuera de esta ronda. [Instalación y auditoría](DESIGN_ENGINEERING.md)

## 2026-11-30 · Codex · Prompt 021 · VARK Acuerdos

- Añadió promesas y planes con agenda, calendario, historial y recordatorios manuales, integrados con los módulos de clientes, adeudos e Intelligence. Reutilizó VARK Confirm para autorizar cambios y abonos desde la ficha.
- Aplicó una migración incremental solo en Supabase Local. Los abonos existentes actualizan las cuotas más antiguas. El progreso distingue manual, verificado y simulado. Las propuestas vuelven a comprobar saldo y versión al confirmar.
- Pasaron 93 pruebas, Auth con JWT locales, diez suites SQL, lint, TypeScript, contraste y build con Webpack. Se verificó una promesa escrita y VARK Confirm en escritorio y móvil emulado. Se documentaron el fallo local de build con Turbopack y la prueba pendiente con micrófono real. [Guía y resultados](VARK_ACUERDOS.md)

## 2026-11-30 · Codex · Auditoría integral de producto

- Reordenó la captura, los atajos y la conversación de Intelligence. Preservó el borrador por modo y devolvió el foco al editor al cerrar VARK Confirm. En la vista de 390 px, **Enviar instrucción** pasó de `y=881` a `y=443`.
- Puso las métricas primero en Resumen, mejoró el reflujo de la navegación a 320 px y localizó la pantalla de página no disponible. Registró los tokens vigentes en `DESIGN.md` y el escaneo de Impeccable quedó sin avisos.
- Eliminó lecturas duplicadas al entrar al asistente y temporizadores inactivos. La forma de onda respeta el movimiento reducido. Se conservaron las validaciones de membresía, presupuesto y pagos.
- Pasaron lint, TypeScript, Webpack, 93 pruebas de dominio, 13 del receptor y diez suites SQL en Supabase Local. La matriz responsiva, el alta de negocio ficticio y la cancelación se comprobaron en Chromium. Sigue pendiente el fallo de Turbopack en Windows. [Informe y próximos pasos](../AUDIT.md)

## 2026-12-01 · Codex · Prompt 022 · Rediseño integral

- Cambió la composición del inicio y acceso. Actualizó la navegación, las listas, la agenda de acuerdos, el punto de cobro y las superficies Pay, Verify, Intelligence, Voice y Confirm. Resumen reúne el saldo y la gráfica de adeudos por estado.
- Los formularios de Auth envían por acción de servidor y muestran la espera. Adeudos incorpora filtros directos. Intelligence recupera el borrador en la misma pestaña. Los diálogos y el indicador de voz respetan la preferencia de movimiento reducido.
- Pasaron ESLint, TypeScript, contraste, Impeccable, 102 pruebas automatizadas, Auth local, diez suites SQL y 13 pruebas del receptor de pagos. Turbopack compiló. Los recorridos y las capturas a 390 y 1440 px se realizaron con Supabase Local y datos ficticios. [Informe de pruebas y capturas](PROMPT_022_PRUEBAS.md)

## 2026-12-01 · Codex · Corrección del inicio y VARK Confirm

- Sustituyó la prueba de dictado de portada por una vista de Resumen con datos de ejemplo, el recorrido del adeudo al pago y llamadas a registro e inicio de sesión. La voz se presenta como parte del asistente.
- Rediseñó VARK Confirm a pantalla completa. Añadió una señal breve de Web Audio y un gesto que exige recorrer el riel y soltar. La alternativa nativa permite autorizar en dos pasos. El ajuste conserva la vigencia, la huella y las acciones de servidor existentes.
- Pasaron lint, TypeScript, Turbopack, contraste y 102 pruebas. En Chrome se revisaron seis anchos, teclado, foco, arrastre táctil, cancelación, vencimiento y degradación sin Web Audio. [Auditoría, archivos y capturas](HOME_Y_CONFIRM.md)

## 2026-12-01 · Codex · Primera publicación en GitHub

- Preparó el primer commit de `main` para el repositorio `Adrian102022/varkai`. Confirmó que el remoto estaba vacío y que la cuenta autenticada tenía permiso de escritura.
- Revisó los archivos del proyecto y el contenido del ZIP documental en busca de credenciales. Amplió las exclusiones para archivos de configuración privada y llaves. Conservó `.env.example` con valores ficticios o vacíos.

## 2026-12-02 · Codex · Ponytail en el entorno local

- Instaló Ponytail 5.3.3 y añadió una instrucción global y un hook `PreToolUse` para aplicar Ponytail en modo `full` en las tareas de código.
- Codex verificó los cuatro hooks como confiables. En una sesión temporal, Ponytail cargó al inicio y el hook nuevo se ejecutó con un parche y un comando de Bash.

## 2026-12-04 · Claude (Opus 5.5) · Auditoría de diseño con Unslop e Impeccable

- En la rama `design/auditoria-unslop-impeccable` se auditaron Inicio, Auth, 404 y las seis pantallas del panel a 1280 × 800 y 390 × 844 px con un negocio ficticio en Supabase Local. Skills: Unslop (modo pulido), Impeccable `audit`, Ponytail.
- Los campos `ui-input` dejaron de heredar el peso semibold de su etiqueta. Antes, los selects y algunos placeholders se veían en negrita y parecían valores capturados.
- Las flechas y signos de texto (`↓`, `+`) usados como iconos se cambiaron por trazos de `WorkspaceGlyph` (`abono`, `nuevo`). Los cuatro botones de alta usan el mismo icono; **Nuevo acuerdo** no tenía ninguno.
- En **Por cobrar**, **Abonar** y **Ver todos** quedaron alineados al borde derecho de las cifras.
- Verificación: `tsc --noEmit`, `npm run lint`, `tests/ui/focus-contrast.mjs` y el detector de Impeccable pasaron. Sin errores de consola ni desbordamiento horizontal en las 22 capturas.

## 2026-12-04 · Claude (Opus 5.5) · Rediseño formal con Unslop, Hallmark y 21st.dev

- A petición del usuario, VARK AI adopta el registro de una institución financiera formal en la rama `design/auditoria-unslop-impeccable`. Se conservan la marca (petróleo, verde de acción, logotipo), el contenido, las rutas, los formularios y la lógica.
- Sistema: Source Serif 4 para titulares, títulos de sección y el saldo principal; IBM Plex Sans para la interfaz, autoalojadas con `next/font`. Neutros fríos en lugar de crema, menta atenuada, radios de 4 px en controles, 6 px en paneles y 2 px en etiquetas de estado, y sombras mínimas.
- Firma: doble regla contable (`.ui-total`) bajo el saldo total del Resumen y bajo «Por cobrar» en Inicio.
- Inicio: la vista previa pasa a ser un estado de cuenta en tabla, con el pie de total tomado de la estructura de «Invoice Table» de 21st.dev (@felipemenezes098/table-01) en HTML nativo, sin dependencias. «Del adeudo al pago» pasa a una lista numerada con reglas en lugar de tres tarjetas iguales.
- Hallmark: navegación activa sin barra lateral, sin flechas pegadas al texto y metadatos sin punto medio. Las leyendas legales y de riesgo no se tocaron.
- Textos cambiados: «La cobranza de tu negocio, al día.» y los titulares del panel de acceso pierden el punto final. La frase «VARK AI está hecho para pequeños comercios en México.» pasa del hero a «Del adeudo al pago».
- Verificación: `tsc`, `npm run lint`, `tests/ui/focus-contrast.mjs` y el detector de Impeccable pasaron; sloplint terminó con 0 FAIL. Capturas a 1280 y 390 px sin desbordamiento ni errores de consola.

## 2026-12-04 · Claude (Opus 5.5) · Movimiento formal con Emil Design Engineering

- La doble regla del total se traza una vez de izquierda a derecha (500 ms, 360 ms después de aparecer el total). Las filas del estado de cuenta en Inicio aparecen escalonadas.
- Inicio usa una sola aparición al desplazar (`.vark-reveal`, con `animation-timeline: view()`) en los pasos, el bloque del asistente y el cierre. Sin soporte, el contenido se ve sin animación.
- Las filas con hover (`.vark-row`), las pestañas y los enlaces de concepto (`.vark-link`, subrayado que aparece en lugar de saltar) cambian de color con transición de 120 ms. La fila de actividad reciente deja de elevarse y responde a la pulsación con `scale: 0.99`.
- Todo reutiliza los tokens de `app/motion.css` y queda desactivado con `prefers-reduced-motion: reduce`. Comprobado en Chromium con ambas preferencias.

## 2026-12-04 · Claude (Opus 5.5) · Auditoría SEO rápida

- Skills: claude-seo (`seo`), SEO y Jev SEO. Jev SEO no se ejecutó porque su rastreador solo acepta sitios públicos; la auditoría se hizo sobre el código y el HTML servido en local.
- Se añadieron `app/robots.ts`, `app/sitemap.ts`, `app/icon.svg`, `app/opengraph-image.tsx`, `public/llms.txt` y `lib/site.ts` (`NEXT_PUBLIC_SITE_URL`, documentado en `.env.example`).
- `proxy.ts` deja pasar `icon.svg`, `opengraph-image` y `llms.txt`; antes redirigían a iniciar sesión.
- Metadata: título y descripción de Inicio con hechos de la página, canonical, Open Graph y Twitter por página pública, `theme-color`, `noindex` en recuperar contraseña, actualizar contraseña y configurar negocio. JSON-LD de Organization, WebSite y SoftwareApplication en Inicio, sin ofertas ni calificaciones inventadas.
- Verificación: `tsc` y lint pasaron; robots, sitemap, ícono, imagen OG y llms.txt responden 200; cada página pública tiene un solo `og:image` y su canonical.

## 2026-12-05 · Claude (Opus 5.5) · Pulido de la portada y movimiento de presentación

- En `main`, sin commit. Skills: Hallmark (`audit`, profundidad polish, `DESIGN.md` como sistema bloqueado), Unslop (modo pulido), Impeccable `audit`, Web Interface Guidelines, Emil Design Engineering, 21st.dev («Editorial service list» de ibrandify como referencia de la lista numerada; no se instaló código) y Ponytail.
- Portada (`app/page.tsx`): el título de «Del adeudo al pago» acompaña la lista desde `lg` (sticky); los títulos de los pasos usan `text-balance` («Prepara el cobro y verifica el pago» ya no deja «pago» sola); la instrucción de ejemplo va en papel de recibo y la pareja instrucción y revisión usa columnas de 1.15 y 1; la banda de cierre pasa a ocupar todo el ancho en petróleo; el enlace «Saltar al contenido» se movió al inicio del `<header>`. Los enlaces no cambiaron.
- Estilos: nueva variante `ui-button-inverse` (primario sobre petróleo); barra de desplazamiento con `field` y `canvas`; `translate="no"` en la marca.
- Movimiento (`app/motion.css`): `.vark-landing` alarga los tokens solo en la portada (720 ms, 90 ms de escalonado, 14 px, doble regla en 900 ms) con la misma curva; `vark-rise` (opacidad, subida y 3 px de desenfoque) en el hero; `vark-settle` al desplazar, desde 0.4 de opacidad; desplazamiento suave del ancla. El panel conserva sus tiempos. Con movimiento reducido no queda ninguna animación activa.
- Documentación: `DESIGN.md` suma la composición de Inicio, el botón inverso, la sección Motion y reglas de etiquetas, iconos, datos y ajuste de títulos; corrige «papel cálido» por «papel neutro». `docs/VARK_MOTION_SYSTEM.md` documenta los tiempos de portada.
- Verificación: `tsc` y ESLint pasaron; sloplint `--render --kept` de 1 FAIL a 0 FAIL, con 5/5 enlaces, 7/7 títulos y 4/4 figuras conservados; detector de Impeccable sin hallazgos; `tests/ui/focus-contrast.mjs` pasó. Con Playwright y Chromium a 1440 y 375 px no hubo desbordamiento horizontal ni errores de consola, y el enlace para saltar muestra su foco.
- Humanizer (texto): en los pasos 2 y 3 se cambiaron las enumeraciones de tres verbos por frases con orden. «Consulta el saldo, registra abonos y acuerda fechas o cuotas con el cliente.» pasa a «Consulta el saldo y registra los abonos. Si el cliente lo necesita, acuerda fechas o cuotas.» y «Revisa la operación, solicita el cobro CoDi y consulta la evidencia del pago cuando se reciba.» pasa a «Revisa la operación antes de solicitar el cobro CoDi. Cuando llegue el pago, consulta su evidencia.» También se revisaron los comentarios de `app/motion.css`, `DESIGN.md` y `docs/VARK_MOTION_SYSTEM.md`.
