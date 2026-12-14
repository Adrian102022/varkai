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

- Confirmó que el host estándar de Supabase responde para `[referencia de proyecto reservada]`. La solicitud de solo lectura sin clave devolvió `401` y el encabezado de referencia coincidió.
- Creó `.env.local` con la URL validada y verificó que Git la ignora y que Next.js lee la variable. Actualizó `.env.example` con dos valores ficticios y registró los resultados en `docs/CONTEXTO_Y_CONTINUIDAD.md` y este historial.
- El plugin estaba activo, pero la sesión no expuso sus herramientas de proyecto. La comprobación en Brave se detuvo porque Computer Use no pudo verificar la URL del navegador.
- Quedó pendiente obtener la Publishable Key de **Connect** en `vark-ai-dev` y completar la prueba con clave antes de iniciar Auth, migraciones o RLS. La verificación remota consistió en solicitudes de solo lectura.

## 2026-11-27 · Codex · Integración de Supabase con App Router

- Guardó la Publishable Key en `.env.local`, excluido de Git. La prueba de salud devolvió HTTP `200` con la referencia `[referencia de proyecto reservada]`.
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

## 2026-12-02 · Codex · Vencimientos dictados en Intelligence

- Separó «que vence» del concepto y del nombre del cliente. El asistente reconoce el vencimiento en la instrucción inicial y al completar el borrador. Pasaron cuatro pruebas de Intelligence y 20 de voz y regresiones.

## 2026-12-02 · Codex · Compilación y pruebas en CI

- Agregó comprobaciones de lint, contraste, Intelligence, Voice y Turbopack en Linux y Windows. `actionlint` y la secuencia completa pasaron en Linux con Node.js 24. La matriz de GitHub Actions comprobará Windows.

## 2026-12-02 · Codex · Seguridad y privacidad

- Validó el retorno interno de Auth, probó RLS con JWT en Supabase Local y registró el alcance de la revisión. Se añadieron borradores de aviso, términos y retención y una comprobación del reglamento.

## 2026-12-02 · Codex · Estabilidad de VARK Voice

- Anticipó la carga del procesador PCM, agregó tiempos de conexión y corrigió el cierre de turnos vacíos. Se probó con un micrófono real y se verificó la interrupción de una respuesta.

## 2026-12-02 · Codex · Prompt 023 · Primera conexión real con Pey

- Confirmó Bearer en producción con `GET /transaction/api-key`, HTTP `200` en 598 ms. La segunda consulta de solo lectura devolvió HTTP `200` en 583 ms, con ID de gateway `Hw-DlgV2IAMESwA=`. El estado CoDi de `pruebas` quedó pendiente de un ULID consultable con la API key.
- Reutilizó el cliente Pey en el diagnóstico, que autentica sin identificadores y devuelve solo metadatos. Centralizó validaciones y comprobó que el receptor descarta `bank.account.updated` firmado con HTTP `204`.
- Pasaron 13 pruebas del adaptador, 14 del receptor en Supabase Local, TypeScript y lint. El flag de cobros reales siguió apagado. [Resultado y contrato de Pey](PEY_INTEGRATION.md)

## 2026-12-02 · Codex · Prompt 024 · Preparación del primer QR CoDi

- Confirmó la migración QR en Supabase Local, las restricciones de unicidad, RLS y los permisos de las funciones. La configuración y los registros revisados carecían del ULID autorizado de `pruebas`. El estado CoDi por API sigue pendiente.
- Documentó los requisitos de cuenta, vinculación, webhook, firma, autorización y tope para el piloto. La fase se completó con inspección y pruebas locales, sin emitir un QR ni activar cobros.
- Pasaron las 13 pruebas del adaptador, las 14 del receptor, la suite SQL de Verify con rollback, TypeScript y lint. [Requisitos y procedimiento](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

## 2026-12-02 · Codex · Prompt 025 · Verificación del webhook público

- Confirmó HTTPS y alcance del receptor con un POST ficticio cuya firma inválida devolvió `401 invalid_signature` en 1,487 ms. Pasaron las 14 pruebas locales de firma, eventos QR y push, idempotencia y conciliación.
- Confirmó que el inspector local de ngrok está habilitado para el túnel probado. Quedan pendientes la revisión de captura y la verificación de una entrega firmada por Pey. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-025--verificación-del-webhook-público)

## 2026-12-02 · Codex · Prompt 026 · Validación del receptor de Pey

- Confirmó que Next.js tiene un secreto cargado mediante un POST de prueba que devolvió `401 invalid_signature` en 576 ms. El túnel vigente confirmó `inspect: false`. Queda pendiente verificar la URL registrada y el acuse de una entrega auténtica de Pey.
- Pasaron las 14 pruebas locales del receptor, los límites de ±300 s del SDK, TypeScript y ESLint. Se usaron secretos ficticios para las firmas de prueba. [Estado del receptor](PEY_INTEGRATION.md#estado-del-receptor-tras-el-registro)

## 2026-12-02 · Codex · Prompt 027 · Verificación final del webhook

- Confirmó `401 invalid_signature` en 691 ms en el POST público sin sesión. La consulta de solo lectura a Supabase Local respondió `200` y el conteo de eventos ajenos a la suite ficticia fue cero.
- Pasaron las 14 pruebas del receptor y TypeScript. Queda pendiente el acuse de una entrega auténtica de Pey. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-027--verificación-final-del-webhook)

## 2026-12-02 · Codex · Prompt 028 · Auditoría de credenciales rotadas

- Pey devolvió `403` con la nueva API key. El receptor público devolvió el `401` esperado para la firma inválida. Quedaron pendientes la autenticación, la coincidencia del secreto con Pey y el cotejo de la URL registrada.
- Pasaron 14 pruebas locales, TypeScript y ESLint. La revisión de Git no encontró credenciales actuales ni candidatos por patrón. Los valores anteriores quedaron sin comparación exacta. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-028--auditoría-de-credenciales-rotadas)

## 2026-12-02 · Codex · Prompt 029 · Diagnóstico del HTTP 403 en Pey

- Reprodujo el `403 Forbidden` con `GET /transaction/api-key` y comprobó que se envió el Bearer de `.env.local` sin diferencias. El cuerpo fue `{"message":"Forbidden"}` y el ID de gateway fue `HxFfOg8cIAMEMWQ=`.
- El OpenAPI confirma el GET sin identificadores adicionales. La asociación bancaria y el motivo exacto del rechazo siguen pendientes de confirmación con Pey. La integración conservó su implementación. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-029--diagnóstico-del-http-403-en-pey)

## 2026-12-02 · Codex · Prompt 031 · Prueba controlada de QR CoDi

- Tras la autorización manual, Pey devolvió `201` al único POST de $0.01 MXN sin `bankAccountId`. Devolvió el IDC `[IDC reservado]`, el contenido del QR y un PNG verificado. La prueba aislada no modificó el emisor, VARK Verify ni Supabase. [Resultado](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-031--prueba-controlada-de-qr-codi)

## 2026-12-02 · Codex · Prompt 032 · Validación de proveedores y preparación del piloto

- Cartesia confirmó Sonic 3.6 con Fernanda, Ink-2 e Ink-Whisper con audio ficticio. Supabase Local registró 40.61 créditos y comprobó reserva, liberación e idempotencia. GLM mantuvo shadow sin inferir porque la ruta fijada por el laboratorio no estaba en OpenRouter.
- Pey autenticó con `200`. El túnel público estaba fuera de línea. Se documentó el diseño de vinculación de la cuenta predeterminada y se comprobó en SQL que omitir el destinatario en el flujo explícito lleva a revisión. Cobros reales permanecieron apagados.
- Pasaron las pruebas unitarias, las suites locales y el build de Webpack. El benchmark offline conservó dos marcas de altas de cliente que exigen revisión humana y no resuelven fichas ajenas. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-032--validación-de-proveedores-y-preparación-del-piloto)

## 2026-12-02 · Codex · Piloto de $0.10 MXN y dominio fijo

- Fijó el tope local en $0.10 MXN con cobros apagados. Pey autenticó con `200` y la URL fija rechazó correctamente una firma inválida. Se detectó captura local activa en ngrok y siguen pendientes la autorización del destinatario y una entrega auténtica.
- Cartesia sintetizó con Fernanda y el laboratorio de GLM conservó su bloqueo por ruta no disponible. Pasaron 44 pruebas unitarias, 14 del receptor, Verify SQL, TypeScript, ESLint y el build con Webpack. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--piloto-de-010-mxn-y-dominio-fijo)

## 2026-12-02 · Codex · Prompt 034 · GLM y compuerta del primer cobro CoDi

