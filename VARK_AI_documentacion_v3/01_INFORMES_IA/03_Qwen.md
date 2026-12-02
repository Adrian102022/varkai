# Ficha de autoría y procedencia

- **Autoría atribuida:** Qwen
- **Base de atribución:** Identificación proporcionada expresamente por el usuario.
- **Archivo original:** `Qwen.md`
- **Nota:** El cuerpo original no incluye una firma completa de autoría.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---
\# Informe de Investigación y Propuesta de Diseño: Plataformas POS y de Cobro (Mercado Mexicano)

\*Nota del Agente: Este documento ha sido estructurado como un entregable independiente listo para ser consolidado con los reportes de otras IAs. Se ha aplicado rigurosamente el sistema de etiquetas de evidencia exigido en el brief.\*

\---

\## 1. Resumen Ejecutivo y Oportunidad de Mercado

El mercado mexicano de software para negocios está polarizado. Por un lado, existen soluciones financieras móviles extremadamente simples (Clip, Mercado Pago) que resuelven el cobro pero carecen de gestión operativa. Por otro, existen ERPs/POS complejos (Odoo, Shopify, Eleventa) que requieren curva de aprendizaje, dependen de internet o tienen interfaces heredadas.

\*\*La gran brecha (Oportunidad):\*\* No existe un producto "puente" dominante en México que combine la \*\*fricción cero de un cobro móvil\*\*, la \*\*robustez de un inventario tipo Loyverse\*\*, la \*\*operación offline real tipo Eleventa\*\*, y la \*\*facturación fiscal mexicana (CFDI 4.0) automatizada\*\*.

\*\*Propuesta de Valor Central:\*\* Un sistema \*Offline-First\* y \*Modular\*, donde la interfaz se adapta al rol (Cajero vs. Dueño) y al tipo de comercio (Alto flujo/Abarrote vs. Experiencia/Boutique), eliminando la fricción de la facturación mexicana mediante integraciones nativas con WhatsApp.

\---

\## 2. Benchmarking de Competidores (Evidencia y Patrones)

A continuación, se sintetizan los hallazgos clave de los competidores iniciales, aplicando las etiquetas de evidencia.

\### 2.1. Cobros y POS Móvil (Clip, Mercado Pago)

\* \*\*Clip:\*\*

