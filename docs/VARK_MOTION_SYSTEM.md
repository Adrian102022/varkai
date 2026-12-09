# VARK Motion System

El movimiento señala qué acaba de aparecer, qué control respondió y qué operación sigue en curso. La barra inferior y la navegación lateral mantienen su posición durante la espera. Los importes, el texto de estado y el foco siguen siendo las señales principales.

## Tokens

| Token CSS | Duración | Uso |
| --- | --- | --- |
| `--motion-instant` | 80 ms | Compresión del botón al pulsar |
| `--motion-fast` | 100 ms | Hover, color de pestañas, desplegables y salida de una línea |
| `--motion-content` | 120 ms | Entrada del contenido de una ruta |
| `--motion-normal` | 160 ms | Diálogos, mini chat, importes y retorno del riel de autorización |
| `--motion-smooth` | 180 ms | Entrada escalonada de indicadores y gráficas |
| `--motion-emphasis` | 200 ms | Trazo de un resultado verificado |
| `--motion-stagger` | 16 ms | Separación entre las tres primeras entradas |

La curva `--motion-ease` es `cubic-bezier(0.22, 1, 0.36, 1)`. Los indicadores que giran y el medidor de voz usan interpolación lineal. `vark-motion-enter` mueve 4 px un módulo nuevo. `vark-content-enter` pasa de 94 % a 100 % de opacidad con el contenido disponible para interacción desde el primer cuadro. `vark-motion-stagger` limita la entrada a tres elementos. `vark-motion-chart` enfatiza la barra de distribución con escala y opacidad. Los números y las etiquetas se leen desde el inicio.

### Portada

La portada se ve una vez por visita, así que sus animaciones pueden durar más que las del panel. `.vark-landing` redefine los tokens solo cuando no se pide movimiento reducido: `--motion-fast` 120 ms, `--motion-smooth` 720 ms, `--motion-emphasis` 900 ms, `--motion-stagger` 90 ms y `--motion-travel` 14 px. La curva es la misma. El panel conserva los valores de la tabla anterior.

- El texto del hero entra con `vark-rise`: sube 14 px mientras gana opacidad y pierde un desenfoque de 3 px.
- El estado de cuenta llega después del texto, sus filas entran escalonadas y la doble regla se traza cuando ya entró la última fila. La secuencia dura unos 2.2 s, aunque el texto se lee mucho antes.
- Al desplazar, `vark-reveal` usa `vark-settle`, que parte de 0.4 de opacidad para que el contenido se lea aunque no llegue a entrar en vista. Con `vark-reveal-late`, el segundo panel de una pareja llega un poco después que el primero.
- Al pulsar «Ver cómo funciona», la página baja con suavidad hasta los pasos (`scroll-behavior: smooth`, solo en la portada).

## Componentes

- El asistente flotante desplaza sus accesos 2 px al pasar el cursor. El micrófono combina un indicador de actividad con un pulso discreto durante la escucha o la reproducción. Con movimiento reducido, se conservan el icono y el texto de estado.

- `MotionAmount` recibe una cadena ya formateada. Cada cambio muestra inmediatamente el importe exacto y anima su énfasis. El cálculo permanece en el dominio y el árbol accesible conserva su región de anuncio.
- `FinancialMotionStatus` admite `pending`, `processing`, `confirmed`, `failed`, `expired` y `review`. `manual` identifica el efectivo registrado. `confirmed` dibuja el check SVG exclusivamente cuando el consumidor recibe el estado verificado.
- `VoiceMotionIndicator` representa la fase con una onda gráfica. En VARK Voice, el medidor del micrófono toma amplitud del analizador de audio cada 60 ms durante la captura. La preferencia de movimiento reducido retira el medidor y conserva el estado textual.
- `DashboardSkeleton` reserva las dos regiones de indicadores dentro de Suspense. La cabecera y la navegación siguen disponibles durante la carga. El pulso es finito.
- `NavigationProgress` consume el estado pendiente de `Link` de Next.js y lo anuncia dentro del enlace. `WorkspaceTab` usa esa señal en las pestañas de Cobros y Adeudos.
- `MotionSpinner` es una señal decorativa. Debe acompañar texto que indique qué se está guardando o cargando.
- `vark-dialog` añade apertura breve a VARK Confirm y al QR de mostrador en navegadores compatibles. La revisión enfoca el título al abrir y devuelve el foco al editor al cerrar desde Intelligence. El riel de autorización sigue directamente al puntero durante el gesto. La vuelta al inicio usa una transición de 160 ms en modo normal.
- `vark-public-preview` hace entrar la vista de producto con la curva compartida. `vark-confirm-summary` enfatiza la aparición de la ficha sin retrasar el acceso al importe. Ambos prescinden de animación con movimiento reducido.

```tsx
<dl className="vark-motion-stagger">
  <StatCard label="Saldo pendiente" value={<MotionAmount value={formattedBalance} />} />
</dl>

<FinancialMotionStatus state={settlementState} announce />
<VoiceMotionIndicator state={assistantState} />
```

