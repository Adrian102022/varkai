# VARK AI

**Administra tu negocio hablando.**

VARK AI es un asistente financiero conversacional para pequeños comercios mexicanos. El MVP busca reunir el registro de adeudos, la consulta de saldos y el cobro CoDi con verificación de Pey. Este repositorio contiene el prototipo del Día 1, una pantalla local para probar voz y texto.

## Ejecutar en Windows

Abre PowerShell en la raíz del proyecto. Usa Node.js 22 o posterior y npm. La versión validada aparece en el [documento de continuidad](docs/CONTEXTO_Y_CONTINUIDAD.md).

```powershell
npm ci
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). Puedes escribir en **Tu instrucción** o pulsar **Activar micrófono**, conceder permiso y decir «Registra un adeudo de 200 pesos para Carlos». El resultado aparece en el mismo campo y puedes corregirlo. El dictado depende del navegador, sus permisos y su servicio de voz. El texto sigue disponible si el dictado falla. El prototipo funciona sin variables de entorno.

Para revisar el código y generar la compilación de producción, ejecuta estos comandos desde la raíz del proyecto.

```powershell
npm run lint
npm run build
```

Usa `npm run start` después de compilar si quieres probar esa versión localmente.

## Uso con ngrok (desarrollo remoto)

Desde el Prompt 019 solo se acepta **un** dominio de ngrok, sin comodines. Define `VARK_DEV_TUNNEL_HOST` (por ejemplo `vark-demo.ngrok-free.app`, sin `https://`) en el entorno del proceso o en `.env.local` y reinicia `npm run dev`. Después inicia el túnel con ese dominio:

```powershell
ngrok http --url=https://vark-demo.ngrok-free.app 3000
```

Publica únicamente el puerto 3000 de Next.js. No expongas Supabase, PostgreSQL, Studio ni Mailpit. La simulación de pagos solo responde desde `localhost`. El webhook de Pey y la primera prueba bancaria se describen en [Integración con Pey](docs/PEY_INTEGRATION.md).

## Supabase de desarrollo

Para usar los clientes de Supabase, copia la Project URL y la Publishable Key de `vark-ai-dev` a `.env.local` con los nombres de [.env.example](.env.example). El archivo local está excluido de Git. La pantalla de dictado puede usarse sin esta configuración.

## Documentos del proyecto

- [Protocolo para agentes](AGENTS.md)
- [Contexto y continuidad](docs/CONTEXTO_Y_CONTINUIDAD.md)
- [Historial de cambios](docs/CHANGELOG.md)
- [Integración con Pey y CoDi](docs/PEY_INTEGRATION.md)
- [VARK Confirm](docs/VARK_CONFIRM.md) y [VARK Voice](docs/VARK_VOICE.md)
- [Diseño provisional](docs/DESIGN_SYSTEM.md) y [guía UX/UI](docs/UX_UI_GUIDELINES.md)
- [Documentos maestros y estudios de referencia](VARK_AI_documentacion_v3/README_INDICE.md)
