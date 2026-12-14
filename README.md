# VARK AI

**Administra tu negocio hablando.**

VARK AI ayuda a pequeños comercios mexicanos a registrar adeudos, consultar saldos y preparar cobros CoDi. El panel reúne expedientes de clientes, cobros en efectivo o fiado, preferencias de apariencia y un asistente de texto y voz. VARK Confirm solicita autorización para las operaciones que la requieren y VARK Verify registra pagos a partir de evidencia de Pey.

## Desarrollo

Usa Node.js 24 y npm para reproducir la compilación de la rama de publicación. El mínimo del proyecto es Node.js 22.

```powershell
npm ci
npm run dev
```

Abre [la aplicación local](http://localhost:3000). Para iniciar sesión y usar el panel, configura Supabase con [.env.example](.env.example) y usa una instancia local con el esquema de `supabase/migrations/`. Guarda los valores de desarrollo en `.env.local`. El asistente permite escribir y revisar la transcripción antes de enviarla. El acceso directo al micrófono pide permiso después de pulsarlo.

Un túnel de desarrollo puede exponer solo el puerto de Next.js. Define un único dominio, sin esquema ni comodines, en `VARK_DEV_TUNNEL_HOST`. Supabase Local, PostgreSQL, Studio, Mailpit y la simulación financiera se usan por loopback.

## Validación y compilación

```powershell
npm run lint
npm run test:intelligence
npm run test:voice
npm run test:pay
npm run test:pey
npm run test:action
npm run build
npx tsc --noEmit
```

Las suites SQL, Auth y webhook están en `tests/`. Usa una instancia local aislada, correos ficticios y llaves de ese entorno para las pruebas de integración. `tests/webhooks/pey-local.mjs` requiere el build y simula las consultas al proveedor.

## Documentación

- [Preparación para AWS Amplify Gen 3](docs/AWS_AMPLIFY_DEPLOYMENT.md)
- [Protocolo para agentes](AGENTS.md), [continuidad](docs/CONTEXTO_Y_CONTINUIDAD.md) e [historial](docs/CHANGELOG.md)
- [VARK Intelligence](docs/VARK_INTELLIGENCE.md), [VARK Customers](docs/VARK_CUSTOMERS.md) y [VARK Voice](docs/VARK_VOICE.md)
- [VARK Confirm](docs/VARK_CONFIRM.md), [Pey y CoDi](docs/PEY_INTEGRATION.md) y [guía UX/UI](docs/UX_UI_GUIDELINES.md)
- [Documentos maestros](VARK_AI_documentacion_v3/README_INDICE.md) y [borradores legales](docs/legal/)