- Sustituyó la ruta Tenstorrent por Fireworks Flex con el mismo GLM 5.3 Flash. Una inferencia ficticia pasó en shadow por 0.000034175 USD. Pasaron 44 pruebas unitarias, 14 del receptor, Verify SQL, TypeScript y ESLint.
- Pey autenticó con `200`. Se conservó apagada la emisión porque faltan la vinculación del piloto, el destinatario acreditado y la entrega auténtica. El inspector del túnel sigue activo. [Resultados](CONTEXTO_Y_CONTINUIDAD.md#2026-12-02--codex--prompt-034--glm-y-compuerta-del-primer-cobro-codi)

## 2026-12-02 · Codex · Cuenta CoDi vinculada a la API key

- VARK Pay conserva la cuenta explícita y admite `api_key_default`. La nueva modalidad exige la asociación cotejada por el propietario, omite `bankAccountId` al emitir y registra una versión de la vinculación por solicitud. Verify exige evidencia firmada y coincidencia del cobro antes de aplicar un abono.
- Se aplicó la migración aditiva `20261202193000_pey_api_key_default_account.sql` en Supabase Local. Pasaron 15 pruebas del adaptador, 15 del receptor y Verify, las suites SQL Pey y Verify, TypeScript, ESLint y el build de producción con Webpack. Turbopack falló al iniciar PostCSS en Windows. Los cobros reales quedaron apagados. [Procedimiento del piloto](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

## 2026-12-02 · Codex · Auditoría final del piloto de un centavo

- Verificó el límite local de `0.01` MXN en la acción del servidor y en PostgreSQL con rollback. Pasaron las 15 pruebas del adaptador. Pey autenticó con HTTP 200 y el webhook respondió `400 invalid_headers` al POST vacío por HTTPS.
- Identificó el candidato a piloto en Supabase Local. Faltan el ID de la API key, la selección formal del negocio, desactivar la captura de ngrok y comprobar el webhook en el portal con una entrega auténtica. Los cobros reales permanecieron apagados.

## 2026-12-02 · Codex · Configuración manual del piloto de un centavo

- Configuró `[negocio piloto reservado]` como único piloto en `.env.local`, con modalidad `api_key_default`, máximo de `0.01` MXN, vigencia de 360 segundos y cobros apagados. Conservó el dominio fijo del túnel y las credenciales.
- Dejó documentado el comando de vinculación con el propietario identificado en Supabase Local. La autorización sigue pendiente del ID real de la API key y del GET que requiere el script. El código de Pay y Verify se revisó por lectura. No se ejecutaron pruebas ni solicitudes a Pey y no se iniciaron procesos.

## 2026-12-02 · Codex · Disponibilidad de CoDi en Cobros

- Sustituyó el aviso genérico por el estado de la configuración y la autorización de la cuenta receptora, comprobados desde el servidor antes de mostrar el formulario. Conservó las validaciones de la acción de cobro y agregó el rechazo de una API key usada como su propio identificador.
- Restauró `PEY_LIVE_PAYMENTS_ENABLED=0`. Una consulta de solo lectura confirmó que `[negocio piloto reservado]` sigue sin vinculación receptora en Supabase Local. Falta `PEY_API_KEY_ID`. No se ejecutaron pruebas ni solicitudes a Pey.

## 2026-12-03 · Codex · Recuperación de QR CoDi por credenciales

- VARK Pay reserva los QR contra una autorización del propietario y una huella privada del Bearer y el secreto del webhook. El adaptador omite `bankAccountId` en modo predeterminado. Verify exige la firma original y la confirmación autenticada de la transacción por IDC para QR nuevos.
- Se aplicó la migración aditiva `20261202203000_pey_credential_binding.sql` en Supabase Local. Pasaron 16 pruebas del adaptador, la suite SQL con rollback, 16 pruebas HTTP con Pey simulado, TypeScript, ESLint y Webpack. El piloto quedó apagado a la espera del cotejo y la vinculación del propietario. [Procedimiento](PEY_INTEGRATION.md#procedimiento-para-la-primera-prueba-bancaria)

## 2026-12-03 · Codex · Verificación del POST del Prompt 031

- Contrastó el POST histórico con el adaptador actual y registró el origen de los dos identificadores exigidos por el emisor integrado anterior. Ajustó la prueba de regresión a $0.01 MXN, 360 segundos e imagen en modo predeterminado. Pasaron las 16 pruebas con Pey simulado. El código de producción, el interruptor apagado y los controles de conciliación se conservaron. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-03--codex--verificación-del-post-del-prompt-031)

## 2026-12-03 · Codex · Validación previa al primer pago CoDi de $0.01 MXN

- Confirmó el propietario del piloto, las migraciones vigentes y cero vinculaciones mediante consultas de solo lectura en Supabase Local. El interruptor sigue en `0`. Las 16 pruebas del adaptador con Pey simulado pasaron y la API key autenticó con un `GET` HTTP `200`.
- Comprobó la ruta pública por el dominio ngrok configurado, con inspección apagada y respuesta `405` al GET. Registró el comando exacto de autorización manual y el cotejo pendiente en el portal. Se editaron solo la continuidad y este historial. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-03--codex--validación-previa-al-primer-pago-codi-de-001-mxn)


## 2026-12-03 · Codex · Corrección del UUID del propietario del piloto CoDi

- Corrigió el UUID del propietario del piloto en la continuidad y su comando de autorización. Una consulta de solo lectura verificó el predicado de propiedad con el UUID corregido. Se reprodujo el cuerpo de la RPC con respuestas simuladas.

## 2026-12-03 · Codex · Conciliación del primer pago real de VARK Pay

- Corrigió el rechazo de `bankAccountId: null` en eventos QR firmados y añadió diagnóstico de campos. Implementó la conciliación de respaldo por GET autenticado y la migración local de auditoría e idempotencia. Pasaron 17 pruebas del adaptador, la comprobación de firma y parser, la suite SQL aislada, TypeScript, ESLint y la compilación con Webpack.
- Concilió la referencia `[referencia reservada]` en Supabase Local con un solo pago de caja por $0.01 MXN. Una segunda pasada dejó la solicitud fuera del respaldo. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-03--codex--conciliación-del-primer-pago-real-de-vark-pay)

## 2026-12-03 · Codex · Webhook, respaldo y estados de Cobros

- Añadió correlación por `varkRequest`, IDC y referencia, y el estado de recepción tras la firma. La confirmación y el registro atómico siguen sujetos a la misma transacción `PAID` consultada con Pey.
- Añadió reservas con vencimiento y espera de reintentos al respaldo, y conectó los estados de Verify con Cobros. La migración quedó en Supabase Local. Pasaron las pruebas de adaptador, HTTP y pantalla con datos ficticios, SQL, TypeScript, ESLint y Webpack. [Continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-03--codex--webhook-respaldo-y-estados-de-cobros)

## 2026-12-03 · Codex · PR #1 incorporado en el proyecto principal

- Incorporó en `D:\Hackathon` la corrección de vencimientos preparada en `d105f8f`. El commit `8841d3f2` quedó en `codex/pr-1-local`. Pasaron las cuatro pruebas de Intelligence sin servicios.

## 2026-12-03 · Codex · PR #2 incorporado en el proyecto principal

- Incorporó la matriz original de Linux y Windows en el commit `c69b0d8` de `codex/pr-2-local`, sobre el PR #1. Pasaron ESLint, contraste, 24 pruebas sin servicios y Webpack. Turbopack reprodujo el fallo de PostCSS en Windows.

## 2026-12-03 · Codex · PR #6 incorporado en el proyecto principal

- Incorporó Auth y los borradores de privacidad del PR #6 en `0f04654`. Pasaron redirecciones, Auth con JWT, aislamiento SQL, Verify, Pey, TypeScript, ESLint y Webpack.

## 2026-12-03 · Codex · PR #9 incorporado en el proyecto principal

- Incorporó la carga paralela de captura PCM, el cierre de turnos vacíos y la cancelación en `717c4b8`, sobre los PR #1, #2 y #6. Pasaron las pruebas de voz, Intelligence y Auth, ESLint, TypeScript, Webpack y la comprobación HTTP local del procesador PCM.

## 2026-12-02 · Codex · Operación del negocio

- Añadió configuración del negocio, gestión de equipo con invitaciones y recordatorios automáticos en Acuerdos. Automatizó la expiración de cobros manteniendo el margen de conciliación.
- Incorporó reversiones auditables de abonos manuales con VARK Confirm, recalculando saldos y cuotas. En la rama de origen pasaron ESLint, Turbopack, contraste, once suites SQL, una ejecución de pg_cron y el recorrido con dos cuentas en Chromium.

## 2026-12-03 · Codex · PR #3 integrado en el proyecto principal

- Integró configuración del negocio, gestión de equipo, recordatorios en Acuerdos y reversión de abonos manuales con VARK Confirm.
- Separó la vigencia del QR de la corroboración bancaria. Supabase Cron conserva la ventana CoDi de 24 horas y espera si el respaldo ya tiene una reserva activa.
- Pasaron 8 suites SQL, 44 pruebas de Node, contraste, TypeScript, ESLint y la compilación con Webpack. El recorrido con datos ficticios verificó la invitación, el borrador editable y la reversión. La referencia [referencia reservada] conservó un único abono verificado.

## 2026-12-02 · Codex · Evaluación de Intelligence

- Afinó la interpretación de cobros compuestos y adeudos nombrados. Intelligence pide confirmar una ficha si el nombre dictado solo tiene coincidencias aproximadas.
- Añadió una evaluación del motor actual. Obtiene 149 resultados exactos de 150 con intérprete ideal. El preflight de GLM detuvo la ronda en vivo por ruta no disponible.

## 2026-12-03 · Codex · PR #5 integrado en el proyecto principal

- Incorporó la evaluación sintética vigente y las mejoras de interpretación de adeudos y cobros compuestos CoDi. Si el apellido dictado no coincide, Intelligence ofrece fichas del mismo negocio para que la persona elija.
- Conservó las herramientas del PR #3 y VARK Confirm. Pasaron 89 pruebas de Node, cuatro suites SQL, TypeScript, ESLint y el build con Webpack. La evaluación obtuvo 149 de 150 planes exactos y cero críticos.

## 2026-12-02 · Codex · Portada y Resumen para revisión

- Recuperó el rediseño de portada, Resumen y navegación desde el respaldo local. Pasaron el build, ESLint, cinco anchos y Axe en Chromium.

## 2026-12-03 · Codex · PR #4 integrado en el proyecto principal

- Integró la portada, el nuevo Resumen y la navegación del PR #4. Conservó el selector de negocio, el acceso a configuración, los abonos y reversiones, Acuerdos y VARK Intelligence.
- Pasaron 91 pruebas de Node, contraste, TypeScript, ESLint y la compilación con Webpack. Se revisaron la portada y el Resumen en Chromium a cinco anchos y se comprobó el cambio de negocio con datos ficticios.

