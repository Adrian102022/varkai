# Ficha de autoría y procedencia

- **Autoría atribuida:** Grok
- **Base de atribución:** Atribución confirmada expresamente por el usuario.
- **Archivo original:** `investigacion_competidores_pos_vark.md`
- **Nota:** El archivo original no declara la autoría; se conserva la atribución indicada por el usuario.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---
# Investigación de competidores: plataformas de ventas, cobros y POS  
**Contexto:** VARK AI (Hackatón México 2026) – Agente financiero conversacional con voz/texto + CoDi/Pey para micro y pequeños comercios mexicanos.  
**Fecha de consulta:** 27 de noviembre de 2026  
**Alcance:** Mercado México + referentes internacionales. Hechos documentados vs. inferidos vs. propuestos.  
**Etiquetas:** DOCUMENTADO | OBSERVADO (fuentes públicas) | INFERIDO | PROPUESTO | NO VERIFICADO  

---

## 1. Resumen ejecutivo

Los competidores se agrupan en cuatro categorías:

| Categoría | Ejemplos | Fortaleza principal | Debilidad relevante para VARK |
|-----------|----------|---------------------|-------------------------------|
| Terminales / adquirencia | Clip, Mercado Pago Point | Hardware + cobro con tarjeta fácil, sin renta mensual | Poco foco en **cobranza de adeudos** y voz; gestión limitada |
| POS cloud / tablet | Loyverse, Shopify POS | Inventario + ventas multi-dispositivo | Costos de add-ons o planes; no nativos en CoDi/voz |
| POS escritorio México | Eleventa | Licencia única, offline fuerte, CFDI | Interfaz antigua, sin móvil nativo ni IA |
| ERP / pagos global | Odoo POS, Stripe, Square | Modularidad o pagos avanzados | Square no procesa en MX; Odoo caro de implementar; Stripe más developer-oriented |

**Oportunidad clara para VARK AI:**  
Ningún competidor combina de forma nativa **voz + gestión de adeudos (cuentas por cobrar) + generación de cobro CoDi verificable + confirmación automática de pago**. La mayoría se centra en la venta inmediata (POS) o en el cobro con tarjeta. La fricción de “anotar deudas en libreta / WhatsApp y después cobrar” permanece insatisfecha.

**Hipótesis de diferenciación (PROPUESTO):**  
“Administra tu negocio hablando” reduce pasos mentales y de interfaz para el dueño de micro-negocio que ya usa el celular todo el día.

---

## 2. Fichas por competidor

### C1 – Clip (México)
- **Categoría:** Terminal / POS ligero + cobros  
- **URL:** https://www.clip.mx/  
- **Público:** Comercios pequeños y medianos, móviles y fijos.  
- **Modelo de negocio (DOCUMENTADO, oct-nov 2026):**  
  - Comisión promocional frecuente: ~2.59%–2.99% + $1 + IVA por venta con tarjeta. Estándar histórica ~3.6% + IVA.  
  - Sin renta mensual. Terminales desde ~$129 (Plus 2) hasta ~$499–$599 (Ultra / Total 3) en promociones.  
  - Depósito rápido (inmediato con Clip Cuenta o <24 h).  
- **Funciones clave:** Lectores Bluetooth, standalone con impresora/SIM, catálogo, inventario con IA (en modelos altos), links de pago, Tap to Pay.  
- **UX / pantallas (OBSERVADO en sitio y material promocional):** Interfaz de cobro numérica limpia, botones grandes, color naranja característico. Diferencia clara entre cobro rápido por monto y por productos.  
- **Limitaciones para VARK:** No gestiona deudas pendientes de forma prioritaria; no es conversacional.  
- **Fuentes:** clip.mx, blog.clip.mx, shop.clip.mx, comparativas de comisiones 2026.

### C2 – Mercado Pago Point
- **Categoría:** Terminal + cuenta digital  
- **URL:** https://www.mercadopago.com.mx/  
- **Público:** Amplio (desde puestos hasta tiendas).  
- **Modelo (DOCUMENTADO):** 3.5% + IVA al contado. MSI con tasas adicionales (3–24 meses). Sin renta. Point Mini / Smart / Air. Point Tap (celular Android NFC).  
- **Funciones:** Catálogo, historial, MSI, integración con ecosistema Mercado Libre. Modo standalone o vinculado a software de gestión.  
- **UX:** App amarilla, calculadora simple, envío de comprobante por SMS/email.  
- **Limitaciones:** Cobranza de adeudos no es el centro; depende de la app de Mercado Pago.  
- **Fuentes:** mercadopago.com.mx, blogs oficiales, ayuda Point.

