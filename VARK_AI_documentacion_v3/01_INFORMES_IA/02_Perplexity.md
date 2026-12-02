# Ficha de autoría y procedencia

- **Autoría atribuida:** Perplexity
- **Base de atribución:** Identificación explícita dentro del documento original.
- **Archivo original:** `perplox.md`
- **Nota:** El nombre de archivo original es `perplox.md`.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---
# Investigación profunda: competidores, ideas originales, aplicaciones y diseños

**Origen:** Perplexity (búsqueda web + brief `contexto_benchmark_pos.md`) · **Consulta:** 27-nov-2026 · **Mercado:** México
**Etiquetas:** OBSERVADO / DOCUMENTADO / INFERIDO / PROPUESTO / NO VERIFICADO (según el brief).
**Limitación:** no se abrieron apps ni paneles internos ni se vieron capturas. Todo lo de UX es INFERIDO o PROPUESTO. Las cifras vienen de páginas públicas de fabricante, a la fecha de consulta, y tienen promociones (Buen Fin).

---
## 1. Resumen ejecutivo
1. El mercado se divide en tres modelos: **terminal + comisión** (Clip, Mercado Pago), **software con suscripción/licencia** (Shopify, Loyverse, Odoo, Eleventa) y **API de pagos** (Stripe).
2. Quien cobra con tarjeta y vende con POS casi siempre vive en dos apps (terminal y gestión). La integración es la oportunidad más clara. (INFERIDO)
3. El POS de escritorio con licencia perpetua (Eleventa) sigue siendo referente en abarrotes y papelerías por precio y costumbre. (DOCUMENTADO en comparativas de terceros; validar)
4. Hueco propuesto: un POS **offline-first, con cobro agnóstico de adquirente, cierre de caja guiado y lenguaje simple** para microcomercios mexicanos.
5. Se requieren entrevistas con negocios reales antes de fijar el MVP.

---
## 2. Fichas de competidores (datos DOCUMENTADOS)

| ID | Producto | Modelo de negocio | Datos verificados en fuente | Fuente |
|---|---|---|---|---|
| C1 | Clip | Terminal (compra única) + comisión por venta | Comisión regular 2.99% + $1 + IVA; promo 2.59% + $1 en terminales. Terminales desde $249; Clip Total 3 con impresora $599 (oferta); Stand 2 (tablet) $3,499 habitual. MSI 3-12 meses con 19+ bancos. Sin renta mensual. | shop.clip.mx, clip.mx/como-funciona-clip/calculadora-clip |
| C2 | Mercado Pago (Point) | Terminal + comisión; cuenta digital | Comisión estándar 3.5% + IVA (contado). Terminal Point $449 en promoción; Point Smart 2 $4,499 (precio tachado, $449 promo); Point Air $2,999. "Tasa 0%" a nuevos usuarios con condiciones y entrega en zonas concretas. Sin renta mensual. | mercadopago.com.mx/herramientas-para-vender/lectores-point |
| C3 | Loyverse | Freemium: app POS gratis; módulos de pago | App TPV gratuita con productos, ventas y analítica. Cargos por historial ilimitado, gestión de empleados e inventario avanzado. Ej.: $25/mes por inventario avanzado (precio en USD en página en-us). | loyverse.com/es, loyverse.com/en-us/pricing |
| C4 | Shopify POS | Suscripción (POS incluido en planes) | Planes en MXN: Basic desde $299/mes (anual) o $399 mensual; Grow desde $829 anual/$949 mensual; Advanced desde $6,299 anual/$6,999 mensual. Complemento "POS Pro" +$1,590 MXN/mes. Diferencias entre fuentes por facturación anual/mensual. Tarifas online 3.5% + $3 MXN (Basic). Disponibilidad de Shopify Payments varía por país. | shopify.com/mx/pos/precios, shopify.com/mx/precios |
| C5 | Square | Plan gratis + complementos + comisión | Comparativa de Shopify cita 3.3% + 30¢ en plan gratis (USD, EE. UU.). **Disponibilidad y precios en México: NO VERIFICADO.** | shopify.com/mx/compare/shopify-vs-square |
| C6 | Eleventa | Licencia perpetua de escritorio + soporte anual | MonoCaja $1,499 MXN; MultiCaja $3,499 MXN. Un revendedor cita $479 y $959 anuales de póliza (primer año gratis) y timbres CFDI aparte ($769 por 500). Fuente de terceros: validar con Eleventa. | eleventa.com/aprender/precio-clientes-mexico; puntodeventa.com.mx |
| C7 | Odoo POS | Suscripción ERP modular / código abierto | Modo offline documentado con sincronización automática al reconectar. Integra Stripe, Worldline, Adyen. Terminales Stripe no disponibles en todos los países (comprobar México). | odoo.com/app/point-of-sale-features |
| C8 | Stripe | Pagos / API | Fuente de la búsqueda: solo la documentación Odoo menciona Stripe Terminal con cobertura limitada. **Tarifas y Terminal en México: NO VERIFICADO.** | odoo.com/documentation |

