# VARK Motion System

El movimiento señala qué acaba de aparecer, qué control respondió y qué operación sigue en curso. La navegación mantiene su posición durante la espera. Los importes, el texto de estado y el foco siguen siendo las señales principales.

## Tokens

| Token CSS | Duración | Uso |
| --- | --- | --- |
| `--motion-instant` | 80 ms | Compresión del botón al pulsar |
| `--motion-fast` | 120 ms | Controles, desplegables y salida de una línea |
| `--motion-normal` | 200 ms | Entrada de módulo, indicador activo e importes |
| `--motion-smooth` | 300 ms | Entrada escalonada de indicadores y actividad |
| `--motion-emphasis` | 500 ms | Trazo de un resultado verificado |
| `--motion-stagger` | 36 ms | Separación entre las cuatro primeras entradas |

La curva `--motion-ease` es `cubic-bezier(0.22, 1, 0.36, 1)`. `vark-motion-enter` mueve 6 px un módulo nuevo. `vark-motion-page` usa solo opacidad para conservar la posición de acciones y campos. `vark-motion-stagger` limita la entrada a cuatro elementos. `vark-motion-chart` enfatiza la barra de distribución con escala y opacidad. Los números y las etiquetas se leen desde el inicio.

### Portada

La portada se ve una vez por visita, así que sus animaciones pueden durar más que las del panel. `.vark-landing` redefine los tokens solo cuando no se pide movimiento reducido: `--motion-fast` 200 ms, `--motion-smooth` 720 ms, `--motion-emphasis` 900 ms, `--motion-stagger` 90 ms y `--motion-travel` 14 px. La curva es la misma. El panel conserva los valores de la tabla anterior.

- El texto del hero entra con `vark-rise`: sube 14 px mientras gana opacidad y pierde un desenfoque de 3 px.
- El estado de cuenta llega después del texto, sus filas entran escalonadas y la doble regla se traza cuando ya entró la última fila. La secuencia dura unos 2.2 s, aunque el texto se lee mucho antes.
- Al desplazar, `vark-reveal` usa `vark-settle`, que parte de 0.4 de opacidad para que el contenido se lea aunque no llegue a entrar en vista. Con `vark-reveal-late`, el segundo panel de una pareja llega un poco después que el primero.
- Al pulsar «Ver cómo funciona», la página baja con suavidad hasta los pasos (`scroll-behavior: smooth`, solo en la portada).

## Componentes

- `MotionAmount` recibe una cadena ya formateada. Cada cambio muestra inmediatamente el importe exacto y anima su énfasis. El cálculo permanece en el dominio y el árbol accesible conserva su región de anuncio.
- `FinancialMotionStatus` admite `pending`, `processing`, `confirmed`, `failed`, `expired` y `review`. `manual` identifica el efectivo registrado. `confirmed` dibuja el check SVG exclusivamente cuando el consumidor recibe el estado verificado.
- `VoiceMotionIndicator` representa la fase con una onda gráfica. En VARK Voice, el medidor del micrófono toma amplitud del analizador de audio cada 60 ms durante la captura. La preferencia de movimiento reducido retira el medidor y conserva el estado textual.
- `DashboardSkeleton` reserva las dos regiones de indicadores dentro de Suspense. La cabecera y la navegación siguen disponibles durante la carga. El pulso es finito.
- `NavigationProgress` consume el estado pendiente de `Link` de Next.js y lo anuncia dentro del enlace. Las rutas dinámicas de Clientes y Adeudos conservan la pantalla anterior durante la espera.
- `MotionSpinner` es una señal decorativa. Debe acompañar texto que indique qué se está guardando o cargando.
- `vark-dialog` añade apertura breve a VARK Confirm y al QR de mostrador en navegadores compatibles. La revisión enfoca el título al abrir y devuelve el foco al editor al cerrar desde Intelligence. El riel de autorización sigue directamente al puntero durante el gesto. La vuelta al inicio usa una transición de 200 ms en modo normal.
- `vark-hero-preview` hace entrar la vista de producto con la curva compartida. `vark-confirm-summary` enfatiza la aparición de la ficha sin retrasar el acceso al importe. Ambos prescinden de animación con movimiento reducido.

```tsx
<dl className="vark-motion-stagger">
  <StatCard label="Saldo pendiente" value={<MotionAmount value={formattedBalance} />} />
</dl>

<FinancialMotionStatus state={settlementState} announce />
<VoiceMotionIndicator state={assistantState} />
```

## Accesibilidad y ejecución

Las animaciones de entrada, pulso y ondas solo se activan con `prefers-reduced-motion: no-preference`. Con movimiento reducido se conservan textos, indicadores estáticos y contornos de foco. En Cobros, al quitar una línea sale inmediatamente del total y de los datos de revisión. La copia visual queda inerte durante la salida y se retira al terminar. Con movimiento reducido se retira de inmediato. Agregar una línea enfoca su concepto, quitarla enfoca una línea vecina y volver desde la revisión devuelve el foco al botón.

El CSS está en `app/motion.css`. El layout raíz lo importa directamente después de `globals.css`, por separado de la importación de Tailwind. El movimiento utiliza principalmente opacidad y transformaciones. Los cambios de foco, color y borde usan transiciones cortas. Los campos de formularios se conservan al actualizar cifras. Los componentes de servidor siguen renderizando en servidor y la única señal nueva que requiere hidratación aislada es el enlace pendiente. La guía oficial de Motion admite React 18.2 o posterior y describe su uso con Next.js. El proyecto usa React 19.3.1 y Next.js 16.4.6. Estos efectos se resolvieron con CSS, SVG y las dependencias instaladas. [Instalación de Motion](https://motion.dev/docs/react-installation)

Para VARK Verify, deriva la variante de la respuesta autorizada del servidor. Para VARK Voice, alimenta el indicador con los estados reales del asistente. La animación se limita a mostrar resultados y actividad.