### C3 – Loyverse
- **Categoría:** POS cloud / tablet / móvil  
- **URL:** https://loyverse.com/es  
- **Público:** Retail, food, servicios pequeños-medianos.  
- **Modelo (DOCUMENTADO):** Núcleo **gratis de por vida** (POS, inventario básico, lealtad, multi-tienda, KDS, pantalla cliente). Add-ons en USD: historial ilimitado ~$7/mes, empleados ~$25/mes, inventario avanzado ~$25/mes por tienda.  
- **Funciones:** Offline, reportes 31 días gratis, lealtad, cocina. Integraciones con procesadores locales según país.  
- **UX:** Limpia, tablet-first, iconografía clara. Muy usada en México por ser gratis.  
- **Limitaciones en MX:** CFDI no nativo (requiere PAC externo). Sin foco en cobranza de deudas ni voz.  
- **Fuentes:** loyverse.com/pricing, comparativas México 2026.

### C4 – Shopify POS
- **Categoría:** POS omnicanal  
- **URL:** https://www.shopify.com/pos / shopify.com/mx  
- **Público:** Negocios con tienda online + física.  
- **Modelo (DOCUMENTADO México 2026):** Planes Basic ~$399 MXN/mes, Grow ~$949, Advanced ~$6,999. POS Pro adicional ~$1,590 MXN/mes por sucursal. Tarifas de tarjeta Shopify Payments ~3.3–3.5% + $3 MXN.  
- **Funciones:** Inventario unificado, clientes, devoluciones, reportes, IA (Sidekick).  
- **Limitaciones:** Costoso para micro-negocio puro físico; no es “solo cobrar deudas”.  
- **Fuentes:** shopify.com/mx/pos/precios, precios oficiales.

### C5 – Square
- **Categoría:** POS + pagos internacional  
- **URL:** https://squareup.com/  
- **Disponibilidad México (DOCUMENTADO 2026):** **No procesa pagos con tarjeta en México**. App descargable pero funciones de cobro limitadas/no disponibles. Hardware se puede importar, pero sin valor práctico local.  
- **Fortalezas globales:** Excelente UX, inventario, reportes, modos por industria, Tap to Pay.  
- **Relevancia:** Referente de diseño limpio y “free software + pay per transaction”, no competidor directo operativo.

### C6 – Eleventa
- **Categoría:** POS escritorio Windows (México)  
- **URL:** https://eleventa.com/  
- **Público:** Abarrotes, papelerías, tiendas de una o pocas cajas.  
- **Modelo (DOCUMENTADO):** Licencia única MonoCaja ~$1,499 MXN, MultiCaja ~$3,499 MXN (incluye 12 meses de actualizaciones/soporte). Renovación de soporte opcional.  
- **Funciones:** Inventario, ventas, CFDI (timbres aparte), offline fuerte, integración reciente con Point de Mercado Pago, catálogo “presto” con productos.  
- **UX:** Clásica de software de escritorio mexicano (densa, funcional). Sin app móvil nativa robusta.  
- **Limitaciones:** No cloud-first, no voz, no cobranza inteligente de adeudos.

### C7 – Odoo POS
- **Categoría:** POS dentro de ERP modular  
- **URL:** https://www.odoo.com/app/point-of-sale  
- **Modelo:** Community (gratis, self-hosted) o Enterprise (~$25–$50 USD/usuario/mes + implementación). En México, partners o soluciones empaquetadas desde ~$499 MXN/mes. Implementación típica $25k–$100k+ MXN.  
- **Funciones:** POS web/offline, inventario, contabilidad, CFDI con localización, multi-sucursal.  
- **Limitaciones:** Curva de aprendizaje y costo de implementación altos para micro-negocio.  
- **Relevancia:** Referente de modularidad y datos unificados.

### C8 – Stripe
- **Categoría:** Pagos / Terminal / API  
- **URL:** https://stripe.com/mx  
- **Disponibilidad MX (DOCUMENTADO):** Sí. Tarjetas, OXXO, transferencias, MSI, Terminal en preview (S710, WisePad 3, Tap to Pay).  
- **Modelo:** Pay-as-you-go + fees por método. Developer-first.  
- **Relevancia para VARK:** Excelente referencia de API limpia, webhooks e idempotencia. No es POS conversacional.