## Accesibilidad y ejecución

Las animaciones de entrada, pulso y ondas solo se activan con `prefers-reduced-motion: no-preference`. Con movimiento reducido se conservan textos, indicadores estáticos y contornos de foco. En Cobros, al quitar una línea sale inmediatamente del total y de los datos de revisión. La copia visual queda inerte durante la salida y se retira al terminar. Con movimiento reducido se retira de inmediato. Agregar una línea enfoca su concepto, quitarla enfoca una línea vecina y volver desde la revisión devuelve el foco al botón.

El CSS está en `app/motion.css`. El layout raíz lo importa directamente después de `globals.css`, por separado de la importación de Tailwind. El movimiento utiliza principalmente opacidad y transformaciones. Los cambios de foco, color y borde usan transiciones cortas. Los campos de formularios se conservan al actualizar cifras. Los componentes de servidor siguen renderizando en servidor y el enlace pendiente usa hidratación aislada. La guía oficial de Motion admite React 18.2 o posterior y describe su uso con Next.js. El proyecto usa React 19.3.1 y Next.js 16.4.6. Estos efectos se resolvieron con CSS, SVG y las dependencias instaladas. [Instalación de Motion](https://motion.dev/docs/react-installation)

Para VARK Verify, deriva la variante de la respuesta autorizada del servidor. Para VARK Voice, alimenta el indicador con los estados reales del asistente. La animación se limita a mostrar resultados y actividad.

## Navegación y carga

El layout de `/app` mantiene la navegación, la cabecera, el selector y el mini chat montados durante la navegación entre secciones. Cada destino conserva `negocio` en su enlace. El resaltado pendiente sigue el enlace que inició la navegación. `aria-current` representa la ruta aplicada por el router, y en móvil la sección activa suma una línea inferior. El selector muestra «Cambiando negocio…» mientras responde la acción de servidor.

Los enlaces principales usan el prefetch automático del App Router. En rutas privadas dinámicas, la respuesta de servidor sigue siendo la fuente de los datos. Si una navegación sigue pendiente tras 160 ms, el área central muestra «Cargando sección…» y bloques estáticos. Durante esa espera se ocultan las cifras y acciones del contenido anterior. La cabecera, la navegación y el mini chat siguen disponibles. El contenido nuevo se muestra en cuanto el router lo aplica. El Resumen mantiene sus límites de Suspense para los indicadores que cargan por separado. Los errores y redirecciones siguen las reglas de la ruta.

Las rutas usan señales del router y CSS local al contenido. Mantén las transiciones ordinarias por debajo de 250 ms y limita las entradas a opacidad y transformaciones. Evita capturar toda la aplicación con View Transitions o encadenar esperas antes de habilitar controles. El pulso, el giro y la onda solo representan actividad mientras los datos se renderizan y los controles permanecen disponibles. Con movimiento reducido, la interfaz mantiene los resultados, textos de carga, señales de selección y foco sin animar las entradas.

## Medición local del 4 de diciembre de 2026

Se compararon dos builds de producción en Chromium con Supabase Local. Cada build recorrió dos veces Resumen, Clientes, Adeudos, Cobros, Pagos e Intelligence por cada ancho. Se midió el primer cuadro con feedback, el cambio de URL y `aria-current`, el primer cuadro con el título nuevo, las solicitudes de Server Components y las tareas largas. El primer título y la ruta aplicada coincidieron en esta muestra.

| Ancho | Feedback mediano anterior → actual | Ruta, selección y contenido anterior → actual | Peor intervalo hasta el contenido anterior → actual |
| --- | ---: | ---: | ---: |
| 390 px | 3,5 → 4,5 ms | 100 → 73 ms | 19 → 20 ms |
| 768 px | 3 → 4 ms | 85 → 63 ms | 19 → 18 ms |
| 1440 px | 4,5 → 5 ms | 122 → 69 ms | 22 → 22 ms |

El p95 global del feedback bajó de 96 a 7 ms. El de ruta y primer contenido pasó de 286 a 109 ms. En Pagos, el feedback pasó de 56–111 ms a 4–6 ms. La transición del contenido pasó de 200 a 120 ms. Chromium registró cero tareas largas y cero cuadros perdidos estimados a 60 Hz hasta el primer contenido. Tras ese punto, en el build final, el mayor intervalo fue de 14 ms durante 220 ms adicionales de observación.

En móvil, con 700 ms de latencia simulada, Clientes pasó de estar listo a los 775 ms a los 738 ms. Antes se conservaba la página anterior hasta el cambio. Ahora aparece la espera local a los 168 ms y el mini chat pudo abrirse a los 188 ms mientras llegaban los datos. Un ensayo de `loading.tsx` global adelantó la URL, pero añadió unos 300 ms al revelar el contenido en rutas rápidas. El estado local solo cubre la espera efectiva. Las capturas y registros de la comparación están en `build/motion-qa/`.
