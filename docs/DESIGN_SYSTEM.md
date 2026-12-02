# Sistema visual de VARK AI

El espacio de trabajo permite consultar cuánto queda por cobrar, encontrar una ficha y registrar un movimiento. El petróleo destaca el saldo pendiente en Resumen y los importes en la revisión. La navegación lateral usa papel y señala la sección activa en verde. Las listas reorganizan sus datos en filas apiladas para móvil.

## Colores y superficies

Los tokens viven en `app/globals.css`. Usa el rol del color de manera consistente.

| Rol | Token | Color | Uso |
| --- | --- | --- | --- |
| Fondo de trabajo | `canvas` | `#F4F1E9` | Páginas y separación entre secciones |
| Papel | `paper` | `#FFFDF7` | Formularios, listas, tarjetas y barra superior |
| Azul petróleo | `ink` | `#143238` | Texto, navegación e importes destacados |
| Azul petróleo secundario | `nav` | `#234249` | Respuesta al pasar sobre la navegación |
| Verde de acción | `action` | `#075941` | Botón principal y enlaces accionables |
| Menta | `mint` | `#B9E8CB` | Selección, importes y foco sobre petróleo |
| Verde tenue | `mist` | `#E4EFE3` | Agenda, voz y acciones seleccionadas |
| Papel cálido | `receipt` | `#F4E9D6` | Ejemplo de dictado y revisión de captura |
| Texto secundario | `muted` | `#4C615F` | Fechas, ayudas y títulos de columna |
| Borde | `line` y `field` | `#D6DED4` y `#73857C` | Separadores y límites de controles |

Los estados usan un fondo tenue con texto legible. Verde indica pagado o éxito, azul indica parcial o información, ámbar indica advertencia y rojo indica vencido o error, según el contexto. El texto del estado siempre acompaña al color.

## Tipografía, espacio y controles

- La marca usa tres barras y el nombre VARK AI. El inicio y el panel de contexto de acceso usan Georgia. Las tareas del comercio usan tipografía del sistema con títulos de 28 a 42 px, campos de 16 px e importes tabulares.
- Los controles tienen radio de 10 px y altura mínima de 48 px en acciones principales. Los paneles tienen radio de 16 px. La sombra se aplica a las superficies con interacción prioritaria.
- `ui-button-primary` destaca la acción principal. `ui-button-secondary` indica una alternativa, `ui-button-ghost` un acceso secundario y `ui-button-danger` una confirmación destructiva. `ui-input` mantiene campos de 16 px con borde visible. Las alertas anuncian el resultado sin depender solo de su color.
- Los contornos de teclado usan verde oscuro sobre las superficies claras y menta sobre azul petróleo. Las páginas privadas tienen un enlace para saltar al contenido y la navegación señala la sección activa con `aria-current`.

## Patrones de pantalla

- `WorkspaceShell` reúne Resumen, Clientes, Adeudos, Acuerdos, Asistente y Cobros bajo el negocio activo. `PageHeader` agrupa título, contexto y acciones. En móvil, las acciones rápidas aparecen entre el saldo y `DebtDistribution`. En pantallas más anchas, la gráfica y el saldo comparten fila.
- Las listas mantienen visibles la entidad, la cifra, la fecha y el estado cuando corresponde. Los importes se alinean a la derecha en escritorio. Los formularios, filtros y estados vacíos usan los mismos controles y superficies. El mensaje de un estado vacío indica qué hacer cuando hay una acción disponible.
- El acceso y la configuración inicial comparten marca, campos y alertas. La portada muestra una escena de mostrador y una libreta con datos ficticios. El texto y las acciones se leen sobre petróleo. El dictado vive en VARK Intelligence.
- VARK Confirm organiza la revisión en un resumen principal, una ficha de datos y un pie con acciones. Autorizar requiere completar el gesto o elegir y activar el botón alternativo. [Portada y Confirm](HOME_Y_CONFIRM.md)

## Movimiento

Usa entradas de 200 ms con 6 px de desplazamiento y reserva el escalonado para las cuatro primeras métricas o filas destacadas. La estructura de navegación queda sin animación de entrada. Los importes usan énfasis de opacidad sobre la cifra exacta. Los estados financieros conservan etiquetas y símbolos cuando el usuario reduce el movimiento. [VARK Motion System](VARK_MOTION_SYSTEM.md)