\* \`\[OBSERVADO\]\` Su app móvil prioriza el cobro y el historial. El inventario es básico (solo lista de productos).

\* \`\[DOCUMENTADO\]\` Monetiza por comisión por transacción y venta de terminales. No hay suscripción mensual para el POS básico.

\* \`\[INFERIDO\]\` Su barrera de adopción para negocios medianos es la falta de reportes financieros profundos y control de inventario multi-almacén.

\* \*\*Mercado Pago:\*\*

\* \`\[OBSERVADO\]\` La app "Cuenta" está saturada de funciones de consumidor final (préstamos, cripto, recargas), lo que diluye la experiencia del comerciante. Su módulo POS es un sub-menú.

\* \`\[INFERIDO\]\` El comerciante mexicano percibe la app como una "billetera personal" más que como un sistema de gestión de negocio.

\### 2.2. POS Omnicanal y de Inventario (Loyverse, Shopify POS)

\* \*\*Loyverse:\*\*

\* \`\[OBSERVADO\]\` Excelente gestión de inventario, variantes y modificación de pantalla para tablets (modo horizontal). Su versión gratuita es muy generosa.

\* \`\[INFERIDO\]\` Su diseño visual (UI) se siente ligeramente desactualizado (2018-2020) comparado con estándares fintech modernos, aunque su UX es sólida.

\* \*\*Shopify POS:\*\*

\* \`\[OBSERVADO\]\` Jerarquía visual impecable, tipografía limpia, estados de error muy claros.

\* \`\[DOCUMENTADO\]\` Su modelo de suscripción es costoso para el SMB mexicano promedio. \`\[INFERIDO\]\` Su dependencia de la conexión a internet para sincronizar el catálogo lo hace inviable para mercados con conectividad intermitente.

\### 2.3. Legacy y ERP (Eleventa, Odoo)

\* \*\*Eleventa:\*\*

\* \`\[OBSERVADO\]\` Interfaz de escritorio (Windows) heredada, densa, sin diseño responsivo. Sin embargo, es amado por las \*tienditas de abarrotes\* por su velocidad con teclado y operación 100% offline.

\* \`\[INFERIDO\]\` La lealtad a Eleventa demuestra que el comercio mexicano valora la velocidad y la supervivencia offline sobre la estética moderna.

\* \*\*Odoo POS:\*\*

\* \`\[DOCUMENTADO\]\` Potente, pero la configuración inicial requiere un integrador. \`\[INFERIDO\]\` Demasiado complejo para el dueño de un restaurante o boutique que quiere instalar y vender en el mismo día.

\---

\## 3. Patrones de Diseño y UX/UI (Análisis Visual)

Basado en la observación de los competidores, estos son los patrones que debemos adoptar o descartar:

| Patrón | Estado en Competidores | Decisión de Diseño \`\[PROPUESTO\]\` |

| :--- | :--- | :--- |

| \*\*Navegación Principal\*\* | Menús \*hamburguesa\* ocultos (Clip) vs. \*Bottom Navigation\* fija (Loyverse). | \*\*Bottom Navigation\*\* para móvil (máximo 5 íconos: Vender, Caja, Inventario, Clientes, Menú). En tablet, \*Sidebar\* colapsable. |

| \*\*Búsqueda y Catálogo\*\* | Buscador de texto plano. | \*\*Búsqueda Híbrida \`\[PROPUESTO\]\`\*\*: Barra de texto + Filtros rápidos por categoría (chips) + Botón de escáner de cámara/código de barras siempre visible. |

| \*\*Estados Vacíos\*\* | Mensajes genéricos ("No hay productos"). | \*\*Estados Vacíos Guiados \`\[PROPUESTO\]\`\*\*: "Aún no tienes productos. \[Toma una foto\] o \[Importa desde Excel\]". |

| \*\*Modo Oscuro\*\* | Raramente disponible o solo en configuración. | \*\*Modo Oscuro Nativo \`\[PROPUESTO\]\`\*\*: Crucial para bares, restaurantes y comercios con iluminación controlada. Reduce fatiga visual. |

| \*\*Feedback de Cobro\*\* | Pantalla de "Éxito" estática. | \*\*Micro-interacciones \`\[PROPUESTO\]\`\*\*: Animación de billete/moneda, sonido de caja registradora (opcional) y vibración háptica al confirmar pago. |

\---

\## 4. Propuesta Original: "Nexo" (Nombre Clave)

\*\*Concepto:\*\* Nexo es un sistema POS \*Offline-First\*, modular y adaptativo, diseñado específicamente para la realidad operativa y fiscal de México.

\### 4.1. Características Diferenciadoras (Innovación)

1\. \*\*Modo "Alto Flujo" vs "Modo "Asesoría" (UI Adaptativa) \`\[PROPUESTO\]\`\*\*

\* \*Alto Flujo (Abarrotes, Cafetería):\* La pantalla de venta muestra un teclado numérico gigante a la derecha, búsqueda por código de barras a la izquierda. Cero clics innecesarios.

\* \*Asesoría (Boutique, Muebles):\* La pantalla muestra el catálogo visual (grid de imágenes), fichas técnicas y opciones de personalización.

2\. \*\*Facturación "Sin Fricción" vía WhatsApp \`\[PROPUESTO\]\`\*\*

\* El problema del CFDI 4.0 en México es que el cliente no quiere dar sus datos en la caja.

\* \*Solución:\* Al terminar la venta, el sistema genera un link corto o un QR. El cliente lo escanea, llena sus datos fiscales en su propio celular, y el sistema emite la factura y se la envía por WhatsApp automáticamente. El cajero no pierde tiempo.

3\. \*\*Caja Ciega Inteligente (Anti-robo hormiga y conflictos) \`\[PROPUESTO\]\`\*\*

\* Al hacer el arqueo de cierre, el cajero \*solo\* ingresa cuánto dinero físico hay en la gaveta. El sistema calcula la diferencia (sobrante/faltante) en el panel del dueño, pero \*no\* le dice al cajero cuánto "debería" haber, evitando justificaciones en el momento y reduciendo conflictos.

4\. \*\*Sincronización "Peer-to-Peer" Local \`\[PROPUESTO\]\`\*\*

\* Si se va el internet en una tienda con 3 tablets, las tablets se sincronizan entre sí vía Wi-Fi local (LAN) para compartir el carrito y el inventario en tiempo real, sin depender de la nube. Cuando vuelve el internet, suben los cambios a la nube.

\### 4.2. Arquitectura de Información (Mapa de Pantallas)

\*\*Rol: Cajero (Tablet/Móvil)\*\*

\* \*\*Inicio (Venta):\*\* Catálogo / Carrito / Total / Botón "Cobrar".

\* \*\*Caja:\*\* Apertura (ingreso de monto inicial), Movimientos (retiros/entradas), Cierre (conteo físico).

\* \*\*Ticket/Devolver:\*\* Búsqueda por último ticket, código o teléfono.

\*\*Rol: Dueño/Admin (Web/Tablet)\*\*

\* \*\*Dashboard:\*\* Ventas del día, productos más vendidos, alertas de inventario bajo.

\* \*\*Inventario:\*\* Productos, Variantes, Proveedores, Ajustes (merma/robos).

\* \*\*Finanzas/Fiscal:\*\* Estado de cuenta, Facturas emitidas (CFDI), Comisiones de tarjetas.

\* \*\*Equipo:\*\* Permisos de cajeros, roles, auditoría de acciones.

\---

\## 5. PRD Inicial y Roadmap MVP

\### Historias de Usuario Clave (P0 - MVP)

\* \*Como cajero, quiero cobrar con pagos mixtos (efectivo + tarjeta) para que el sistema calcule el cambio exacto automáticamente.\*

\* \*Como dueño de abarrotes, quiero que el sistema funcione si se cae el internet, para no perder ventas.\*

\* \*Como negocio, quiero que al cerrar la caja el sistema me pida contar el dinero físico y me muestre si hay diferencia, para auditar a mis empleados.\*

\### Roadmap de Prioridades

| Prioridad | Funcionalidad | Justificación (Valor vs Esfuerzo) |

| :--- | :--- | :--- |

| \*\*P0\*\* | Motor de ventas, pagos mixtos, operación offline, arqueo de caja. | Núcleo innegociable. Sin esto no hay producto. |

| \*\*P0\*\* | Integración básica de facturación (RFC genérico + link a portal). | Requisito legal en México. El link evita fricción en caja. |

| \*\*P1\*\* | Inventario con alertas de stock mínimo, códigos de barras. | Aporta valor operativo inmediato al dueño. |

| \*\*P1\*\* | Reportes de ventas por hora/producto y exportación a Excel. | El dueño necesita justificar su inversión y entender su negocio. |

| \*\*P2\*\* | Lealtad/Clientes frecuentes, E-commerce integrado, Multi-sucursal. | Expansión. Requiere mayor complejidad técnica y de bases de datos. |

\---

\## 6. Principios de Diseño (Design System "Nexo")

1\. \*\*Claridad sobre Belleza:\*\* En el punto de venta, un botón debe parecer un botón. Los contrastes deben ser altos. La tipografía debe ser legible a un metro de distancia en una tablet.

2\. \*\*Tolerancia al Error:\*\* Los botones de "Cancelar Venta" o "Borrar Producto" deben estar alejados de los botones de "Cobrar". Requieren confirmación de dos pasos o un \*long-press\*.

3\. \*\*Velocidad de Un Pulgar:\*\* En móvil, las acciones críticas (Cobrar, Agregar al carrito) deben estar en la zona inferior de la pantalla (zona de confort del pulgar).

4\. \*\*Transparencia de Datos:\*\* Nunca ocultar comisiones de tarjetas o impuestos en el total final. El comerciante necesita saber cuánto dinero \*real\* va a su cuenta.

\---

\## 7. Pendientes y Validación Humana (Riesgos)

\* \`\[NO VERIFICADO\]\` \*\*Costo de adquisición (CAC):\*\* No hay datos reales sobre cuánto cuesta convencer a un usuario de Eleventa o Clip de migrar a una nueva plataforma. Se requiere entrevista a 10 dueños de negocios.

\* \`\[NO VERIFICADO\]\` \*\*Tolerancia a la Facturación por Link:\*\* Aunque es una propuesta lógica, falta validar si los clientes finales (consumidores) confían en escanear un QR para dar sus datos fiscales en lugar de dárselos al cajero.

\* \`\[INFERIDO\]\` \*\*Limitaciones de Hardware:\*\* Asumimos que los comercios tienen tablets o smartphones de gama media/baja. El diseño debe ser ligero (no usar frameworks pesados si se hace nativo, o usar Flutter/React Native optimizado).

\* \*\*Riesgo Legal/Fiscal:\*\* La integración con PACs (Proveedores de Certificación) para CFDI 4.0 en México es compleja. Se requiere asesoría legal y técnica especializada antes de prometer "facturación automática" en el marketing.

\---

\*Fin del entregable de esta IA. Listo para ser consolidado con las matrices funcionales, análisis de reseñas y hallazgos de los otros agentes del flujo de n8n.\*