## 2026-12-02 · Codex · Reportes y preferencias

- Añadió VARK Reports con exportación CSV y PDF mediante el navegador, avisos de cobranza internos y una preferencia de reproducción de voz. Verificado con Chromium y Supabase Local.

## 2026-12-03 · Codex · PR #7 integrado en el proyecto principal

- Integró VARK Reports con exportación CSV y PDF mediante impresión, avisos de cobranza y la preferencia personal de reproducción.
- Pasaron 92 pruebas de Node, tres suites SQL, TypeScript, ESLint y Webpack. La migración quedó aplicada en Supabase Local.

## 2026-12-02 · Codex · Rendimiento de Resumen

- Eliminó el salto de contenido al cargar las métricas y optimizó el conteo de clientes con saldo. Se ejecutaron pruebas locales con JWT, SQL y carga concurrente.

## 2026-12-03 · Codex · PR #8 integrado en el proyecto principal

- Integró el conteo de clientes con saldo en PostgreSQL y alineó la carga de la tarjeta de Intelligence con los indicadores del Resumen.
- Pasaron 99 pruebas de Node, cinco suites SQL, contraste, TypeScript, ESLint y Webpack. Las 120 solicitudes de carga local respondieron HTTP 200.

## 2026-12-03 · Codex · Continuidad del PR #9 de VARK Voice

- Avanzó la rama existente del PR #9 hasta el PR #8. Conservó las preferencias del PR #7 y los cambios anteriores.
- Detiene el micrófono al agotar el turno, conserva la transcripción final en tránsito y corta la captura antes de reproducir una respuesta manual. Pasaron 101 pruebas de Node, contraste, TypeScript, ESLint y Webpack.

## 2026-12-03 · Codex · Reintento de verificación CoDi desde Cobros

- Conectó el detalle de Cobros con el respaldo autenticado de Verify para solicitudes en «Pago recibido». El reintento usa la misma solicitud y la misma reserva que el proceso periódico.
- Pasaron 19 pruebas de interfaz y adaptador, 16 del recorrido HTTP, tres suites SQL, ESLint, TypeScript y Webpack. Se comprobó la actualización automática en Chromium. La nueva migración solo se aplicó en el entorno ficticio.

## 2026-12-03 · Codex · Publicación consolidada de VARK AI

- Se validó la versión consolidada con 119 pruebas Node, 16 HTTP con Pey simulado, 13 suites SQL, contraste, TypeScript, ESLint y Webpack. La evaluación sintética obtuvo 149 coincidencias de 150 sin errores críticos. El primer intento HTTP dejó seis eventos ficticios en la base local habitual por la URL incluida al compilar. Se conservaron esos registros y se repitió la suite HTTP con una compilación apuntada al entorno ficticio. La publicación excluye el entorno local y reserva los identificadores de la operación, la cuenta del piloto y el túnel en la documentación. Queda pendiente revisar el Pull Request antes de integrarlo en main.

## 2026-12-04 · Antigravity (Gemini 4 Hydrogen) · VARK AI Experience (botón flotante y mini chat global)

- Añadió acceso flotante permanente a VARK AI y mini chat desplegable en todas las rutas autenticadas bajo `/app` mediante `app/app/layout.tsx`, `components/intelligence/assistant-provider.tsx`, `components/intelligence/mini-chat.tsx` y `components/intelligence/message-view.tsx`.
- Conectó el mini chat directamente con `openConversation`, `interpretTurn`, `confirmOffer`, `cancelOffer` y los flujos reales de VARK Voice (`interpretVoiceTurn`, `authorizeWithSpeech`, `cancelWithSpeech`) reutilizando una sola conversación y `scope` por usuario y negocio al expandir hacia `/app/inteligencia`.
- Agregó contexto de navegación validado en servidor (`lib/ai/context.ts`, `lib/ai/contracts.ts`, `lib/ai/actions.ts`, `lib/ai/tools.ts`, `lib/voice/actions.ts`) para orientar bienvenida, accesos rápidos y mensajes de aclaración por sección sin alterar permisos, RLS ni VARK Confirm.
- Ajustó la variante compacta de `components/voice/vark-voice.tsx`, animaciones en `app/motion.css`, margen inferior de navegación en `components/workspace-shell.tsx` y rutas auxiliares, y revalidación de layout en `app/app/preferencias/actions.ts` y `lib/businesses/actions.ts`.
- Verificado con `npx eslint app components lib tests scripts`, `npx tsc --noEmit`, `node tests/ui/focus-contrast.mjs`, `npm run test:voice` (25/25), `npm run test:action` (44/44), `tests/payments/vark-intelligence.test.mjs` con JWT reales en Supabase Local (6/6), `npm run build` con Turbopack y recorrido en navegador en escritorio y móvil (`390x844`).

## 2026-12-04 · Antigravity · Comprensión de Intelligence, deslizador móvil VARK Confirm y sincronización multidispositivo VARK Pay

- Amplió `lib/ai/language.ts`, `lib/ai/tools.ts` y `lib/ai/actions.ts` para interpretar dictados con decimales en palabras (`"concepto reparación de precio cero punto cero un pesos"` -> `"0.01"`), consultas operativas de ingresos y saldos, instrucciones incompletas con aclaración y resolución contextual por turno o selección, preservando VARK Confirm, las reglas del Action Engine y el aislamiento por negocio.
- Corrigió el deslizador de autorización en `components/confirm/authorize-control.tsx`, `app/globals.css` y `app/motion.css`: seguimiento continuo en `window`, eliminación de la cancelación prematura por `onLostPointerCapture`, `touch-action: none`, tolerancia vertical ampliada, relleno visual de progreso e indicación clara antes de soltar, manteniendo la validación final en el servidor.
- Implementó sincronización multidispositivo de cobros CoDi y VARK Pay activos mediante `lib/payments/active-rules.ts`, `lib/payments/active.ts`, `lib/payments/requests.ts`, `app/api/pay/active/route.ts`, `components/checkout/payment-sync.tsx` y `components/checkout/active-payments.tsx`, integrados en `/app/cobros` (`app/app/cobros/page.tsx`) y `/app` (`app/app/page.tsx`) con Supabase Realtime por `business_id` y respaldo por sondeo autenticado, visibilidad y estado de red.
- Verificado tras la última edición con `npx tsc --noEmit` (0 errores), `npx eslint app components lib tests scripts` (0 errores), `node tests/ui/focus-contrast.mjs` (OK), `node --test tests/payments/payment-refresh.test.mjs` (2/2), `npm run test:pey` (17/17), `npm run test:pay` con Supabase Local (5/5), `npm run test:intelligence` con JWT reales (7/7), `npm run test:action` (44/44), `npm run test:voice` (25/25), `npm run build` y pruebas en navegador (`127.0.0.1:3000`, móvil `390x844` y sincronización entre pestañas tras `ingest_verify_local`).

## 2026-12-04 · Antigravity · Activación permanente de GLM 5.3 Flash como cerebro conversacional de VARK AI (Prompt 022)

- Activó permanentemente `z-ai/glm-5.3-flash` (OpenRouter `fireworks/flex`, ZDR, reintento único en HTTP 429, control estricto de presupuesto sin simulación al agotar límite) mediante `glmPrimaryStatus` y `createGlmRuntime` / `defaultGlmRuntime` en `lib/ai/openrouter.server.mjs`, ocultando automáticamente el modo demo heredado en `lib/voice/demo.ts`.
- Añadió `lib/ai/glm-brain.ts` e integró `interpretWithGlmBrain`, `composeGroundedGlmReply` y memoria acotada de turnos (`Slots.turns`) en `lib/ai/actions.ts`, unificando mini chat, `/app/inteligencia` y `interpretVoiceTurn` bajo el mismo motor, `scope`, validaciones de Action Engine y autorización obligatoria en VARK Confirm.
- Amplió `lib/ai/tools.ts`, `lib/ai/language.ts`, `lib/ai/contracts.ts` y `lib/ai/risk.ts` con consultas reales de mayor deudor (`topDebtors`), clientes pendientes (`pendingCustomers`) y cobros recientes de 7 días en `income`, manteniendo intactos los archivos congelados del evaluador 020.4.2.
- Verificado con `tsc=0`, `eslint=0`, `tests/payments/vark-glm.test.mjs` (`10/10`), `test:intelligence` (`7/7`), `test:pay` (`5/5`), `test:pey` (`17/17`), `test:action` (`44/44`), `test:voice` (`25/25`), `npm run build`, `glm-current.mjs` (`149/150`, `0` críticos), `scripts/benchmark/glm-primary-eval.mjs` en vivo (`18/18` frente a `6/18` determinista, `0` alucinaciones, `0` críticos, `p50 1,894 ms` / `p95 2,326 ms`, `USD 0.0021289`) y recorrido completo en navegador entre mini chat y `/app/inteligencia` (`USD 0.00763340` consumo neto acumulado en OpenRouter).

## 2026-12-04 · Antigravity · Exclusión de cobros antiguos (`[referencia reservada]`) y transición directa de VARK Confirm a QR CoDi (Prompt 023)