### Pey / CoDi (infraestructura clave de VARK)
- **DOCUMENTADO (docs.pey.mx, nov 2026):** API pública gratuita para generar QR CoDi y notificaciones push. Webhook de confirmación. Registro de CLABE (hasta 5 días hábiles). Sin comisión de la API por el momento.  
- Ideal para el flujo “crea cobro → muestra QR → confirma vía proveedor → actualiza adeudo”.

---

## 3. Matriz funcional resumida (estados)

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Eleventa | Odoo | Stripe | VARK (PROPUESTO) |
|---------|------|--------------|----------|-------------|----------|------|--------|------------------|
| Cobro tarjeta | Confirmada | Confirmada | Parcial (vía integraciones) | Confirmada | Parcial (integración) | Parcial | Confirmada | No prioritario MVP |
| Cobro CoDi / QR bancario | Parcial | Parcial | No verificada | No | No | No | No nativo | **Núcleo** |
| Gestión de adeudos / CxC | No verificada / débil | Débil | Débil | Básica | Básica | Fuerte | No | **Núcleo** |
| Voz / lenguaje natural | No | No | No | No | No | No | No | **Núcleo** |
| Offline | Limitado | Limitado | Fuerte | Parcial | Fuerte | Fuerte | Depende | Texto siempre; voz opcional |
| CFDI nativo | No (terminal) | Parcial | No | No | Sí | Sí (localización) | No | Fuera de alcance inicial |
| Multi-sucursal | Limitado | Sí | Sí | Sí (pago) | MultiCaja | Sí | Sí | Fuera de alcance MVP |
| Confirmación de pago verificada | Sí (tarjeta) | Sí | Depende | Sí | Depende | Sí | Sí | **Sí (Pey webhook/consulta)** |

---

## 4. Patrones de UX / UI observados

**Comunes en terminales (Clip, Point):**
- Pantalla de monto grande + teclado numérico.
- Botón de cobro muy visible (naranja / azul / amarillo).
- Confirmación inmediata + opción de enviar ticket digital.
- Separación clara “cobrar monto libre” vs “cobrar productos del catálogo”.

**Comunes en POS tablet (Loyverse, Shopify):**
- Grid de productos / categorías.
- Carrito lateral o inferior.
- Accesos rápidos a clientes, descuentos, reportes.
- Densidad media-alta; iconos + texto.

**Diferencia cajero vs dueño:**
- Cajero: flujo lineal, pocos clics, botones grandes.
- Dueño: dashboard, reportes, configuración, permisos.

**Estados:**
- Vacíos (“aún no tienes productos”), carga, error de red, confirmación de anulación, prevención de doble cobro.

**Accesibilidad aparente:**
- Contraste alto en terminales; tipografía legible. Poco soporte explícito de lectores de pantalla en material promocional.

---

## 5. Oportunidades y vacíos de mercado

1. **Cobranza de deudas pendientes** es el gran vacío. La mayoría de soluciones asumen venta al contado.
2. **Interfaz conversacional** casi inexistente en POS mexicanos.
3. **CoDi como medio principal** (0% comisión) poco explotado de forma inteligente con seguimiento de adeudos.
4. **Micro-negocios** (puestos, tiendas de barrio, servicios) valoran simplicidad extrema y celular; odian software de escritorio o planes caros.
5. **Confirmación real de pago** (no captura de pantalla ni “ya te pagué”) es un dolor real.

---

## 6. Ideas originales y propuestas de diseño para VARK AI

### 6.1 Principios de diseño (PROPUESTO)
- **Mobile-first, una sola mano.**
- **Voz primero, texto siempre disponible.**
- **Confirmación explícita** para cualquier mutación de dinero o cliente.
- **Estados visibles** (pendiente / pagado / fallido) además del color.
- **Español de México**, tono amable y conciso.
- Identidad sugerida del brief: fondo azul oscuro, acentos verde menta, tipografía limpia, contraste alto.

### 6.2 Pantallas mínimas MVP
1. **Dashboard / Inicio**  
   - Total cobrado hoy  
   - Saldo pendiente total  
   - Clientes con adeudo  
   - Acceso grande al agente (“Hablar con VARK”)

2. **Agente conversacional**  
   - Burbujas de chat  
   - Micrófono + teclado  
   - Tarjetas de confirmación (cliente + monto + concepto)  
   - Tarjeta de cobro (QR / enlace + estado + botón “¿Ya pagó?”)

