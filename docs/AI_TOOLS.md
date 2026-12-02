# Herramientas de VARK Intelligence

| Entrada de usuario | Datos exigidos | Fuente y resultado |
| --- | --- | --- |
| Buscar cliente | Nombre. Si hay varias fichas, elegir una. | Directorio con RLS. Devuelve fichas con contacto enmascarado para distinguir coincidencias. |
| Consultar historial | Ficha vigente o nombre resuelto. | Adeudos y muestra de abonos, con enlace al historial completo. |
| Consultar saldo | Ficha vigente o nombre resuelto. | `debt_overview` devuelve el saldo y los conteos desde PostgreSQL. |
| Adeudos vencidos | General o semana anterior. | `debt_balances` con fechas de vencimiento. «Semana pasada» usa lunes a domingo previos a la fecha de Ciudad de México. |
| Ingresos, cuentas por cobrar, actividad y corte | Negocio activo, fecha del día para ingresos. | Recepciones de ventas y servicios más abonos registrados. El corte agrega saldo pendiente y actividad reciente de adeudos y abonos. |
| Estado de pago | Referencia, solicitud previa o selección. | Estado persistido en VARK Verify y enlace a la evidencia. Una simulación lleva su etiqueta. |
| Registrar cliente | Nombre válido. | Propuesta que inserta la ficha tras la confirmación. |
| Registrar adeudo | Cliente, concepto, importe exacto y vencimiento. | Propuesta con saldo actual y estimado. PostgreSQL guarda el adeudo cuando se confirma. |
| Registrar abono manual | Cliente, adeudo, importe exacto y método de recepción. | Propuesta con saldo antes y después. Usa `register_debt_payment` al confirmar. |
| Preparar cobro o solicitud CoDi | Importe y concepto. Para incluir un adeudo se exige cliente, adeudo resuelto y elección explícita de CoDi. | Borrador firmado por el alcance y abierto en Cobros. Puede incluir una partida de venta o servicio y una asignación al adeudo. |

La interfaz distingue las consultas de las operaciones propuestas. No utiliza instrucciones internas encontradas en el nombre, notas o metadatos del cliente. Un importe ambiguo como «200 o 300» debe aclararse antes de que se emita una tarjeta. Una fecha que falta se solicita al operador.
