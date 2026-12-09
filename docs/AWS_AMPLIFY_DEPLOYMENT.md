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

Configura las variables públicas antes de compilar. Next.js puede incorporarlas al JavaScript del navegador. Guarda los valores privados en el gestor de secretos del entorno de ejecución y consérvalos fuera del repositorio, del bundle y de los artefactos públicos. [Variables y secretos de Gen 3](https://docs.aws.amazon.com/amplify/latest/userguide/environment-secrets.html)

| Alcance | Variables | Cuándo configurarlas |
| --- | --- | --- |
| Público | `NEXT_PUBLIC_SITE_URL` | Origen HTTPS de la aplicación para metadatos, sitemap, registro y recuperación. Actualiza y recompila si cambia el dominio. |
| Público | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Conexión de Auth y PostgREST. Usa la clave publicable del proyecto autorizado. |
| Secreto | `SUPABASE_SERVICE_ROLE_KEY` | Servidor. Lo requieren operaciones administrativas de pagos y verificación. |
| Secretos | `PEY_API_KEY`, `PEY_WEBHOOK_SECRET` | Servidor. Solo para la integración con Pey cuando se autorice. |
| Secretos | `OPENROUTER_API_KEY`, `ELEVENLABS_API_KEY`, `CARTESIA_API_KEY` | Servidor. Solo para proveedores habilitados de Intelligence o Voice. |
| Configuración de servidor | `PAYMENT_PROVIDER`, `PEY_LIVE_PAYMENTS_ENABLED`, `PEY_API_BASE_URL`, `PEY_RECEIVING_ACCOUNT_MODE`, `PEY_BANK_ACCOUNT_ID`, `PEY_PILOT_BUSINESS_ID`, `PEY_PILOT_MAX_AMOUNT`, `PEY_QR_EXPIRATION_SECONDS` | Deja los cobros reales deshabilitados para la primera prueba. La cuenta receptora y el negocio piloto se configuran en el servidor. |
| Configuración de servidor | `VARK_AI_PROVIDER`, `VARK_AI_MODE`, `VARK_AI_MODEL`, `VARK_AI_MONTHLY_BUDGET_USD`, `OPENROUTER_BASE_URL` | El procesamiento determinista se puede evaluar con el proveedor externo apagado. El modo shadow se usa con casos ficticios. |
| Configuración de servidor | `VARK_VOICE_ENABLED`, `CARTESIA_STT_MODEL`, `CARTESIA_LANGUAGE`, `CARTESIA_TTS_MODEL`, `CARTESIA_VOICE_ID`, `ELEVENLABS_MODEL_ID`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_OUTPUT_FORMAT` | Habilita Voice y ajusta modelos solo cuando el entorno cuente con las integraciones autorizadas. |
| Solo desarrollo local | `VARK_DEV_TUNNEL_HOST`, `VARK_VERIFY_LOCAL` | Deja el túnel sin configurar y la simulación local desactivada en Amplify. |

La vista previa usa un dominio HTTPS y un proyecto Supabase autorizado. Las URLs `localhost` y `127.0.0.1` del código cubren el desarrollo y casos de prueba. Revisa el origen final de registro y recuperación antes de abrir el panel a usuarios.

## Supabase Auth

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