### Patrones observados entre competidores (DOCUMENTADO/INFERIDO)
- **Precio del hardware como gancho** y comisión como ingreso recurrente (Clip, MP). (INFERIDO)
- **Promociones agresivas con letra pequeña** (tasa 0%, precios tachados). Pueden frustrar la transparencia. (INFERIDO)
- **Facturación (CFDI) como costo extra** en POS de escritorio. (DOCUMENTADO en revendedor)
- **Offline como diferenciador** en soluciones de software (Odoo). Las terminales de tarjeta dependen de conectividad (Clip anuncia internet incluido). (DOCUMENTADO/INFERIDO)

### Segunda ronda sugerida
Pulpos, Alegra, Poster, SumUp, Toast, PayPal (del brief). Añadir: Aspel, Treinta y Bind ERP (propuesta; no investigadas aquí).

---
## 3. Brechas y oportunidades (INFERIDO, requiere validación)
| Brecha | Evidencia | Oportunidad |
|---|---|---|
| Dos apps separadas (cobro y gestión) | Terminales de Clip/MP son cobro; el POS completo es otro producto | Un solo flujo venta→cobro→caja |
| Comisión poco predecible (promos vs. regular) | Clip 2.59% vs 2.99% vs 3.6%; MP 3.5% | "Costo real del día" visible |
| Dependencia de internet | Terminales conectadas; Odoo destaca offline | Offline-first con cola de cobros pendientes |
| Curva de adopción en ERP | Odoo/Shopify con muchos módulos | Onboarding por giro de negocio |
| Facturación fiscal separada | Timbres aparte en Eleventa | Recordatorio y solicitud de factura en el ticket (requiere revisión fiscal) |

---
## 4. Ideas originales (PROPUESTO)
1. **Cobro agnóstico:** el POS registra el pago y deja conectar distintos adquirentes o transferencias/QR; el cajero elige "Tarjeta", "Efectivo" o "Transferencia" sin saber de procesadores.
2. **Costo real del día:** tarjeta en el panel del dueño que muestra ingresos netos tras comisiones, con alerta cuando una promo expira.
3. **Cierre de caja guiado (arqueo asistido):** asistente por denominaciones que explica diferencias y sugiere causas (devolución, propina, error de cambio).
4. **Modo "Hora pico":** interfaz reducida con los 12 productos más vendidos como botones grandes; se activa por demanda o por horario.
5. **Cola de pagos pendientes:** si falla la red, la venta queda "por confirmar", sin duplicar cobros (idempotencia conceptual), con recordatorio visible.
6. **Ticket inteligente por QR:** recibo digital + solicitud de factura + reseña + recompra, sin pedir datos personales en caja.
7. **Fiado con control:** cuentas por cobrar de clientes frecuentes (práctica común en tienditas), con límites, recordatorios por WhatsApp. (Validar demanda y privacidad.)
8. **Plantillas por giro:** abarrotes, papelería, cafetería, estética; cada una precarga categorías, impuestos y atajos.
9. **Reabasto sugerido:** lista de compras a partir de ventas recientes y mínimos; compartir con proveedor por mensaje.
10. **Rol "Aprendiz":** cajero nuevo con permisos limitados y guía contextual; descuentos y devoluciones piden PIN del dueño.

---
## 5. Aplicaciones / casos de uso
| Segmento | Caso | Funciones clave |
|---|---|---|
| Tiendita/abarrotes | Venta rápida, fiado, mucho efectivo | Lector de códigos, atajos, fiado, arqueo |
| Cafetería/comida | Pico de demanda, propinas | Modo hora pico, cuentas abiertas, propina |
| Servicios (estética, talleres) | Cobro por servicio y anticipo | Catálogo de servicios, enlaces de pago, agenda |
| Mercado ambulante / tianguis | Sin conexión estable, un teléfono | Offline, QR de transferencia, batería baja |
| Multi-sucursal pequeña | Control del dueño a distancia | Panel móvil, alertas, roles |

