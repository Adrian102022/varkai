# Preparación de VARK AI para AWS Amplify

## Plataforma y rama

Conecta el repositorio `Adrian102022/varkai` y selecciona **`release/aws-amplify`** para la primera prueba en **AWS Amplify Gen 3**. El proyecto usa Next.js 16.4.6, App Router y `proxy.ts`. Gen 3 documenta compatibilidad con Next.js 16.2 y posteriores, incluido Proxy y compilación con Node.js 24. La matriz de Amplify Hosting clásico llega a Next.js 15. [AWS Amplify Gen 3 y Hosting](https://docs.aws.amazon.com/amplify/latest/userguide/amplify-gen3-vs-amplify-hosting.html) · [Next.js SSR en Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.html) · [Next.js SSR en Hosting clásico](https://docs.aws.amazon.com/amplify/hosting/userguide/ssr-amplify-support.html)

El mínimo declarado en `package.json` es Node.js 22. Usa Node.js 24 en Amplify para coincidir con la validación local. Instala desde `package-lock.json`. La portada necesita acceso a Google Fonts durante la compilación. Usa el adaptador de Next.js de Gen 3 al configurar Amplify y conserva su salida `.amplify`. [Configuración de Next.js en Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/getting-started-next.html)

```sh
npm ci
npm run lint
npm run build
npx tsc --noEmit
```

## Variables de entorno

El inventario cubre las 27 variables de desarrollo y las adicionales que reconoce la aplicación. El archivo [`.env.aws.example`](../.env.aws.example) usa marcadores ficticios. El perfil inicial mantiene desactivados el piloto CoDi y los proveedores de IA y voz externos. Para usar el MVP completo, configura el secreto administrativo de Supabase aunque Intelligence permanezca en modo determinista.

### Compilación y servidor

- Configura cada entorno (`preview` y `production`) por separado. Los tres nombres `NEXT_PUBLIC_*` se fijan al compilar con Next.js y se usan también en el servidor. Cambiar el dominio o el proyecto de Supabase requiere recompilar. [Variables de entorno en Next.js](https://nextjs.org/docs/app/guides/environment-variables)
- Usa variables normales para ajustes sin credenciales y **Secret** para las seis credenciales de la tabla. VARK AI las lee con `process.env` en el servidor Next.js. En Gen 3 ambos tipos requieren alcance `ALL` para llegar a Next.js. `BACKEND` las reserva al backend administrado por Amplify y excluye tanto el build como Next.js en ejecución. [Alcances de variables de Amplify Gen 3](https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/var/set.html) · [Secretos en Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/environment-secrets.html)
- Un build gestionado por Amplify recibe también los secretos `ALL`. El build de VARK AI solo necesita las variables públicas. Si se compila en CI y se publica el artefacto precompilado, `var download` deja vacíos los secretos y Amplify los entrega al servidor al desplegar. Configura los secretos directamente en Amplify, fuera de `.env.production`, del repositorio y del bundle. [Build en Amplify o CI](https://docs.aws.amazon.com/amplify/latest/userguide/build-with-amplifygen3-github-actions.html)

| Variable | Tipo y fase de consumo | Configuración para AWS |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Pública · build y servidor | Obligatoria para URLs canónicas, sitemap y enlaces de Auth. Define el origen HTTPS del entorno, sin ruta. Falta en la configuración local auditada. |
| `NEXT_PUBLIC_SUPABASE_URL` | Pública · build, navegador y servidor | Obligatoria. Sustituye el origen loopback por la Project URL HTTPS del Supabase remoto autorizado. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Pública · build, navegador y servidor | Obligatoria. Usa la clave `sb_publishable_…` del mismo proyecto remoto. El código exige ese prefijo. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** · servidor | Necesaria para turnos de Intelligence, propuestas de Confirm, Voice de servidor y Pey/Verify. Conserva el nombre y usa una clave privilegiada moderna `sb_secret_…` del mismo proyecto. El valor local tiene formato JWT heredado. |
| `VARK_AI_MODE` | Normal · servidor | `glm` en producción desde el Prompt 048: GLM interpreta el habla libre y las instrucciones inequívocas siguen en el intérprete local, sin llamada al modelo. Requiere `OPENROUTER_API_KEY` con límite mensual de la clave ≤ `VARK_AI_MONTHLY_BUDGET_USD`. `deterministic`, `off` o sin definir no llaman a GLM. `shadow` es solo laboratorio y no atiende usuarios. Se lee sin distinguir mayúsculas ni espacios. [Detalle](VARK_GLM_INTEGRATION.md) |
| `OPENROUTER_API_KEY` | **Secret** · servidor | Obligatoria solo con OpenRouter en modo `glm`. Usa una credencial autorizada para ese entorno. |
| `OPENROUTER_BASE_URL` | Normal · servidor | Opcional si se usa el valor por defecto. El adaptador acepta `https://openrouter.ai/api/v1`. |
| `VARK_AI_PROVIDER` | Normal · servidor | Opcional. El valor admitido en modo `glm` es `openrouter`. |
| `VARK_AI_MODEL` | Normal · servidor | Opcional. El código admite `z-ai/glm-5.3-flash`. |
| `VARK_AI_MONTHLY_BUDGET_USD` | Normal · servidor | Opcional. Número mayor que cero y hasta 1. Valor por defecto 1. |
| `PAYMENT_PROVIDER` | Normal · servidor | `none` en el despliegue base. `pey` para un piloto autorizado. |
| `PEY_LIVE_PAYMENTS_ENABLED` | Normal · servidor | `0` en el despliegue base. `1` permite cobros reales si también se selecciona Pey y pasa la configuración. |
| `PEY_API_KEY` | **Secret** · servidor | Obligatoria para el piloto y las consultas autenticadas a Pey. Usa la credencial de la integración autorizada. |
| `PEY_WEBHOOK_SECRET` | **Secret** · servidor | Obligatorio para validar la firma del webhook existente. Conservar la asociación con la API key y el destino autorizados. |
| `PEY_API_BASE_URL` | Normal · servidor | Opcional. Único origen admitido `https://api.pey.mx`. |
| `PEY_RECEIVING_ACCOUNT_MODE` | Normal · servidor | `explicit` por defecto. Usa `api_key_default` solo con la cuenta CoDi vinculada en Pey. |
| `PEY_BANK_ACCOUNT_ID` | Normal privada · servidor | ULID obligatorio en modo `explicit`. Omite en `api_key_default`. Identificador bancario. Se puede marcar Secret para limitar su visibilidad en consola. |
| `PEY_PILOT_BUSINESS_ID` | Normal privada · servidor | UUID obligatorio para el piloto. Debe pertenecer al negocio autorizado del Supabase remoto. |
| `PEY_QR_EXPIRATION_SECONDS` | Normal · servidor | Opcional. El piloto solo admite `360`. |
| `PEY_PILOT_MAX_AMOUNT` | Normal · servidor | Opcional. Tope por solicitud entre `0.01` y `1000.00` MXN, con hasta dos decimales. Valor predeterminado `0.01`. Requiere la migración `20261214051502_pey_configurable_pilot_amount.sql` para superar un centavo. |
| `VARK_VOICE_ENABLED` | Normal · servidor | `0` en el perfil base. `1` habilita Web Speech/Vosk y los proveedores con credenciales válidas. El dictado local del navegador puede operar sin Cartesia. |
| `CARTESIA_API_KEY` | **Secret** · servidor | Obligatoria si se ofrece reconocimiento externo por Cartesia. Usa una credencial de Cartesia para ese entorno y configura el secreto administrativo de Supabase para sus reservas de uso. |
| `CARTESIA_STT_MODEL` | Normal · servidor | Opcional. El modelo de streaming admitido es `ink-2`. El código fija `ink-whisper` para el respaldo por lote. |
| `CARTESIA_LANGUAGE` | Normal · servidor | Opcional. `es` por defecto. El código también acepta `es-MX` o `es_MX`. |
| `ELEVENLABS_API_KEY` | **Secret** · servidor | Obligatoria para síntesis dinámica. Usa una credencial autorizada y configura el secreto administrativo de Supabase para sus reservas de uso. Las frases pregrabadas pueden reutilizarse sin esta clave. |
| `ELEVENLABS_VOICE_ID` | Normal · servidor | Opcional. Usa el valor por defecto del código o una voz autorizada para la cuenta. |
| `ELEVENLABS_MODEL_ID` | Normal · servidor | Opcional. El valor por defecto es `eleven_multilingual_v2`. |
| `ELEVENLABS_OUTPUT_FORMAT` | Normal · servidor | Opcional. El valor por defecto es `mp3_44100_128`. |
| `CARTESIA_TTS_MODEL` | Legado · lector de configuración del servidor | Omite. El lector aún lo valida, pero la síntesis de la aplicación va por ElevenLabs. Un valor inválido puede deshabilitar STT de Cartesia. |
| `CARTESIA_VOICE_ID` | Legado · lector de configuración del servidor | Omite. El lector aún valida el UUID, pero no lo usa para reproducir las respuestas. |
| `FREELLMAPI_API_KEY` | Solo benchmark · Secret si permanece en el laboratorio | Omite en AWS. La aplicación no lee esta clave. |
| `FREELLMAPI_BASE_URL` | Solo benchmark · loopback | Omite en AWS. Los scripts locales conservan su endpoint. Si se activa IA externa en la aplicación, usa OpenRouter. |
| `VARK_DEV_TUNNEL_HOST` | Solo desarrollo · configuración de Next y servidor | Omite en AWS. El dominio HTTPS de Amplify sustituye el túnel en `NEXT_PUBLIC_SITE_URL`. |
| `VARK_VERIFY_LOCAL` | Solo desarrollo · servidor | Omite en AWS o fija `0`. La simulación requiere desarrollo y Supabase loopback. |
| `NODE_ENV` | Gestionada por Next.js · build y servidor | `next build` y `next start` usan producción automáticamente. No se necesita una entrada en la plantilla. |

La clave publicable y la Secret key deben corresponder al mismo proyecto Supabase. Supabase está retirando las claves JWT heredadas. El cliente administrativo de VARK conserva el nombre `SUPABASE_SERVICE_ROLE_KEY` y pasa su valor al SDK de Supabase. [Tipos de claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys)

Vosk y Web Speech no requieren variables adicionales. Vosk descarga el modelo fijado por la aplicación. La confirmación y recuperación de Auth usan el origen de Supabase y la Site URL del entorno.

## Supabase Auth

Consulta el [flujo de confirmación, plantillas y SMTP](AUTH_AMPLIFY.md).

Antes de la primera vista previa, completa el [diagnóstico y procedimiento de Supabase remoto](SUPABASE_REMOTE_READINESS.md).

1. Confirma el proyecto y el estado de sus migraciones antes de habilitar escritura. Revisa RLS y prueba el aislamiento entre dos negocios con cuentas ficticias.
2. Configura **Site URL** con el origen HTTPS que corresponda al entorno. Permite la ruta exacta `/auth/confirm` en **Redirect URLs** para ese dominio. Usa un proyecto de prueba separado si la vista previa necesita un dominio distinto del origen canónico.
3. Revisa las [plantillas del repositorio](../supabase/templates/). Las dos usan `.SiteURL` y `.TokenHash` y delegan la verificación a `/auth/confirm`. Comprueba entrega de correo, enlace vencido, verificación de registro, recuperación, sesión y cierre de sesión. [URLs de redirección de Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)
4. Verifica que cookies, redirecciones de `proxy.ts` y Server Actions funcionen en el mismo origen. Las rutas autenticadas y las respuestas de Auth deben seguir fuera de cualquier caché pública.

## Pey y VARK Verify

Configura el webhook solo después de autorizar la prueba de pagos. La URL pública será `/api/webhooks/pey` en el dominio final HTTPS. El receptor valida la firma sobre el cuerpo original, comprueba el tiempo y deduplica entregas. Conserva los encabezados de Standard Webhooks y evita transformaciones del cuerpo en el proxy. Verifica estos casos con payloads ficticios antes de asignar el destino en Pey. VARK Verify necesita evidencia del proveedor para conciliar un pago. [Documentación de webhooks de Pey](https://docs.pey.mx/docs/webhooks/introduction/) · [Integración del proyecto](PEY_INTEGRATION.md)

## Comprobación de la primera vista previa

- Abre la portada y comprueba el canonical, robots, sitemap y vista de Open Graph. Desde una sesión nueva, verifica la redirección de rutas privadas y ejecuta una Server Action con datos ficticios.
- Comprueba las rutas API de Voice y Pey con solicitudes de prueba. Reproduce una frase genérica pregrabada con sesión activa para verificar el recurso estático y su presencia en el entorno SSR. Los audios se incluyen explícitamente en el trazado de Next.js.
- Comprueba manifest, iconos, instalación y el Service Worker en HTTPS. Revisa que el modo sin conexión muestre la experiencia de VARK Resilient y que las respuestas autenticadas queden fuera de la caché.
- Prueba Web Speech, el rechazo de permisos y Vosk con un navegador compatible. Vosk inicia un Web Worker con WebAssembly y descarga bajo demanda un archivo de unos 40 MB de una revisión externa fijada. Valida descarga, tamaño, SHA-256 y reutilización en caché. Si se añade una CSP, verifica que permita el origen del modelo, su redirección de descarga y los workers `blob:` usados por Vosk. El flujo ofrece revisión de texto y mantiene Cartesia como opción configurada.
- Revisa empaquetado y límites de tamaño del entorno SSR con el adaptador. La rama queda compilada localmente. La prueba en AWS, las comprobaciones con proveedores reales, la activación de CoDi y la aprobación de los borradores legales quedan pendientes.

## Recuperación

1. Si falla el build, conserva el commit y revisa el log de Amplify, la versión de Node.js, el adaptador, las fuentes y los nombres de las variables. Corrige en Git y vuelve a compilar con el lockfile.
2. Si falla la vista previa, comprueba primero el origen de Auth, Proxy, los secretos del entorno y la traza SSR. Si es la primera publicación, mantenla sin promocionar hasta que pasen las pruebas.
3. Si un despliegue ya operativo falla, restaura el último despliegue verificado de la rama y vuelve a probar Auth y las rutas API. Coordina cualquier reversión de datos por separado y verifica la compatibilidad del esquema con la versión restaurada. [Rollback en Amplify Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/instant-rollback.html)

### Activación posterior del tope comercial CoDi

1. Tras la aprobación, aplica la migración del tope configurable al proyecto Supabase autorizado y verifica la reserva SQL. La migración es compatible con el valor anterior de un centavo.
2. Publica el código preparado conservando el negocio piloto, la cuenta receptora y la vigencia de 360 segundos.
3. En Amplify Gen 3, define la variable normal de servidor PEY_PILOT_MAX_AMOUNT en production, con alcance ALL, usando punto decimal. Ejemplo: 1000.00 si la cuenta y el banco admiten ese importe. Mantén 0.01 para las primeras pruebas autorizadas. Verifica que el siguiente despliegue activo reciba el valor.
4. Para volver al alcance anterior, configura 0.01 en Amplify y activa la configuración mediante el flujo de despliegue habitual.

### Reversión del tope configurable

Si se requiere revertir la función, mantén primero el tope efectivo en 0.01 y verifica el entorno activo. Aplica el [SQL de reversión](sql/rollback-pey-configurable-pilot-amount.sql) con aprobación y como migración correctiva nueva. Restaura la definición anterior de la reserva sin borrar el historial ni tocar solicitudes existentes. La aplicación puede seguir enviando el tope de 0.01.