3. **Clientes y adeudos**  
   - Búsqueda  
   - Alta rápida  
   - Historial de pagos y saldos

4. **Detalle de cobro**  
   - Estado, ID de proveedor, QR, fecha, monto aplicado

5. **Configuración mínima** (cuenta, negocio, notificaciones)

### 6.3 Flujos conversacionales clave (PROPUESTO)
```
Usuario: “Registra a Carlos con 200 pesos por el pedido de ayer”
Agente: Muestra tarjeta → “¿Confirmas: Carlos, $200, concepto ‘pedido de ayer’?” → Sí → Crea

Usuario: “Cobra los 200 a Carlos”
Agente: Consulta saldo real → “Carlos debe $200. ¿Genero el cobro CoDi?” → Sí → Muestra QR + estado pendiente

(Cliente paga) → Webhook/consulta → Agente notifica: “Pago de $200 de Carlos confirmado. Saldo actualizado.”

Usuario: “¿Cuánto cobré hoy y quién me debe?”
Agente: Respuesta basada en consultas reales a la base de datos.
```

### 6.4 Aplicaciones y extensiones posibles (post-MVP)
- Recordatorios de cobranza con tono amable (borrador → envío manual o autorizado).
- Pagos parciales y aplicación automática a varios adeudos.
- Voz de salida (síntesis) cuando el entorno lo permita.
- Integración WhatsApp como canal de recordatorios (con consentimiento).
- Dashboard simple de tendencias (día/semana) sin complejidad de BI.
- Modo “fiado inteligente”: límite de crédito por cliente y alertas.

### 6.5 Design system inicial (PROPUESTO)
- Colores: Azul oscuro (#0B1D36) + Verde menta (#2DD4A8) + Blanco / gris claro.
- Tipografía: Inter o similar, pesos 400/600/700.
- Componentes: Botones grandes (mín. 48 px), tarjetas con sombra suave, badges de estado (Pendiente / Pagado / Fallido).
- Iconografía: Outline simple, legible a tamaño pequeño.
- Feedback: Vibración + sonido opcional en confirmaciones de pago.

---

## 7. Recomendaciones para el roadmap de VARK (alineado al documento maestro)

**P0 (imprescindible para demo):**
- Auth + espacio de negocio aislado
- CRUD clientes + adeudos
- Generación de cobro Pey/CoDi + visualización de QR/enlace
- Confirmación verificada + aplicación idempotente al adeudo
- Agente de texto con herramientas de consulta y escritura con confirmación
- Dashboard básico

**P1:**
- Entrada por voz (Web Speech API) + fallback texto
- Borradores de recordatorios
- Historial y consultas de ventas/adeudos

**P2 (solo si sobra tiempo):**
- Respuestas habladas
- Export CSV
- Pagos parciales avanzados

---

## 8. Fuentes principales y limitaciones

- Sitios oficiales: clip.mx, mercadopago.com.mx, loyverse.com, shopify.com/mx, eleventa.com, odoo.com, stripe.com/mx, docs.pey.mx  
- Comparativas y blogs de 2025-2026 (comisiones, precios de terminales y planes).  
- **Limitaciones de esta investigación:**  
  - No se accedió a paneles autenticados ni demos privadas.  
  - Precios y comisiones cambian con promociones; siempre verificar en el momento de la decisión.  
  - Square no es operativo en México para cobros.  
  - No se evaluaron reseñas de usuarios de forma exhaustiva ni se realizaron pruebas de usabilidad.  
  - Capturas visuales reales de apps no se descargaron; se basó en material público y descripciones.

---

## 9. Próximos pasos sugeridos (para el equipo / otras IAs)

1. Profundizar en capturas de App Store / Play Store de Clip y Mercado Pago (flujo de cobro real).  
2. Revisar documentación completa de Pey (webhooks, estados, idempotencia, límites).  
3. Validar con 2–3 comerciantes el lenguaje natural que usarían para registrar deudas y cobrar.  
4. Definir criterios de aceptación exactos del flujo de demo del día 15.  
5. Combinar este MD con los de otras IAs (visual, auditor, coordinador) para la matriz final y el PRD.

---

**Criterio de cierre de esta entrega:** Cada afirmación importante está etiquetada o respaldada por fuente pública. Las propuestas de VARK están claramente marcadas como PROPUESTO y alineadas al alcance del MVP del documento maestro.

*Documento generado como parte del flujo de investigación paralela. Listo para consolidación con otros entregables.*