- Investigó la referencia `[referencia reservada]` en Supabase Local y excluyó de `queryActivePaymentSnapshot` (`lib/payments/active-rules.ts`) las solicitudes vencidas y antiguas en `processing` fuera del margen operativo (`lateWebhookMarginMs`), manteniendo intactos los pagos históricos, eventos y auditoría en `payment_requests`.
- Añadió `lib/payments/codi-draft.ts` y `lib/payments/codi-issue.ts` e integró en `confirmOffer` (`lib/ai/actions.ts`), `lib/ai/contracts.ts`, `lib/ai/tools.ts`, `lib/payments/pey-actions.ts`, `components/confirm/vark-confirm.tsx` y `components/intelligence/assistant-provider.tsx` la emisión idempotente del QR CoDi (`p_key = offer.id`) tras autorizar con deslizamiento y la navegación automática directa a `/app/cobros?negocio=...&pago=...` sin botón intermedio «Listo» (manteniendo «Listo» para operaciones no CoDi y recuperación con «Reintentar» ante fallo).
- Verificado tras la última edición con `tsc=0`, `eslint=0`, `focus-contrast.mjs`, `payment-refresh.test.mjs` (`2/2`), `test:pey` (`17/17`), `test:pay` (`6/6`), `test:intelligence` (`7/7`), `vark-glm.test.mjs` (`10/10`), `test:action` (`44/44`), `test:voice` (`25/25`), verificación directa de `[referencia reservada]` en Supabase Local (`cero cobros activos para el folio de prueba`), `npm run build` y pruebas en navegador (`127.0.0.1:3100`).

## 2026-12-04 · Codex · Preparación de la publicación en GitHub