---
## 6. Diseño propuesto (PROPUESTO)

### 6.1 Mapa de información
- **Cajero (móvil/tablet):** Vender · Cobrar · Historial del turno · Caja · Ayuda.
- **Dueño/Admin (web + móvil):** Resumen · Ventas · Productos e inventario · Clientes · Caja y cortes · Reportes · Equipo y permisos · Configuración.

### 6.2 Pantallas clave por rol
| Rol | Pantalla | Idea |
|---|---|---|
| Cajero | Vender | Grid de atajos + búsqueda + escaneo; carrito persistente con total fijo abajo |
| Cajero | Cobrar | Un botón por método; pago mixto con saldo restante visible; confirmación clara |
| Cajero | Corte de turno | Asistente paso a paso |
| Dueño | Resumen | Ventas netas, ticket promedio, comisiones, alertas (caja con diferencia, stock bajo) |
| Dueño | Productos | Alta rápida (nombre, precio, foto, código) y carga masiva CSV |
| Admin | Equipo | Roles y bitácora de acciones sensibles |

### 6.3 Flujo principal (venta)
Abrir turno → agregar productos → (descuento con PIN si aplica) → elegir método → confirmar/imprimir/enviar ticket QR → si falla red: "pendiente", sincroniza y notifica → cierre de turno con arqueo.

### 6.4 Principios del design system
- Botones táctiles ≥ 48 px y operación con una mano; confirmación por deshacer en lugar de modales cuando la acción es reversible.
- Contraste alto (apto para sol/mostrador), jerarquía: **total** > acción principal > resto.
- Estados explícitos: vacío, cargando, offline, error recuperable, pendiente de confirmar.
- Lenguaje simple ("Dinero en caja", no "Arqueo") con glosario opcional.
- Color semántico (verde confirmado, ámbar pendiente, rojo error) + icono/texto para accesibilidad (no solo color).
- Tipografía sans-serif legible, números tabulares para importes.

### 6.5 Boceto de la pantalla "Vender" (texto)
```
+----------------------------------+
| [Buscar / escanear]   [Turno ●]  |
| [Atajos: Refresco][Pan][Leche]...|
| ------ Carrito (3) ------------- |
|  Leche 1L   x2        $48.00     |
|  Pan        x1        $12.00     |
| ------------------------------- |
| TOTAL                  $60.00    |
| [        COBRAR        ]         |
+----------------------------------+
```

---
## 7. Roadmap tentativo (PROPUESTO, priorización a validar)
- **P0:** Venta con catálogo y búsqueda, cobro efectivo/transferencia (registro), tickets, caja y corte, roles básicos, offline básico.
- **P1:** Inventario con alertas, reportes del dueño, costo real de comisiones, plantillas por giro, devoluciones con permisos.
- **P2:** Fiado, multi-sucursal, integración con adquirentes, facturación (tras revisión especializada), reabasto sugerido.

## 8. Riesgos y validación
- Cumplimiento fiscal y de datos personales: no asumir; consultar especialista.
- Pagos reales y adquirencia: fuera del alcance inicial según el brief.
- Precios cambian con frecuencia y promociones; volver a verificar antes de usarlos.
- Validación: 8-10 entrevistas a dueños/cajeros, pruebas de usabilidad con prototipo, observación de un turno real.

## 9. Pendientes NO VERIFICADO
Square y Stripe en México; capturas y UX reales de todas las apps; reseñas de usuarios; precios actuales de Odoo; condiciones completas de las promociones de Clip y Mercado Pago.

## 10. Registro de fuentes
- https://www.clip.mx/ · https://shop.clip.mx/ · https://www.clip.mx/como-funciona-clip/calculadora-clip
- https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point
- https://www.mercadopago.com.mx/blog/comisiones-terminal-point
- https://loyverse.com/es · https://loyverse.com/en-us/pricing
- https://www.shopify.com/mx/pos/precios · https://www.shopify.com/mx/precios · https://www.shopify.com/mx/compare/shopify-vs-square
- https://eleventa.com/aprender/precio-clientes-mexico · https://puntodeventa.com.mx/blog/sifo-punto-de-venta-vs-eleventa-papelerias.php
- https://www.odoo.com/app/point-of-sale-features
