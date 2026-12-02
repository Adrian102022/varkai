# Auditoría de VARK AI

30 de noviembre de 2026 · Codex · `D:\Hackathon` · Next.js 16.4.6 · Supabase Local

## Alcance

Se revisaron las rutas del App Router, los controles compartidos, el sistema visual y los recorridos de autenticación, negocio activo, clientes, adeudos, abonos, acuerdos, cobros e Intelligence. Se contrastó el navegador con los componentes, las acciones de servidor y las pruebas existentes. La línea base y la comprobación posterior se hicieron en Chromium integrado a 1280 × 800, 820 × 1000 y 390 × 844 px. A 320 × 720 px se revisaron además la navegación, formularios y fichas. Se usaron cuentas ficticias en loopback.

Impeccable aportó el contexto de producto y el escaneo estático. Taste y UI/UX Pro Max guiaron la prioridad de tareas y la coherencia del sistema existente. Emil Design Engineering se aplicó al foco, el diálogo y el movimiento reducido. Humanizer y Web Design Guidelines se aplicaron a los mensajes, etiquetas y estados. React Best Practices, Vercel Verification, Computer Use y Supabase apoyaron la revisión del cliente, del servidor y de las pruebas locales.

## Hallazgos y mejoras

| Prioridad | Antes | Después y evidencia |
| --- | --- | --- |
| Alta | En Intelligence, **Enviar instrucción** quedaba en `y=881` y **Consultas rápidas** en `y=979` a 390 × 844 px. La conversación vacía y varios avisos tenían prioridad sobre la captura. | El compositor precede a la voz, los atajos y el historial. El botón quedó en `y=443` y las consultas en `y=707`. A 320 × 720 px, el botón pasó de `y=1005` a `y=488`. Son coordenadas CSS medidas desde el inicio de la página. |
| Alta | Cambiar de modo vaciaba el borrador y el historial. Usar un atajo consumía el texto que se estaba redactando. | El negocio y la demo conservan borradores e historiales independientes durante la visita. Se recuperaron dos borradores diferentes al alternar. Una consulta rápida devolvió el saldo ficticio y conservó el borrador operativo una vez hidratada la página. |
| Alta | Al cancelar una propuesta con teclado, el foco caía al `body`. Una respuesta podía quedar debajo del área visible. | El título recibe el foco al abrir VARK Confirm y la instrucción lo recupera al cancelar. **Ver conversación** enfoca el historial al activarse con Enter. El diálogo ocupó los 844 px de altura y la propuesta quedó cancelada. El saldo siguió en `$1,800.00 MXN`. |
| Media | A 320 px, seis etiquetas compartían una fila y perdían separación. | La navegación usa dos filas por debajo de 23 rem. A 320 px, sus seis enlaces midieron aproximadamente 91 × 48 px con separación horizontal de 4 px. A 390 px conserva una sola fila. [WCAG sobre tamaño de objetivo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) |
| Media | Resumen mostraba primero el asistente y duplicaba dos enlaces al mismo destino cuando había voz. | Los indicadores y las acciones de cobranza se muestran primero. Se conservaron **Abrir asistente** y **Ver acuerdos** debajo de la actividad. A 390 px, los indicadores comienzan en `y=242` y las acciones en `y=558`. |
| Media | Un recurso inaccesible mostraba la página inglesa predeterminada de Next.js. | Se reutilizó la misma tarjeta que Auth para presentar **Página no disponible** e **Ir al panel**. Se comprobó el regreso con Enter, el reflujo a 320 px y la respuesta HTTP `404` tanto en una ruta inexistente como en un recurso de otro negocio. |
| Media | Cargar Intelligence repetía la verificación con Auth y la lectura de membresías. Con voz, también consultaba un total mensual que la UI no mostraba. | La página usa la sesión y membresía ya verificadas. El render evita dos llamadas duplicadas y una consulta mensual cuando la voz está activa. Cada acción de voz conserva su validación de membresía y la reserva de créditos. [Supabase `getUser()`](https://supabase.com/docs/reference/javascript/auth-getuser) |
| Media | VARK Confirm instalaba un reloj por segundo sin propuesta. En el detalle de un pago terminal seguía activo un intervalo que descartaba todos los ticks. | Cada reloj se crea solo cuando aplica. El intervalo de pago se detiene al salir de la ventana existente. Se conservaron el refresco manual, al volver a la pestaña o recuperar la conexión, y el estado verificado por el servidor. |
| Media | El nivelador de voz montaba 24 barras en reposo y seguía calculando la forma de onda con movimiento reducido. | Las barras se montan durante la captura con animación permitida. El muestreo visual se limita a una vez cada 60 ms y se detiene con `prefers-reduced-motion`. El estado textual y la captura siguen disponibles. |
| Baja | Impeccable encontró diez avisos por tamaños de texto y radios existentes que faltaban en `DESIGN.md`. | Se documentaron sus usos, incluidos los tamaños de métricas y el radio del indicador de navegación. El escaneo repetido de `app` y `components` devolvió `[]`. |

## Cobertura funcional

| Superficie | Evidencia |
| --- | --- |
| Inicio y Auth | Inicio, registro, sesión, recuperación, cambio de contraseña y pantalla de error en tres tamaños. El callback sin parámetros llegó al error localizado. Se comprobó el rechazo de una sesión ausente al entrar al asistente. Registro, JWT, aislamiento y concurrencia se ejecutaron contra Auth y PostgREST locales. |
| Incorporación | La cuenta sin membresías llegó a `/configurar-negocio`. El formulario recortó el nombre ficticio, creó el negocio y abrió Resumen con rol propietario y saldo en cero. Una cuenta con negocio fue redirigida desde el onboarding al panel. |
| Resumen | Cuatro métricas, acciones, vencimientos y actividad. Se comprobó el saldo con datos y el botón de abono deshabilitado con explicación en el negocio vacío. |
| Clientes, Adeudos y Acuerdos | Listados responsivos, filtros, fichas, formularios de alta, cuotas y abonos. En el negocio nuevo se comprobaron los estados vacíos. La suite local verificó integridad, cálculo, concurrencia y separación por negocio. |
| Cobros y Verify | Captura, historial y pagos. La revisión de efectivo mostró `$125.50 MXN` de total y `$24.50 MXN` de cambio con datos ficticios, sin confirmar. Las pruebas cubrieron firmas, eventos repetidos, persistencia y conciliación bajo concurrencia. |
| Intelligence, voz y Confirm | Ambos modos, borradores, consulta con datos, apertura del diálogo con teclado y cancelación. Se revisaron la forma de onda, estados de micrófono y síntesis, sus pruebas con dobles y la alternativa escrita. El build local se ejecutó con voz externa e inferencia externa apagadas. |

## Validaciones ejecutadas

- `npm run lint` y `npx --no-install tsc --noEmit` pasaron.
- `npm run build` reprodujo el fallo preexistente de Turbopack al iniciar el proceso hijo de PostCSS para `app/motion.css` en Windows, también fuera del entorno aislado. `npm run build -- --webpack` compiló y el build se ejecutó en loopback.
- Pasaron 93 pruebas de pagos, acuerdos, inteligencia y voz, incluida la integración con JWT reales. La suite de Auth local y las diez suites SQL pasaron. Las suites SQL terminaron con `ROLLBACK`.
- Pasaron las 13 pruebas del webhook Pey y Verify con firmas ficticias contra el build local. El primer intento carecía de la variable de prueba de la clave pública. La repetición usó la configuración local completa.
- `node tests/ui/focus-contrast.mjs` comprobó foco de 5.39:1 en claro y 10.41:1 en oscuro, además de pares de texto, estados y borde de campo.
- En las 39 combinaciones iniciales y 39 posteriores de ruta y tamaño se encontró un encabezado principal por documento visible y cero desbordamientos horizontales. La matriz incluye la redirección esperada de onboarding con una membresía existente. La consola del navegador no registró errores ni advertencias en las comprobaciones.
- La respuesta autenticada de Resumen incluyó el aviso **Cargando resumen de cobranza** en el primer fragmento HTTP y los indicadores en el quinto. La API de estado de pagos devolvió `404` para parámetros inválidos, `401` sin sesión y `404` para un pago ausente, con `private, no-store` en los tres casos.

## Archivos

| Archivo | Cambio |
| --- | --- |
| `app/not-found.tsx` | Pantalla de página no disponible en español. |
| `app/app/page.tsx` | Orden de indicadores, acciones y acceso al asistente. |
| `app/app/inteligencia/page.tsx` | Datos de disponibilidad calculados tras verificar la membresía y encabezado sin nombre duplicado. |
| `components/intelligence/panel.tsx` | Compositor, atajos, borradores por modo, enlace al historial y retorno de foco. |
| `components/workspace-shell.tsx` | Reflujo de la navegación en pantallas estrechas. |
| `components/voice/vark-voice.tsx` | Feedback de captura y preferencia de movimiento. |
| `components/confirm/vark-confirm.tsx` | Reloj solo durante una revisión y contención de desplazamiento. |
| `components/checkout/payment-auto-refresh.tsx` | Intervalo de sondeo condicionado a un pago elegible. |
| `lib/voice/actions.ts`, `lib/voice/server.ts` | Retiro del recorrido redundante de lectura. |
| `DESIGN.md`, `AUDIT.md`, `docs/CONTEXTO_Y_CONTINUIDAD.md`, `docs/CHANGELOG.md` | Sistema vigente, informe y relevo. |

## Decisiones conservadas

- Paleta, tipografía del sistema, componentes de superficie y mecanismo de movimiento. Las pantallas de Auth, Clientes, Adeudos y Acuerdos conservaron sus composiciones y acciones tras la revisión.
- Panel por negocio, sesiones verificadas, acciones de servidor, RLS, migraciones, cálculos y libro de ingresos. VARK Confirm sigue exigiendo autorización humana y VARK Verify sigue usando evidencia persistida.
- Integraciones Pey y Cartesia, retornos de login, configuración local y dependencias. Las validaciones usaron Supabase Local y cuentas ficticias. No hubo transacciones reales ni despliegues.

## Pendientes

1. **Build de Turbopack en Windows.** El modo de desarrollo operativo y el build de Webpack se comprobaron. Aislar el proceso hijo de PostCSS en una reproducción mínima antes de cambiar Next.js o Tailwind.
2. **Concepto extraído con una subordinada.** «Por mercancía que vence mañana» deja `mercancía que` en la propuesta. El usuario puede corregirla antes de autorizar. La corrección del intérprete corresponde a una regresión semántica con casos de concepto y vencimiento, fuera de los cambios visuales de esta ronda.
3. **Rendimiento en datos representativos.** El conteo de clientes con saldo recorre páginas de 250 adeudos y deduplica en servidor. Medir primero con un negocio grande antes de trasladar el conteo a PostgreSQL. Las mejoras medidas aquí son trabajo eliminado por ruta y geometría de UI. Falta una línea base comparable de LCP, INP y CLS, además del percentil 75 de campo. [Core Web Vitals](https://web.dev/articles/vitals)
4. **Accesibilidad y equipos reales.** Repetir navegación, estados de carga con red lenta y alertas con NVDA o VoiceOver. Completar Safari/iOS y Android físicos, dictado y reproducción de voz cuando haya presupuesto autorizado. El navegador integrado emula tamaños. Las pruebas con audio real quedan fuera de esta ronda.