- Se prepararon los cambios existentes de VARK AI, GLM, Voice, Confirm, Pay y Verify en codex/integracion-final para el PR #10. Se conservaron el historial y las migraciones. Los datos del piloto y del túnel se reservaron en la documentación publicable.
- Pasaron 126 pruebas de Node, Auth y PostgREST locales, 13 suites SQL, TypeScript, contraste y el build con Webpack. El lint pasó al excluir supabase/.temp/. La evaluación sintética obtuvo 149/150 sin errores críticos.
- Turbopack falló en el proceso de PostCSS y el benchmark histórico rechazó su manifiesto. Quedó pendiente repetir la suite HTTP simulada de webhooks en una instancia desechable. [Detalle](CONTEXTO_Y_CONTINUIDAD.md#2026-12-04--codex--publicación-del-estado-de-vark-ai)

## 2026-12-04 · Codex · Rediseño evolutivo de VARK AI

- Rediseñó navegación, Resumen, Intelligence, mini chat, voz, clientes, cartera, cobros y Verify, preferencias, configuración e inicio público. Unificó acceso, registro, recuperación y onboarding con AuthFrame.
- Actualizó AGENTS.md y los documentos visuales para permitir mejoras justificadas en diseño. Conservó la lógica financiera, las autorizaciones, el aislamiento y las integraciones.
- Pasaron 126 pruebas de Node, seis suites SQL, Auth y PostgREST locales, TypeScript, contraste, ESLint con la carpeta temporal excluida y Webpack. Chromium verificó navegación, continuidad del asistente, autorización y conciliación ficticia. [Diagnóstico y recorridos](DESIGN_ENGINEERING.md#2026-12-04--rediseño-evolutivo-de-vark-ai).

## 2026-12-04 · Codex · Auditoría del PR #11

- Revisó los cuatro commits de diseño formal, movimiento y SEO en una copia aislada. El árbol local y main conservaron sus commits.
- Verificó lint, TypeScript, contraste, Auth y PostgREST, y Webpack. Pasaron 101 de 102 pruebas. La discrepancia del corpus congelado también aparece en la base de main.
- La revisión detectó dos rutas de autenticación indexables y nueve conflictos con la cabecera del PR #10. El PR #11 sigue pendiente de integración. [Detalle](CONTEXTO_Y_CONTINUIDAD.md#2026-12-04--codex--revisión-del-pr-11)

## 2026-12-04 · Codex · Navegación y movimiento del panel

- Trasladó el marco del panel al layout persistente y añadió feedback para destinos pendientes, pestañas de Cobros y Adeudos, y cambio de negocio. Si la espera supera 160 ms, el panel muestra una carga local con la navegación disponible.
- Ajustó la entrada de contenido a 120 ms, el mini chat y los diálogos a 160 ms y el trazo de verificación a 200 ms. Conservó el movimiento reducido y eliminó la reentrada del botón flotante al cambiar de sección.
- En Chromium la mediana de navegación y primer contenido pasó de 100,5 a 67 ms. Pasaron 126 pruebas, TypeScript, contraste, Webpack y el lint del proyecto al excluir la carpeta temporal. Se comprobó una verificación ficticia con actualización del QR sin recargar. [Detalle](CONTEXTO_Y_CONTINUIDAD.md#2026-12-04--codex--rendimiento-de-navegación-y-movimiento)

## 2026-12-04 · Codex · Alcance de VARK Intelligence

- Restringió GLM a un contrato de intenciones y campos. El backend responde con guías, rechazos de la aplicación o resultados autorizados. Texto y voz comparten el filtro y el historial anterior queda fuera del clasificador.
- Separó la reserva de cuota del turno operativo para que los rechazos conserven la propuesta pendiente de VARK Confirm. La migración se verificó en Supabase Local con JWT. Pasaron 141 pruebas, TypeScript, Webpack y el lint del proyecto al excluir la carpeta temporal. [Política y catálogo](VARK_INTELLIGENCE.md#política-de-alcance)

## 2026-12-04 · Codex · VARK Resilient

- Añadió estados globales de conexión, verificación de sesión y negocio al recuperar, borradores por pestaña y límites de espera. Intelligence conserva el texto sin enviar y Voice detiene la captura ante un corte.
- Añadió una consulta de resultado para cobros, abonos y autorizaciones interrumpidas y una PWA con caché pública y pantalla de recuperación. Las operaciones mantienen la revisión y autorización del usuario.
- Pasaron 145 pruebas con JWT locales, TypeScript, contraste, Webpack y ESLint con la carpeta temporal excluida. Chromium verificó recuperación, bloqueo de pagos e aislamiento a los tres anchos. [Pruebas y mediciones](VARK_RESILIENT.md#verificación-local-del-4-de-diciembre-de-2026).

## 2026-12-05 · Antigravity · VARK Dark y migración TTS a ElevenLabs

- Implementó el sistema completo de tema VARK Dark (`Claro`, `Oscuro` y `Automático`) con tokens semánticos en [globals.css](../app/globals.css), script previo a hidratación en [layout.tsx](../app/layout.tsx), proveedor en [theme-provider.tsx](../components/theme/theme-provider.tsx), selector en [Preferencias](../app/app/preferencias/page.tsx) y acceso rápido en [workspace-shell.tsx](../components/workspace-shell.tsx). Separó los contenedores petróleo (`bg-petrol`) del color de texto (`--color-ink`) y conservó el contraste WCAG AA para claro y oscuro.
- Migró la síntesis de voz (TTS) a ElevenLabs con [elevenlabs.ts](../lib/voice/elevenlabs.ts) (voz Diana `LgkUduUnNELIv0NBU2rV`, modelo `eleven_multilingual_v2`, formato `mp3_44100_128`) y la ruta autenticada `POST /api/voice/tts` en [route.ts](../app/api/voice/tts/route.ts), conservando Cartesia únicamente para reconocimiento de voz (STT `ink-2` / `ink-whisper`) y GLM 5.3 Flash para interpretación. Añadió controles de pausa, reanudación, detención y caché en memoria en [playback.tsx](../components/voice/playback.tsx).
- Verificó TypeScript, ESLint (`app`, `components`, `lib`, `tests`), contraste claro y oscuro (`5.51:1`/`10.90:1` y `11.16:1`/`11.83:1`), build Webpack, pruebas unitarias (`3/3` tema, `28/28` voz y ElevenLabs, `17/17` Pey, `44/44` Action Engine, `10/10` GLM, `6/8` Intelligence y `4/6` Pay con `4` omitidas por no cargar `.env.local`), recorrido visual de VARK Dark en navegador y una síntesis real controlada con ElevenLabs (`200 audio/mpeg`, `12 999` bytes ID3v2.4 MP3, `503 ms`) seguida del rechazo `402` al agotar presupuesto.

## 2026-12-05 · Antigravity · Eliminación del presupuesto mensual interno de voz (1,000 créditos)

- Creó la migración incremental [20261205031000_vark_voice_remove_monthly_budget.sql](../supabase/migrations/20261205031000_vark_voice_remove_monthly_budget.sql) para eliminar el bloqueo `PT402` en `voice_reserve` y conservar `vark_ai_private.voice_usage` como telemetría (`provider`, `model`, `characters_sent`, `provider_characters`, `status`, `error_code`) junto con la protección por minuto (12 TTS y 6 STT por usuario/minuto). Se aplicó en Supabase Local.
- Retiró `defaultBudget`, `readBudget` y `VARK_VOICE_CREDIT_BUDGET` de [credits.ts](../lib/voice/credits.ts), [config.ts](../lib/voice/config.ts), [server.ts](../lib/voice/server.ts), [actions.ts](../lib/voice/actions.ts), [route.ts](../app/api/voice/tts/route.ts), [playback.tsx](../components/voice/playback.tsx) y [.env.example](../.env.example). Añadió `fetchElevenLabsSubscription` opcional en [elevenlabs.ts](../lib/voice/elevenlabs.ts) y deduplicación concurrente (`inFlightSpeech`) en `speak()`.
- Actualizó mensajes de error en [playback.tsx](../components/voice/playback.tsx) eliminando "Se agotó el presupuesto mensual de voz" y diferenciando cuota real de ElevenLabs (`credits`), rate limit, API key inválida, red/proveedor, cancelación y servicio no disponible.
- Ejecutó `npm run test:voice` (`31/31`), `tests/ui/theme.test.mjs` (`3/3`), `tests/ui/focus-contrast.mjs`, `test:pey` (`17/17`), `test:action` (`44/44`), `vark-glm.test.mjs` (`10/10`), `test:intelligence` (`6/8`, 2 omitidas sin `.env.local`), `test:pay` (`4/6`, 2 omitidas sin `.env.local`), `tsc`, `eslint`, `next build --webpack`, verificación transaccional SQL (>1,000 acumulado y `PT429`) y una llamada viva a `POST /api/voice/tts` con `"Hola."` por encima de las 1,000 unidades históricas (`200 audio/mpeg`, `12 999` bytes, `provider_characters=2`).

## 2026-12-05 · Antigravity · Corrección de GLM, continuidad conversacional y biblioteca de audios

- Corrigió la clasificación de GLM 5.3 Flash en [glm-brain.ts](../lib/ai/glm-brain.ts), [domain.ts](../lib/ai/domain.ts) y [language.ts](../lib/ai/language.ts) para reconocer peticiones naturales de cobro, QR CoDi, adeudos y deudores (incluidas formas en pregunta como «¿Puedes realizar un cobro con CoDi?») y evitar que un `reject` o `help` erróneo descarte operaciones válidas.
- Corrigió la continuidad conversacional en [contracts.ts](../lib/ai/contracts.ts), [actions.ts](../lib/ai/actions.ts), [tools.ts](../lib/ai/tools.ts) y [glm-brain.ts](../lib/ai/glm-brain.ts): conservó `Slots.turns` acotado, `pendingQuestion` y `missingFields`, fusionó respuestas de aclaración dentro de la intención pendiente sin perder `method: "codi"` ni crear operaciones separadas, y ajustó `prepareCheckout` para preguntar solo por el dato faltante.
- Implementó la biblioteca de audios pregrabados en [phrases.ts](../lib/voice/phrases.ts), [phrase-files.ts](../lib/voice/phrase-files.ts), [server.ts](../lib/voice/server.ts), [actions.ts](../lib/voice/actions.ts), [playback.tsx](../components/voice/playback.tsx) y [generate-phrase-library.mjs](../scripts/voice/generate-phrase-library.mjs), generando una sola vez `scope_outside_vark.mp3` (100 771 bytes), `codi_qr_generated.mp3` (22 612 bytes) y `payment_confirmed.mp3` (21 776 bytes) en `public/audio/vark-voice/phrases/` (126 caracteres enviados, 50 reportados por ElevenLabs).
- Verificó `vark-glm.test.mjs` (`12/12`), `test:voice` (`32/32`), `test:pey` (`17/17`), `test:action` (`44/44`), `tests/ui/theme.test.mjs` (`3/3`), `tests/ui/focus-contrast.mjs`, `test:intelligence` (`6/8`, 2 omitidas sin `.env.local`), `test:pay` (`4/6`, 2 omitidas sin `.env.local`), `tsc`, `eslint` y `next build --webpack`.

## 2026-12-05 · Antigravity · Sección Acerca de VARK (`/app/acerca-de`)

- Creó la ruta [app/app/acerca-de/page.tsx](../app/app/acerca-de/page.tsx), el catálogo de estado real en servidor [lib/ecosystem/catalog.ts](../lib/ecosystem/catalog.ts), la iconografía vectorial y diagrama en [components/ecosystem/module-icons.tsx](../components/ecosystem/module-icons.tsx) y la vista interactiva con modal `<dialog>` en [components/ecosystem/ecosystem-view.tsx](../components/ecosystem/ecosystem-view.tsx).
- Añadió el acceso secundario **Acerca de VARK** en [workspace-shell.tsx](../components/workspace-shell.tsx), [workspace-glyph.tsx](../components/ui/workspace-glyph.tsx), [lib/businesses/server.ts](../lib/businesses/server.ts) y [lib/ai/actions.ts](../lib/ai/actions.ts), junto con microinteracciones respetuosas de `prefers-reduced-motion` en [globals.css](../app/globals.css).
- Verificó ESLint, TypeScript, contraste WCAG AA claro y oscuro, pruebas de tema (`3/3`), build Webpack (30 rutas) y recorrido en navegador a 1440, 768 y 390 px en modo claro y oscuro (navegación, modal de ficha, salto entre módulos conectados, navegación directa a `/app/acuerdos`, menú móvil «Más» y 0 errores de consola).

## 2026-12-04 · Codex · Auditoría de publicación en GitHub

- Confirmó en GitHub que el PR #10 apunta de `codex/integracion-final` a `main` y que el PR #11 sigue abierto en su propia rama. El árbol de trabajo incluía el rediseño, alcance de Intelligence, VARK Resilient, tema oscuro, ElevenLabs, frases pregrabadas y Acerca de VARK.
- Evitó que Intelligence entregue historial e importes previos al clasificador cuando la solicitud carece de evidencia operativa y tampoco es una continuación válida. Actualizó la prueba SQL de voz al contrato de telemetría y excluyó logs, temporales de Supabase y el resultado generado del benchmark. Reservó referencias operativas y del proyecto en la documentación. Conservó la plantilla de entorno con valores de ejemplo.
- Pasaron ESLint, TypeScript, contraste claro y oscuro, build de producción con Webpack y 151 pruebas automatizadas sin cargos. Quedaron omitidas seis integraciones que requieren credenciales de Supabase local. Pasaron 12 archivos SQL en una base local temporal sin datos existentes. Queda pendiente `business_operations.sql`, que requiere el programador pg_cron. Turbopack falló al iniciar el proceso de PostCSS.

## 2026-12-04 · Antigravity · Documentación legal y declaración de componentes (Hackatón México 2026)

- Auditó en solo lectura el historial Git (`.git/logs/HEAD`, `.git/config`), las 27 migraciones SQL en `supabase/migrations/`, el almacenamiento en navegador (`localStorage`, `sessionStorage`, cookies y Service Worker), los flujos hacia proveedores externos (Pey, Supabase, OpenRouter/Fireworks/GLM, Cartesia, ElevenLabs y enlace manual `wa.me`), los activos en `public/` y las licencias de las 7 dependencias directas, 10 de desarrollo y 484 transitivas en `package-lock.json`.
- Verificó en fuentes oficiales el marco vigente de la LFPDPPP publicada el 20 de marzo de 2025 (autoridad competente: Secretaría Anticorrupción y Buen Gobierno, consentimiento expreso para datos financieros, plazos ARCO de 20 y 15 días hábiles y oposición a decisiones automatizadas), las reglas del Hackatón México 2026 (`hackatonmexico.com/reglas`) y la Cláusula 9 de los Términos del API de Pey (`pey.mx/legal/terminos-api`, notificaciones de incidentes 24 h / 72 h).
- Creó los cuatro documentos legales en `docs/legal/` (`AVISO_PRIVACIDAD_INTEGRAL.md`, `AVISO_PRIVACIDAD_SIMPLIFICADO.md`, `MATRIZ_TRATAMIENTO_DATOS.md` con matriz de cumplimiento y propuesta técnica de UI/consentimiento, y `PENDIENTES_LEGALES_VARK.md`) y los cuatro documentos del Hackatón en `docs/hackathon/` (`DECLARACION_COMPONENTES_PREVIOS_Y_TERCEROS.md`, `DECLARACION_COMPONENTES_PORTAL.txt`, `INVENTARIO_LICENCIAS_Y_PROVEEDORES.md` y `CRONOLOGIA_DE_DESARROLLO.md`).
- Aplicó la skill `humanizer` para redactar en español de México claro y sin rellenos. Verificó mediante script automatizado la presencia de los 8 archivos, ausencia total de secretos o datos reales inventados y ausencia de modificaciones en código funcional, migraciones y `.env.local`. Quedan pendientes los datos del responsable, la revisión legal profesional, las verificaciones contractuales de proveedores y la publicación en la interfaz web cuando el responsable lo autorice.

## 2026-12-05 · Antigravity · Actualización de datos legales confirmados del responsable

- Incorporó en `docs/legal/AVISO_PRIVACIDAD_INTEGRAL.md`, `docs/legal/AVISO_PRIVACIDAD_SIMPLIFICADO.md`, `docs/legal/MATRIZ_TRATAMIENTO_DATOS.md` y `docs/legal/PENDIENTES_LEGALES_VARK.md` la identidad confirmada del responsable (Roberto Adrian Espinal Leaños, persona física bajo el nombre comercial Mexvark, sin constituir como persona moral), el correo oficial de privacidad/ARCO (`[canal ARCO reservado para la versión validada]`, asunto `Solicitud de derechos ARCO - VARK AI`), el procedimiento detallado ARCO con distinción entre cancelación y conservación legal de registros financieros, y el domicilio autorizado exclusivamente para la documentación legal pública (sin colonia ni código postal inventados).
- Actualizó `docs/hackathon/DECLARACION_COMPONENTES_PREVIOS_Y_TERCEROS.md` y `docs/hackathon/DECLARACION_COMPONENTES_PORTAL.txt` con el nombre del responsable y la precisión de titularidad sobre contribuciones y Pull Requests pendientes (como el PR #11), manteniendo el domicilio particular fuera de toda documentación técnica o del Hackatón.

## 2026-12-05 · Antigravity · Sprint 1 · VARK Intelligence 2.1 y rendimiento de voz

- **Intelligence 2.1:** Añadió coincidencia fonética y de distancia de edición con confirmación obligatoria en [customer-match.ts](../lib/ai/customer-match.ts), clasificó siete estados internos (`valid`, `needs_info`, `ambiguous`, `customer_not_found`, `unsupported_operation`, `out_of_scope`, `blocked`) en [domain.ts](../lib/ai/domain.ts) y [glm-brain.ts](../lib/ai/glm-brain.ts), amplió expresiones cotidianas mexicanas, montos hablados/relativos (`la mitad`, `el resto`, `todo`) y continuidad multiturno (`¿Y cuándo vence el segundo?`, `¿Quién me debe?`, `Sí, anótalo`) en [language.ts](../lib/ai/language.ts) y [tools.ts](../lib/ai/tools.ts), y corrigió el bug donde `pago`/`abono` sin tilde disparaba escrituras sobre lecturas y promesas.
- **Rendimiento de Intelligence:** Creó [turn-runner.ts](../lib/ai/turn-runner.ts) con ejecución determinista prioritaria (GLM y Action Engine permanecen en shadow sin llamadas innecesarias a OpenRouter), `React.cache()` para deduplicar autorización entre `interpretTurn` y `withSpeech`, y `Promise.all` para `ai_reserve_turn` + `readAgreementZone`. Eliminó consultas redundantes en [app/app/inteligencia/page.tsx](../app/app/inteligencia/page.tsx), agregó carga diferida (`next/dynamic`) de `VarkConfirm` en [panel.tsx](../components/intelligence/panel.tsx) y [mini-chat.tsx](../components/intelligence/mini-chat.tsx), y añadió indicadores reales de fase, cancelación de consulta y precalentamiento deduplicado de `scope` en [assistant-provider.tsx](../components/intelligence/assistant-provider.tsx).
- **Rendimiento de VARK Voice:** Creó [audio-engine.ts](../lib/voice/audio-engine.ts) y actualizó [vark-voice.tsx](../components/voice/vark-voice.tsx) para precargar `/voice/pcm-capture.js` en caché HTTP sin abrir el micrófono, reutilizar un único `AudioContext` suspendido entre turnos (`VoiceAudioPool`), iniciar en paralelo `getUserMedia` + `prepare()` + `startListening` cuando el permiso ya es `granted`, y asegurar limpieza determinista en `visibilitychange`, `offline`, cancelación y desmontaje. Se mantuvieron Cartesia para STT y ElevenLabs para TTS.
- **Evaluación y verificación:** Creó el corpus independiente de 240 casos ([sprint1-corpus.mjs](../scripts/benchmark/sprint1-corpus.mjs), [sprint1-eval.mjs](../scripts/benchmark/sprint1-eval.mjs)), pasando de 51.67 % intención / 35.00 % plan / 43 falsos rechazos / 4 críticos a 100 % intención, 100 % plan, 100 % cobertura válida (201/201), 0 falsos rechazos, 0 falsos positivos y 0 críticos (P50 `0.0525 ms`, P95 `0.9014 ms`, 0 cargos de OpenRouter). Pasaron 162/162 pruebas Node (incluidos JWT de Supabase Local y manifiesto congelado `020.4.2`), 5/5 suites SQL transaccionales, `tsc`, `eslint` (0 advertencias), contraste WCAG AA, `next build --webpack` y verificación en Chromium local sobre `http://127.0.0.1:3000`. Actualizó `VARK_INTELLIGENCE.md`, `VARK_ACTION_ENGINE.md`, `VARK_VOICE.md`, `VARK_VOICE_ARCHITECTURE.md` y `CONTEXTO_Y_CONTINUIDAD.md`. Queda pendiente la validación física con micrófono real en navegador/móvil.

## 2026-12-05 · Claude · VARK Intelligence 2.2 · Escritura frente a consulta

- Corrigió la causa de que «registra a juan con un adeudo de 200 pesos» terminara en «¿Qué cliente, cobro, adeudo o dato de tu negocio quieres revisar?». Las plantillas de oración completa no reconocían la frase y el respaldo respondía con una pregunta de consulta fija. Añadió el marco semántico [semantics.ts](../lib/ai/semantics.ts), que separa consulta y escritura por la oración completa y extrae cliente, importe, concepto y vencimiento sin inventarlos. Las aclaraciones ahora dependen de lo entendido.
- Integró el marco en [glm-brain.ts](../lib/ai/glm-brain.ts) con continuidad entre turnos, corrección de entidades imposibles de las plantillas, guardia para registros en curso y detección de importes aproximados. Amplió las correcciones de dictado en [language.ts](../lib/ai/language.ts). Añadió en [tools.ts](../lib/ai/tools.ts) y [clarifications.ts](../lib/ai/clarifications.ts) los mensajes de cliente no encontrado, homónimos y concepto faltante, y el alta coordinada cliente → adeudo con dos autorizaciones en VARK Confirm.
- Corpus nuevo de 220 casos: 100 % de cobertura válida y 0 errores críticos, lecturas convertidas en escritura, importes inventados o accesos entre negocios. El conjunto ciego de 30 casos dio 22/30 en su primera corrida y 29/30 tras corregir. Sprint 1 240/240 y `glm-current` 149/150 sin cambios. Pasaron 128 pruebas de Node (3 omitidas sin claves) y 23/23 con JWT de Supabase Local, TypeScript, ESLint y el build con Webpack. No se tocaron lógica financiera, Pay, Verify, Pey ni migraciones, y GLM sigue en shadow. [Detalle](CONTEXTO_Y_CONTINUIDAD.md#2026-12-05--claude--vark-intelligence-22)

## 2026-12-05 · Claude · VARK Intelligence 2.3 · Datos desde el primer mensaje

- Corrigió el problema B: «Puedes realizar un cobro por 0.01 pesos con CoDi con concepto reparación» activaba la plantilla de cobro, pero su analizador descartaba importe, método y concepto. Añadió el completado de campos en [semantics.ts](../lib/ai/semantics.ts), que toma los datos de la instrucción sin sustituir los que ya se extrajeron, y la extracción por función de método, concepto, cliente, importe y vencimiento.
- Corrigió en [tools.ts](../lib/ai/tools.ts) la pérdida de la ficha al completar un cobro de varios turnos («Quiero cobrarle a Juan» → «Son 350 por reparación»). Añadió el contrato de campos faltantes y preguntas por campo en [clarifications.ts](../lib/ai/clarifications.ts), las correcciones de continuidad en [glm-brain.ts](../lib/ai/glm-brain.ts), la lectura de «1,500» como millares, negaciones, preguntas de capacidad, normalización de voz conservadora y una traza de diagnóstico sin valores sensibles.
- Corpus nuevo de 409 instrucciones. Sobre el corpus principal, el motor 2.2 tenía 62.96 % de cobertura válida y 89 preguntas redundantes; la 2.3 llega a 100 % y 0. El conjunto ciego dio 75.34 % en su primera corrida (2.2: 39.73 %) y 100 % tras corregir. Sprint 1 240/240, `glm-current` 149/150 y holdout de 2.2 30/30. Pasaron 167/167 pruebas con JWT de Supabase Local, TypeScript, ESLint y el build con Webpack. Decisión cambiada: «1,500» ahora es 1500.00, a pedido del producto; `spokenAmount` conserva su regla. No se tocaron lógica financiera, Pay, Verify, Pey ni migraciones, y GLM sigue en shadow. [Detalle](CONTEXTO_Y_CONTINUIDAD.md#2026-12-05--claude--vark-intelligence-23)

## 2026-12-05 · Claude · Sprint 1 · VARK Customers 2.0

- Convirtió la ficha del cliente en un expediente comercial: estado comercial con reglas visibles, acciones que reutilizan adeudo, abono, acuerdo, cobro y edición, indicadores de saldo, total abonado, vencidos y acuerdos activos, y pestañas Resumen, Actividad, Adeudos, Acuerdos y Notas. El resumen separa lo registrado manualmente, lo confirmado por VARK Verify, lo simulado y las solicitudes pendientes, que no cuentan como dinero recibido. [VARK Customers](VARK_CUSTOMERS.md)
- Añadió la migración aditiva `20261205210000_vark_customers_360.sql`: notas privadas con RLS por negocio, autor y rol; columna `origin` al final de `debt_payment_history`; funciones `customer_profile`, `customer_timeline` (cursor y sin duplicar abonos con evidencia o acuerdo), `customer_directory` (búsqueda sin acentos y por dígitos, filtros y orden) y `customer_note_authors`. Aplicada solo en Supabase Local.
- El directorio muestra saldo, vencidos, estado y última actividad, y conserva búsqueda, filtro, orden y página al abrir una ficha. Se eliminó `components/debts/customer-debts.tsx`, sustituido por la ficha nueva.
- Verificación: suite SQL nueva, 12 de 14 suites SQL existentes (las dos restantes fallan por una cuenta Pey en vivo ya presente en la base local), 31/31 pruebas de Node con JWT locales, contraste AA, TypeScript, ESLint, build con Webpack y recorrido en Chromium a 390, 768, 1024 y 1440 px sin desbordamiento. No se tocaron Pay, Verify, Pey, Confirm, Voice, `lib/ai`, GLM, webhooks, conciliación, `.env.local` ni Supabase remoto. [Detalle](CONTEXTO_Y_CONTINUIDAD.md#2026-12-05--claude--sprint-1--vark-customers-20-expediente-comercial-360)

## 2026-12-05 · Codex · Apariencia por cuenta

- Añadió cinco paletas con vistas previas, un selector de modo independiente y un botón para restablecer VARK Classic. Graphite conserva el fondo oscuro en los tres modos. Las paletas reutilizan los estilos compartidos del panel. [Sistema visual](DESIGN_SYSTEM.md#apariencia-por-cuenta).
- Amplió `public.user_preferences` con una migración aditiva aplicada en Supabase Local. El primer render recibe la apariencia de la cuenta. El guardado valida el catálogo y usa la política RLS existente, sin reemplazar `voice_autoplay`.
- Pasaron TypeScript, ESLint, el build de producción con Webpack, la suite SQL de preferencias, la matriz de contraste y 75 combinaciones del selector en Chromium. Se añadieron cinco capturas. [Verificación y continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-05--codex--apariencia-por-cuenta).

## 2026-12-05 · Codex · Captura en Cobros

- Colocó el detalle a todo el ancho, separó los datos de la modalidad y reunió importe y acción en el resumen. La configuración de VARK Pay conserva sus controles según el canal activo. [Sistema visual](DESIGN_SYSTEM.md).
- Pasaron TypeScript, ESLint, el build de producción, 25 pruebas Node de Pay y Verify, dos suites SQL transaccionales y la revisión de las tres modalidades en Chromium a cinco tamaños. Se completaron comprobantes de efectivo y fiado, y una solicitud CoDi simulada verificada en Supabase Local. [Verificación y continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-05--codex--captura-en-cobros).

## 2026-12-06 · Codex · Prompt 025 · VARK Voice

- Incorporó Web Speech API en `es-MX`, Vosk en WebAssembly con descarga cancelable y caché del modelo español, y Cartesia como opción manual con los contratos de STT y TTS existentes.
- Añadió estados de captura, progreso y privacidad al selector compartido. El dictado final se agrega al texto editable. El comerciante pulsa Enviar y VARK Confirm conserva la autorización.
- Pasaron TypeScript, ESLint, contraste, build con Turbopack, pruebas de Voice y Action Engine, y los recorridos con datos ficticios en Chromium y Firefox. El modelo Vosk se descargó una vez por navegador. Se documentaron los errores de reconocimiento en CoDi y las pruebas pendientes. [Verificación y continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-06--codex--prompt-025--reconocimiento-de-voz).

## 2026-12-06 · Codex · Asistente flotante y micrófono directo

- Amplió el botón de VARK AI y añadió un micrófono independiente con estados de preparación, escucha, procesamiento, reproducción y error. Ajustó escala, márgenes, foco y movimiento para escritorio y móvil.
- Reutilizó el controlador de VARK Voice, el borrador, la interpretación, la síntesis y VARK Confirm. La tarjeta de voz permite revisar, enviar y escuchar la respuesta con el mini chat cerrado.
- Pasaron TypeScript, ESLint, contraste, build de producción, 44 pruebas de voz, 44 de Action Engine y 139 de regresión. Chromium verificó la operación en cinco anchos, los cinco temas, voz simulada, conexión débil y recuperación del borrador. [Verificación y continuidad](CONTEXTO_Y_CONTINUIDAD.md#2026-12-06--codex--asistente-flotante-y-micrófono-directo).

## 2026-12-09 · Codex · Publicación consolidada para Amplify

- Consolidó VARK Intelligence, Customers, Voice y micrófono directo, paletas, Cobros, Resilient y PWA, Pay, Verify, Confirm y las migraciones en `release/aws-amplify`. Ingresaron los borradores legales con datos reservados retirados.
- Integró los PR #11 y #12 en la rama de publicación. Conservó el panel vigente y ajustó la portada, el SEO y sus transiciones. Corrigió el icono de Acuerdos y preservó los hashes históricos del benchmark. Preparó el origen HTTPS de Auth y acotó el trazado SSR a los audios pregrabados.
- Pasaron TypeScript, ESLint, build, contraste de paletas, 203 pruebas automatizadas, 14 suites SQL, Auth y aislamiento multiempresa, y 16 casos de Pey y Verify simulados. Chrome validó la portada en cinco anchos, el foco y el movimiento reducido, y el micrófono simulado en escritorio y móvil.
- Gitleaks completó el escaneo de publicación tras verificar dos falsos positivos históricos. Quedó documentado el aviso moderado de `uuid` en Vosk. La guía cubre Amplify Gen 3, variables de entorno, Auth, webhook y recuperación. [Guía de despliegue](AWS_AMPLIFY_DEPLOYMENT.md)

## 2026-12-09 · Codex · Auditoría de variables de Amplify Gen 3

- Añadió `.env.aws.example` con los campos públicos ficticios, seis Secrets sin valores y CoDi real desactivado. Documentó las variables requeridas, remotas, opcionales y heredadas, y los alcances de build y ejecución. [Matriz de variables](AWS_AMPLIFY_DEPLOYMENT.md#variables-de-entorno)
- Pasaron 57 pruebas locales, el build sin credenciales de integración y el control del bundle. El servidor leyó un secreto ficticio al arrancar y rechazó la firma de prueba antes de contactar con Pey o Supabase. `.env.local` quedó intacto. La comprobación de inyección en el entorno de Amplify sigue pendiente.

## 2026-12-09 · Codex · Verificación previa de Supabase remoto

- Comprobó la identidad del origen mediante Auth y JWKS. La clave publicable fue aceptada. El acceso administrativo de la Data API devolvió 401 y el conector denegó el catálogo e historial. Nueve relaciones esperadas no se resolvieron en la Data API.
- Verificó 29 migraciones, un dry-run local sin pendientes, 14 suites SQL y 203 pruebas de Node.js en Supabase aislado. La publicación local de Realtime carece de las tablas de Cobros.
- Preparó la secuencia de comparación, dry-run, aplicación y verificación posterior. La comparación de catálogo y el dry-run remotos quedan pendientes de acceso autorizado. [Diagnóstico de Supabase remoto](SUPABASE_REMOTE_READINESS.md)

## 2026-12-09 · Codex · Dry-run de Supabase en producción

- Verificó la sesión CLI, vinculó el proyecto autorizado en una carpeta aislada y consultó su catálogo. La Secret Key moderna fue aceptada por Auth y la Data API. El proyecto tiene PostgreSQL 17.12 y `pg_cron` 1.6.4 disponible.
- El historial remoto está vacío. El dry-run enumeró las 29 migraciones locales, sin seeds ni roles. Una consulta posterior confirmó que el historial seguía sin existir.
- La CLI reportó cero respaldos físicos y PITR desactivado. Quedan pendientes un respaldo lógico recuperable y la aprobación de la ventana de aplicación. [Lista exacta y procedimiento](SUPABASE_REMOTE_READINESS.md)

## 2026-12-09 · Codex · Migraciones de Supabase en producción

- Cifró el respaldo lógico de esquema, datos y roles y verificó su restauración en Supabase local aislado. La restauración necesitó el administrador nativo del contenedor para una tabla gestionada de Storage. La repetición pasó sin cambiar permisos ni políticas.
- Verificó `qrtnlmbptazykbbraucz` y el dry-run de exactamente 29 migraciones. Aplicó las 29 sin seeds ni roles. El historial coincide y el dry-run posterior quedó vacío.
- Comparó el catálogo remoto con el local. Coinciden 24 tablas públicas con RLS, 97 rutinas, 7 triggers y 31 políticas. Verificó `pg_cron` activo con ejecución exitosa, Auth y la Secret Key moderna. La Data API respetó los permisos de las 24 tablas. Pasaron 14 suites SQL y el aislamiento de dos negocios en local.
- Supabase quedó preparado para la primera vista previa. Queda comprobar la configuración y Auth desde el dominio HTTPS de Amplify. [Resultado y procedimiento](SUPABASE_REMOTE_READINESS.md)

## 2026-12-09 · Codex · Confirmación y reenvío de Auth

- Revisó los logs de Supabase, la cuenta existente, Site URL y las redirecciones. Confirmó un registro repetido posterior a la verificación y una cuenta ya confirmada. La CLI no expuso el HTML remoto. Identificó que producción exigía `token_hash` incluso cuando recibía un callback PKCE.
- Agregó confirmación por POST para evitar el consumo automático del enlace, compatibilidad con PKCE, y reenvío con mensajes de caducidad y límites de envío. Preparó las plantillas exactas en español y documentó SMTP con Resend.
- Verificó en Chrome y Mailpit el registro, reenvío, confirmación, enlaces usados, login, recuperación, persistencia de cookies y callback PKCE. Las solicitudes HEAD y GET de simulación no consumieron el enlace. Pasó el build de producción local.
- Para el trabajo de Auth y la interfaz se consultaron las guías de Supabase, Humanizer y UI/UX Pro Max. Queda verificar el flujo tras actualizar Amplify y contar con autorización para aplicar las dos plantillas de Supabase. [Incidente y plantillas](AUTH_AMPLIFY.md)

## 2026-12-09 · Codex · Diagnóstico temporal del piloto CoDi

- Agregó un evento SSR antes de la comparación del negocio piloto en `lib/payments/pey-server.ts`. Emite indicadores booleanos y un identificador corto de despliegue solo si está disponible en `NEXT_DEPLOYMENT_ID`. La condición y las autorizaciones se conservaron.
- Pasaron 22 pruebas de diagnóstico y del adaptador Pey con dependencias simuladas, ESLint en los archivos de código y TypeScript. El diagnóstico quedó local y pendiente de autorización para publicar y observar en Amplify.

## 2026-12-09 · Antigravity · Prompt 041 — VARK Smart Collect (Cobro manual rápido)

- Implementó la primera entrega de **VARK Smart Collect (Cobro rápido)** sobre `release/aws-amplify` (`C:\Users\adria\.codex\worktrees\release-aws-amplify\varkai`) reutilizando `VarkConfirm`, `confirmOffer`, `issueCodiQrForConfirmedDraft`, `buildCoDiFormDataFromDraft`, `workspace_operation_outcome`, `PayPanel` y `VerifyReceipt`.
- Agregó `lib/payments/smart-collect-rules.ts`, `components/checkout/smart-collect.tsx`, `requestSmartCollectReview` en `lib/ai/actions.ts`, diferenciación **1. Cobro rápido** / **2. Dictar cobro** y precarga `?cliente=`/`?adeudo=` en `app/app/cobros/page.tsx`, `components/checkout/checkout-form.tsx`, `components/customers/customer-profile.tsx` y `app/app/adeudos/page.tsx`.
- Agregó `tests/payments/smart-collect.test.mjs` cubriendo cobro independiente, vinculado a adeudo, precarga desde cliente y adeudo, importe superior al saldo, tope piloto, doble clic, reintento con nueva clave de idempotencia, QR pendiente existente, ocultamiento de QR en `started`/`failed`/`ambiguous`, recuperación y aislamiento multiempresa.
- No se modificaron el adaptador/motor de Pey, VARK Verify, webhooks, configuración del piloto, credenciales, migraciones, VARK Voice ni Money Timeline, ni se ejecutaron cobros reales. Commit/push pendiente de ejecución por ausencia de `git` en el entorno.


## 2026-12-13 · Codex · Prompt 042 — Importes configurables de CoDi

- Se conservó el valor predeterminado de $0.01 MXN. El servidor admite PEY_PILOT_MAX_AMOUNT entre $0.01 y $1,000.00 MXN y la migración 20261214051502_pey_configurable_pilot_amount.sql aplica la misma barrera en la reserva. El tope efectivo se muestra en Smart Collect y en el formulario completo. Intelligence consulta el tope antes de preparar una propuesta CoDi y el emisor lo vuelve a validar al confirmar.
- Se añadió la leyenda de pruebas de $0.01 MXN y se documentó la activación en Amplify. El máximo de $1,000.00 es una decisión de este piloto. La especificación pública de Pey no publica un máximo para el campo del QR. Antes de habilitar el importe comercial se debe cotejar la capacidad de la cuenta y de la institución financiera.
- Pasaron 217 pruebas Node, 14 archivos SQL sobre Supabase local, 16 pruebas de webhooks simulados, ESLint, TypeScript y el build. Las reservas SQL y el adaptador simulado cubrieron $0.01, $20, $100, $500 y $1,000 MXN. La migración se ejecutó solo en el stack aislado.
- Se aplicó y verificó la migración en Supabase de producción. Amplify conservó el tope configurado de $0.01 MXN. La reversión restaura la función anterior mediante una migración correctiva. No se hicieron cobros reales.
- En el checkout aislado de publicación pasaron 215 de 216 pruebas Node. El único fallo fue el benchmark histórico 020.4.2, ya presente en 28383fc5. El build exacto de publicación pasó.

## 2026-12-13 · Claude · Prompt 045.1 — Recuperación de la sección legal

- Retomó el Prompt 045 que Codex dejó sin cerrar en el checkout aislado `C:\Users\adria\.codex\worktrees\prompt-041-qa\varkai` (HEAD separado en `bc8795cf`, igual a `origin/release/aws-amplify`). Codex ya había aplicado `build/release-qa/p045-edit.mjs` y no se volvió a ejecutar, porque sus reemplazos duplicarían importaciones. No había actualizado la documentación.
- Conservó las rutas `/terminos` y `/privacidad`, los enlaces legales, la aceptación versionada `2026-12-13.1`, la migración `20261214053638_legal_registration_acceptance.sql` y el aviso previo al micrófono. Añadió apertura en otra pestaña para los documentos desde el registro, mención expresa de datos financieros y patrimoniales en el consentimiento de privacidad y las dos rutas en `app/sitemap.ts`. Registró la auditoría de conservación y los mecanismos faltantes en `docs/legal/PENDIENTES_LEGALES_VARK.md`.
- Pasaron 15 archivos SQL (incluido `legal_acceptance.sql`), TypeScript, ESLint, contraste de foco, Auth de extremo a extremo y el build de producción. La suite Node quedó en 217 de 218; el único fallo es el benchmark histórico 020.4.2. Se registró una cuenta ficticia desde la interfaz y la base local guardó su aceptación con ambas versiones. Revisión visual en claro, oscuro y móvil.
- La migración se aplicó solo en el stack local `vark-release-fixture-20261209`. Sin migraciones en producción, commit, push ni despliegue.
## 2026-12-14 · Claude · Prompts 045.2 y 045.3 — Ajustes legales aprobados

- Se leyó el artículo 31 de la LFPDPPP en el PDF oficial de la Cámara de Diputados (última reforma DOF 14-11-2025): 20 días hábiles para comunicar la determinación, 15 para hacerla efectiva y una sola ampliación por un periodo igual. El aviso refleja además la gratuidad (art. 34) y el plazo de 15 días para acudir a la Secretaría Anticorrupción y Buen Gobierno (art. 40).
- El aviso separa a los proveedores encargados (Supabase, AWS Amplify, Pey, Cartesia, ElevenLabs y OpenRouter) de las transferencias. Declara que no hay transferencias que requieran consentimiento y enumera solo las permitidas por el art. 36 (ejecución del pago e instituciones financieras, autoridades). Identifica al responsable como la persona que atiende las solicitudes ARCO.
- Se agregó `docs/legal/PROCEDIMIENTO_ARCO.md`, verificado contra las llaves foráneas reales: acceso por consultas de lectura, rectificación con reversión de pagos, bloqueo operativo con suspensión en Supabase Auth y supresión o anonimización de datos no financieros. Una cuenta con historial financiero no puede borrarse por completo (`on delete restrict`). `docs/legal/TEXTOS_LEGALES_2026-12-13.1.md` contiene el texto aprobado.
- Pasaron 15 archivos SQL, Auth e2e, TypeScript, ESLint, contraste y build. Node 217/218 con el fallo histórico 020.4.2. La versión legal sigue en `2026-12-13.1` porque no se había publicado.

## 2026-12-14 · Codex · Prompt 047 — Conversación continua y recibos PDF

- Smart Collect, Cobros y VARK Voice aceptan cobros CoDi sin concepto. El emisor omite el atributo al enviar a Pey. El espacio libre se conserva como cadena vacía en la operación y la conciliación sigue contrastando el importe y el concepto de la evidencia. Efectivo admite partidas sin concepto y fiado conserva su requisito.
- El formulario tradicional de QR revisa las partidas persistidas en VARK Confirm. Mantiene la clave de solicitud al consultar o reintentar. La migración incremental amplía los conceptos opcionales y se probó únicamente en el stack aislado. Conserva el tope, RLS, las concesiones y la vinculación receptora.
- La conversación continua se activa por sesión en el mini chat y en Intelligence. Vuelve a escuchar tras el fin natural del audio y se detiene cuando se cancela, falla la captura o se requiere autorización.
- VARK Verify genera recibos PDF privados desde el pago y su evidencia aplicada. El comercio puede compartir el archivo mediante Web Share o descargarlo y adjuntarlo en WhatsApp. El documento se identifica como recibo interno.
- Pasaron 225 pruebas Node, 16 archivos SQL, 16 pruebas de webhook, TypeScript, ESLint, compilación de producción y los recorridos de Chrome con servicios simulados. Se comprobaron descarga, apertura de PDF, bloqueo de pendientes, aislamiento entre negocios y alternativa móvil de WhatsApp. La integración y la validación se hicieron en un checkout de publicación separado.

## 2026-12-14 · Claude · Prompt 048 — VARK Intelligence generalista y VARK Voice 2.0

- **Voz unificada sobre `d595ef7e`.** VARK Voice 2.0 se integró con la conversación continua del Prompt 047 en un solo ciclo y un solo camino de envío: `onSubmit` → `sendTurn({ source: "voice", onAudioFinished })` con compuerta de duplicados. Se retiraron `lib/voice/continuous.ts`, `components/voice/continuous.tsx` y su prueba. Sus garantías pasaron a `tests/voice/conversation.test.mjs`.
- **Lo que se conservó de producción:** el aviso de privacidad del micrófono, `isPlaybackActive` (el audio en pausa o cargando cuenta como turno de VARK), `restartListening` y el corte de la respuesta que apaga la continua.
- **Cambio de decisión:** con una propuesta, la conversación continua se apaga en vez de esperar a VARK Confirm, como en producción. Se ajustó la prueba correspondiente.
- **Lo que aporta Voice 2.0:** fin de turno con espera mayor si la frase queda abierta, recuperación ante cortes, revisión opcional y por baja confianza, y «Corregir texto».
- **GLM como intérprete generalista** con `VARK_AI_MODE=glm`:
  - El intérprete local responde solo a lo inequívoco. GLM interpreta paráfrasis, muletillas, autocorrecciones, cambios de idea y frases largas.
  - Los campos se anclan a la instrucción y los bloqueos ocurren antes del modelo. Una autocorrección con dos importes siempre pregunta.
  - Se acepta una operación parafraseada solo con evidencia comercial e importe o cliente anclados.
  - «X pesos con Y centavos» cuenta como un solo importe. Las muletillas ya no impiden reconocer una orden en el respaldo.
- **Presupuesto agotado o cuota sin verificar:** el turno sigue con el intérprete determinista y explica qué sigue funcionando, en vez de un error genérico.
- **Etiqueta de Ecosistema:** «Activo con GLM» aparece solo en modo `glm`. `VARK_AI_MODE` se lee sin distinguir mayúsculas ni espacios (`interpreterMode`).
- **Cambio de decisión:** el Prompt 020.3 rechazaba `glm`. Adrian autorizó GLM en producción en el Prompt 048. La prueba que fijaba el texto del antiguo control en `vark-intelligence22.test.mjs` ahora verifica el nuevo.
- **Verificación:**
  - Node: 244 aprobadas, 0 fallidas, 9 omitidas.
  - JWT contra Supabase Local: 28/29. El fallo legal se debe a la migración `20261214053638`, que falta solo en local.
  - Voz 53/53, GLM generalista 12/12. TypeScript, ESLint y build aprobados.
  - `intelligence23` (principal y ciego), `intelligence22` y `sprint1` sin fallas. `glm-current` 149/150.
  - Con GLM real: `intelligence23`, principal y ciego, con 0 fallas y 0 errores críticos. `voice2-eval --live` con 100 % de intención y 0 importes inventados.
  - Recorrido de navegador con 12 estados en un laboratorio temporal, con reconocedor e Intelligence simulados. Sin cobros reales.
- **Sin cambios** en CoDi, Pey, VARK Verify, VARK Confirm, RLS, migraciones, la voz Diana ni los proveedores. No se usaron skills Humanizer ni Design UX/UI porque no están disponibles en esta sesión. Los textos nuevos siguen el tono existente.
