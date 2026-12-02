# Ficha de autoría y procedencia

- **Autoría atribuida:** Muse
- **Base de atribución:** Atribución confirmada expresamente por el usuario.
- **Archivo original:** `Benchmark POS México.md`
- **Nota:** El archivo original no declara la autoría; se conserva la atribución indicada por el usuario.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---
# Benchmarking de plataformas de ventas y cobros para PyMEs en México
## Informe de investigación profunda — con propuestas originales de producto

**Fecha de consulta principal:** 27 de noviembre de 2026 (CST, America/Mexico_City; las páginas oficiales se rastrearon ese día, ~18:14–18:15 UTC).
**Mercado:** México. Los referentes internacionales (Shopify POS, Square, Odoo, Stripe) se usan solo para aprender patrones de diseño y modelo de negocio; **no se asume que operen o cobren en México** salvo que la fuente lo diga expresamente.
**Cómo leer este informe:** cada afirmación lleva una etiqueta:
- **OBSERVADO** — se ve directamente en una captura o interacción real documentada en esta investigación.
- **DOCUMENTADO** — una fuente atribuible (oficial o secundaria fechada) lo describe.
- **INFERIDO** — interpretación razonada, pendiente de validar con usuarios reales.
- **PROPUESTO** — decisión de diseño para nuestro producto; no es una afirmación sobre un competidor.
- **NO VERIFICADO** — sin evidencia suficiente o sin acceso en esta investigación.

**Regla aplicada:** no se inventan datos, precios, pantallas, fuentes ni métricas. Los precios cambian con promociones (Buen Fin, noviembre–diciembre 2026) y por perfil/volumen; toda cifra debe re-verificarse el día de la decisión. Cuando dos fuentes fiables discrepan, se muestra el desacuerdo en lugar de elegir una.

---

## 1. Resumen ejecutivo

### 1.1 Decisión central

**DOCUMENTADO / INFERIDO:** En México el mercado se divide en dos mundos que casi ningún competidor cubre a la vez: (a) **cobrar** — terminales y links de Clip y Mercado Pago, con comisión por venta y sin renta mensual; (b) **gestionar** — inventario, caja, clientes y facturación CFDI 4.0, donde mandan Eleventa (escritorio, pago único), Loyverse (gratis + complementos en USD) y los locales en la nube (Pulpos, Alegra). **INFERIDO:** el hueco no es "otro POS", sino un POS **mexicano, móvil, offline de verdad, con CFDI 4.0 desde la misma venta, fiado/cobranza y caja auditable**, a precio en MXN predecible y sin que el cobro con tarjeta dependa de un solo agregador.

### 1.2 Oportunidades (ordenadas por evidencia)

1. **CFDI 4.0 sin fricción desde la venta.** DOCUMENTADO: Eleventa lo ofrece desde v5.0 pero con timbres aparte y actualización manual de catálogos SAT (según comparativas); Loyverse no publica CFDI para México; Clip y Mercado Pago describen "soluciones de facturación vinculadas" sin detalle operativo en las páginas consultadas; Square no timbra CFDI. **INFERIDO:** autofacturación por QR en el ticket + factura global diaria es el diferenciador fiscal más valioso y menos copiado en el segmento micro.
2. **Offline con cola visible y reintentos.** DOCUMENTADO: Loyverse vende sin conexión pero sin devoluciones, sin alta de cliente ni de producto offline; Eleventa 6 funciona hasta 7 días sin internet; Odoo y Square sincronizan pagos offline (Square, hasta 24 h). **INFERIDO:** nadie muestra al cajero una "cola de pendientes" clara con estado por venta (pendiente / enviado / fallido / reintentar). Ahí hay producto.
3. **Fiado y cobranza de adeudos.** DOCUMENTADO: Eleventa incluye crédito a clientes; Pulpos y los POS de abarrotes lo tratan como función central. Clip/Mercado Pago/Loyverse/Shopify/Square no lo ponen en el centro de su propuesta en las páginas consultadas. **INFERIDO:** para abarrotes, papelerías y ferreterías el fiado es tan central como el cobro con tarjeta.
4. **Caja auditable para el dueño que no está en el local.** DOCUMENTADO: Loyverse tiene turnos y control de efectivo; Eleventa, cajeros y turnos; Odoo, multi-cajero con PIN. **INFERIDO:** falta el "corte ciego" (el cajero no ve el esperado antes de contar), la foto/evidencia del arqueo y la alerta inmediata al dueño por WhatsApp cuando hay diferencia.
5. **Precio en MXN, sin sorpresas por tipo de cambio ni por add-on.** DOCUMENTADO: Loyverse cobra complementos en USD; Odoo, por usuario en USD; Shopify, suscripción en MXN pero POS Pro y hardware en USD. **INFERIDO:** un precio cerrado en MXN, con lo esencial incluido, es en sí mismo una propuesta de valor en México.
6. **Operación con una mano / sin mostrador.** DOCUMENTADO: todos presumen "vende desde tu celular", pero ninguno documenta en su página principal un modo una mano, cobro por voz o venta en ruta/tianguis como flujo de primera clase. **PROPUESTO:** ver §5.

### 1.3 Limitaciones de esta investigación

- **Solo se observó en vivo la portada de Clip** (navegador de investigación, 27 nov 2026). El resto de las interfaces se evaluó a partir de páginas oficiales, ayuda y tiendas de apps rastreadas ese día; **no se creó ninguna cuenta, no se hizo ninguna compra ni se completó ningún onboarding**. Por tanto, casi toda la UX de producto es DOCUMENTADO o NO VERIFICADO, no OBSERVADO.
- **Precios en conflicto:** Clip muestra simultáneamente 2.59% (promo portada), 2.99% + $1 (blog 2026) y 3.6% (página de restaurantes, según comparativa del 19 nov 2026) según perfil, monto y fecha; Loyverse tiene importes de complementos en conflicto entre fuentes secundarias y su página oficial no expuso los importes en la lectura; Odoo muestra en su página oficial del 27 nov 2026 precios distintos a los citados por secundarias de septiembre–noviembre 2026. Se documentan los tres conflictos en §8.
- **Square y Toast no operan (pagos) en México** según las fuentes consultadas; se tratan solo como referentes de diseño.
- **Shopify Payments en México es online:** según la guía consultada (13 nov 2026), aún no procesa pagos presenciales POS en México. Es un dato crítico que debe re-verificarse antes de cualquier decisión de integración.
- Las reseñas citadas son agregados de terceros (p. ej., últimas 600 reseñas de Clip en Google Play según mexsaas, 7 nov 2026); **ninguna queja individual fue verificada** y no se extrapola de casos aislados.

---

## 2. Fichas por competidor

### 2.1 Clip — https://www.clip.mx/ — cobros / POS (México)

**Público y problema — DOCUMENTADO:** Pequeños negocios y emprendedores mexicanos que necesitan aceptar tarjeta sin renta mensual, con dinero rápido. **OBSERVADO (27 nov 2026, portada en vivo):** la navegación se organiza en tres verbos — "Cobrar / Gestionar / Crecer" — y el pie segmenta por giro (abarrotes, restaurantes, barberías, cafeterías, salón de belleza, gimnasios, joyería) y por tamaño (negocio nuevo, microempresa, PyME, empresa grande). **DOCUMENTADO:** acepta crédito, débito, sin contacto y MSI con más de 30 bancos; cuenta digital Clip Cuenta con dinero "al momento", transferencias sin costo 24/7, tarjeta, préstamos, recargas y pago de servicios.

**Monetización — DOCUMENTADO (con conflicto, ver §8):**
- Portada, **OBSERVADO 27 nov 2026:** "Comisión promo de 2.59%" y "Comisión 2.59% + $1 por venta*" en las terminales.
- Blog oficial Clip, https://blog.clip.mx/articulo/cuanto-cobra-de-comision-clip (consultado 27 nov 2026): tasa promocional 2026 de **2.99% + $1 + IVA** por transacción en cobros **superiores a $87 MXN** (nuevos usuarios desde el 15 de julio de 2026, esquema Socio Clip); en cobros inferiores, **3.5% + IVA** con tope. Ejemplo oficial: venta de $1,000 MXN → comisión total $35.84, restan $964.16. MSI con sobretasa según plazo (porcentajes no publicados en esa página).
- Promo adicional en el mismo blog: del **2 de noviembre al 31 de diciembre de 2026**, al comprar una terminal, tasa preferencial de **2.59% + $1 por todo el año**.
- Comparativa independiente (repos.mx, datos oficiales consultados 19 nov 2026): la calculadora de Clip decía 2.99% + $1 + IVA y su página de restaurantes 3.6% + IVA; el sitio no explicaba cuál aplica a quién. **INFERIDO:** la comisión real depende de perfil (nuevo/antiguo/Empresas), volumen mensual (niveles Bronce/Plata/Oro/Diamante citados por mexsaas, 7 nov 2026) y promoción vigente; **no debe citarse una sola cifra como "la comisión de Clip"**.
- Terminales (precios promocionales, cambiantes): Plus 2, Pro 2, Total 3, Ultra y Stand 2. Secundarias de noviembre 2026: Plus 2 $99–$199 ($499 lista), Ultra $349–$599, Total 3 $449–$1,099 ($4,499 lista), Stand 2 $3,499. **NO VERIFICADO:** el precio exacto de cada terminal en la tienda oficial el 27 nov 2026 (la portada en vivo no mostraba precios en la vista capturada; los "$—" del rastreo de texto no son precios).
- Sin renta mensual (repetido en portada y comparativas). **DOCUMENTADO:** Clip compró **Pulpos el 28 de octubre de 2026**, sin precio público; Pulpos conserva marca y equipo, integración gradual (mexsaas, 7 nov 2026). Clip también cobra dentro de programas ajenos, como Alegra POS.

**Módulos y alcance real — DOCUMENTADO:**
- Venta: catálogo e "Inventario con IA" (portada, OBSERVADO como rótulo; alcance real NO VERIFICADO), categorías en la pantalla del Stand 2 (imagen promocional: categorías y platos favoritos). **NO VERIFICADO:** variantes, códigos de barras, búsqueda y descuentos dentro de la app Clip.
- Cobro: tarjeta (chip, banda, sin contacto), Tap to Pay desde el celular (sin terminal, hasta $1,000 MXN por cobro según comentarios oficiales resumidos en Facebook, no verificado en la web oficial en esta lectura), links de pago, QR, MSI. **NO VERIFICADO:** pagos mixtos (efectivo + tarjeta en una misma venta), cálculo de cambio, y propinas en la app Clip.
- Posventa: **NO VERIFICADO** en las páginas consultadas: historial detallado, cancelaciones, reembolsos y devoluciones en Clip.
- Caja: **NO VERIFICADO** — no se documenta apertura/cierre/arqueo en las páginas consultadas; Clip es ante todo un cobrador, no un sistema de caja.
- Inventario: "Inventario Digital" como servicio en el pie; alcance (alertas, compras, proveedores, sucursales) **NO VERIFICADO**.
- Clientes: **NO VERIFICADO** — no se documenta CRM ni fidelización propios.
- Administración: reportes desde la app; **NO VERIFICADO:** roles, permisos, sucursales y exportaciones.
- Facturación mexicana: la portada no la promete en primer plano; Mercado Pago y Clip describen facturación como solución vinculada, sin detalle operativo en las páginas consultadas. **NO VERIFICADO** si Clip emite CFDI 4.0 nativo desde la venta. Su producto para restaurantes es **Wansoft by Clip**, distinto, con precio por cotización (repos.mx, 19 nov 2026).
- Resiliencia: las terminales Pro 2 / Total / Stand traen internet móvil; Plus 2 depende del celular por Bluetooth (repos.mx). **NO VERIFICADO:** venta offline y reintentos en la app Clip.

**UX y diseño visual — OBSERVADO (portada, 27 nov 2026):** fotografía grande a pantalla partida (mujer con café / mano pagando con tarjeta en terminal naranja), titular grande, muy poco texto. Paleta: blanco, naranja Clip y negro; terminal naranja como objeto reconocible. La pantalla de la terminal en la foto muestra solo importe ($40.00) y la instrucción "Acerca, inserta o desliza" — **una sola acción por pantalla, sin distracciones**. El menú superior colapsa Cobrar/Gestionar/Crecer como tres puertas, no como un catálogo de funciones. Los vídeos del hero no reproducían en la vista del navegador de investigación (se veía "Unable to play media"), lo que recuerda que **el hero animado no debe ser la única vía para entender el producto**. **DOCUMENTADO (blog/app):** el flujo Tap to Pay es en 4 pasos (monto → Cobrar → Pago con tarjeta → Tap to Pay → confirmación con palomita verde y "$80.00"). **NO VERIFICADO:** onboarding, alta de productos, estados vacíos/errores y accesibilidad, porque no se completó un registro (y no debe hacerse sin cuenta de prueba).

**Necesidades insatisfechas — DOCUMENTADO (con cautela):** Google Play 4.8 (~78,000 reseñas) y App Store 4.9 (~135,000) según mexsaas, 7 nov 2026; en las últimas 600 reseñas de Play, 502 de 5★ y 47 de 1–2★. Las quejas repetidas —**no verificadas caso por caso**— son: cuentas frenadas o suspendidas sin explicación, saldos retenidos (un caso citado: más de $5,000), soporte que no resuelve, fallos de la app tras actualizaciones y depósitos demorados. Los términos permitirían retener fondos en disputa hasta 180 días (nacional) / 300 días (internacional), según la misma fuente. **INFERIDO:** la queja no es la comisión, sino la **incertidumbre sobre el dinero**: cuándo llega, por qué se retiene y quién responde. Es el vacío de confianza más grande del segmento.

**Fuentes:** https://www.clip.mx/ (OBSERVADO 27 nov 2026); https://blog.clip.mx/articulo/cuanto-cobra-de-comision-clip (27 nov 2026); https://www.mexsaas.com/blog/clip-pulpos-guerra-terminales-mexico (7 nov 2026); https://www.repos.mx/contenido/repos-vs-clip (datos 19 nov 2026).

### 2.2 Mercado Pago — https://www.mercadopago.com.mx/ — cobros / cuenta digital (México)

**Público y problema — DOCUMENTADO:** Personas y negocios en México que quieren cobrar y manejar dinero en una sola cuenta: terminales Point, Link de pago, cuenta para empresas, facturación vinculada, préstamos. **OBSERVADO en la portada rastreada 27 nov 2026:** el foco es la **cuenta digital** (saldo con rendimiento hasta 12% anual, Apartados con Meli+ hasta 15%), tarjeta Debit Mastercard gratuita, transferencias, pago de servicios, recargas y retiro de efectivo; la venta a negocios aparece como suite ("Terminales POS, Links de pago, Cuenta para empresas, facturación electrónica, préstamos").

**Monetización — DOCUMENTADO:**
- **Link de pago** (página oficial, consultada vía búsqueda 27 nov 2026): solo se paga comisión cuando se vende, sin costos mensuales. Tarjeta/débito/saldo/SPEI: **al instante 3.49% + $4.00; 7 días 3.19% + $4.00; 30 días 2.95% + $4.00** (más IVA; el texto oficial suma "$4.00 + IVA por venta"). Oxxo/transferencia/efectivo: 3.49% (en la tabla) / 3.79% + $4.00 en FAQ (discrepancia interna de la propia página entre tabla y FAQ — se cita tal cual). MSI: 3 meses 4.69%, 6: 7.69%, 9: 11.19%, 12: 12.89%, 18: 19.39%, 24: 27.29%.
- **Point (terminales)** — DOCUMENTADO por secundarias coincidentes (12–25 nov 2026): **3.5% + IVA** por cobro al contado; sin renta mensual ni mínimo. Precios promocionales: Mini $79 ($499 lista), Air $329–$349 ($2,999), Smart 2 $419–$549 ($4,499 lista). Promoción citada en redes (no oficial): 2.99% + IVA en nov–dic 2026, 3.5% + IVA desde enero 2027 — **NO VERIFICADO en la web oficial**.
- Cuenta: rendimiento y Meli+ con suscripción; préstamos (Mercado Crédito) sujetos a aprobación. **NO VERIFICADO:** comisiones de retiro, de la cuenta empresas y de facturación.

**Módulos y alcance real — DOCUMENTADO:**
- Venta: la terminal Smart 2 muestra en foto las opciones Tarjeta / Código QR / Link de pago / Crédito y botón "Cobrar" (resumen de publicación, no página oficial). El "sistema de punto de venta para restaurantes" de Mercado Pago cuesta $149/mes según una guía (20 nov 2026) y trae mesas y comandas — **NO VERIFICADO en la web oficial en esta lectura**.
- Cobro: tarjeta (Visa, Mastercard, Amex, Carnet), sin contacto (NFC, Apple Pay, Google Pay, Samsung Pay), QR, vales (Edenred, Up Sí Vale, Pluxee, Toka, Tengo!), Link de pago (SPEI, Oxxo, Mercado Crédito), propinas digitales y recargas (según El Imparcial, 20 oct 2026, sobre la Smart 2). Dinero inmediato en la cuenta Mercado Pago Wallet.
- Posventa / caja / inventario / clientes: **NO VERIFICADO** en las páginas oficiales consultadas — Mercado Pago es fuerte en cobro y cuenta, no documenta un POS de gestión completo (inventario, arqueo, roles) en su portada.
- Administración: cuenta para empresas con cobros y reportes; más de 100 colaboradores con permisos diferenciados en Point (según El Imparcial). **NO VERIFICADO** en la web oficial.
- Facturación: "soluciones de facturación electrónica vinculadas con las ventas y pagos" (portada). Alcance real (CFDI 4.0 nativo, timbres, autofacturación) **NO VERIFICADO**.
- Resiliencia: Smart 2 y Air con 4G ilimitado gratuito y Wi-Fi; batería 3–4 días (según El Imparcial). **NO VERIFICADO:** venta offline en la terminal.

**UX — DOCUMENTADO:** marca azul + amarillo, manos estrechándose (apretón de manos) como símbolo; la app se abre "en minutos desde el celular". La terminal Smart 2 es Android 12, pantalla táctil de 6", impresora integrada, rollos gratuitos a solicitud. **INFERIDO:** la fortaleza visual es la **confianza por ecosistema** (Mercado Libre + cuenta con rendimiento), no la pantalla de venta. **NO VERIFICADO:** onboarding de negocio, estados de error y panel del dueño.

**Necesidades insatisfechas — DOCUMENTADO:** app 4.9 en Google Play (~15 millones de reseñas) según mexsaas, 7 nov 2026 — la calificación agregada más alta del grupo. Las quejas citadas para el segmento (en la misma fuente) son genéricas del sector (retenciones, soporte) y **no se atribuyen aquí a Mercado Pago sin evidencia propia**. **INFERIDO:** el vacío es de gestión: quien cobra con Point y crece necesita inventario, caja y CFDI sin salir del ecosistema, y hoy eso lo resuelve con otro sistema o con el POS de restaurante de $149/mes.

**Fuentes:** https://www.mercadopago.com.mx/ (27 nov 2026); https://www.mercadopago.com.mx/herramientas-para-vender/link-de-pago (vía búsqueda, 27 nov 2026); https://www.aliviane.mx/guias/terminal-para-cobrar-con-tarjeta/ (12 nov 2026); https://tumenudigital.mx/mejor-terminal-punto-de-venta (25 nov 2026); https://www.elimparcial.com/dinero/2026/10/20/la-terminal-mercado-pago-point-smart-2-ofrece-un-descuento-del-73-por-ciento-e-incluye-conectividad-ilimitada-para-cobrar-con-tarjeta/ (20 oct 2026).

### 2.3 Loyverse — https://loyverse.com/es — POS / inventario (global, referente)

**Público y problema — DOCUMENTADO:** Negocios de 1 a muchas tiendas (retail, restaurantes, cafés, food trucks, salones, abarrotes) en 170 países, más de 1,000,000 de negocios registrados, app en más de 30 idiomas. Convierte un smartphone o tablet en TPV. **INFERIDO:** su cliente ideal es el micronegocio que empieza con lo que ya tiene (su celular) y no quiere pagar suscripción por lo básico.

**Monetización — DOCUMENTADO (con conflicto en importes):**
- POS, Dashboard, pantalla de cocina (KDS) y pantalla para clientes (CDS) e integraciones: **gratis** (página oficial de precios, https://loyverse.com/es/pricing, 27 nov 2026).
- Complementos con **14 días de prueba gratuita, sin tarjeta**, cancelables en cualquier momento (página oficial). Importes: **NO VERIFICADO en la lectura oficial de hoy** (el texto extraído de la página de precios no expuso los importes). Fuentes secundarias en conflicto: (a) repos.mx (datos oficiales 29 oct 2026) y loyaltygo.io (20 nov 2026): empleados **$25 USD/mes por tienda** ($250/año), inventario avanzado **$25 USD/mes por tienda** ($250/año), historial ilimitado **$7 USD/mes por tienda** ($70/año); (b) polotab.com (jun 2026) y tumenudigital.mx (4 oct 2026): empleados **$5 USD/mes por empleado** ($50/año), historial **$5 USD/mes por tienda** ($50/año), inventario avanzado $25. **INFERIDO:** hubo un cambio de modelo (de por empleado a por tienda) entre junio y octubre de 2026; debe verificarse en la página de precios con la moneda y la fecha exactas antes de citar una cifra. Precios en USD, sin impuestos, sin precio en MXN.

**Módulos y alcance real — DOCUMENTADO (página oficial, 27 nov 2026):**
- Venta: recibos impresos o por email, descuentos, reembolsos, variantes, cuentas abiertas, tipos de pedido, impresoras de cocina, KDS y pantalla para cliente.
- Cobro: múltiples formas de pago; pagos integrados con proveedores en 30+ países (ahorran tiempo y errores) o proveedor propio por separado. **NO VERIFICADO:** qué proveedor integrado opera en México, ni comisiones en México; **INFERIDO:** sus pagos integrados no operan en la mayoría de Latinoamérica (tiendana.com, 23 nov 2026).
- Posventa: reembolsos (online; **sin devoluciones offline**, ver resiliencia), historial de ventas (limitado sin complemento).
- Caja: control de movimientos de efectivo y turnos; **NO VERIFICADO:** apertura con fondo inicial, arqueo/cierre formal y corte ciego.
- Inventario: seguimiento en tiempo real, alertas de stock bajo, órdenes de compra a proveedores, recibos de stock, transferencias entre tiendas, etiquetas de código de barras, importación/exportación CSV, variantes. Inventario avanzado (pago): órdenes de compra, valoración, traspasos, conteos y producción/recetas.
- Clientes: base de clientes, historial de compras, notas de preferencias, programa de lealtad (tarjeta con código de barras o número de teléfono).
- Administración: Back Office con analítica (ingresos, medias, beneficios, tendencias, artículos/categorías populares), exportación a hojas de cálculo, gestión de personal (reloj de entrada/salida, ventas por empleado, niveles de acceso), multi-tienda, App Marketplace e integraciones (contabilidad, ecommerce, ERP) y API.
- Facturación mexicana: **no publicada** en las páginas consultadas — **NO VERIFICADO / no disponible (documentado)**: varias comparativas señalan que no emite factura electrónica por sí sola y depende de terceros. **No asumir cumplimiento.**
- Resiliencia — DOCUMENTADO (FAQ oficial): "La aplicación Loyverse TPV funciona sin conexión también. Su aparato puede continuar haciendo ventas y trabajar con turnos incluso cuando no está conectado a Internet. Sin embargo, no todas las funciones están apoyadas sin conexión; como devoluciones, registración nueva de cliente, añadir productos y otras pocas restricciones." Además, según repos.mx (29 oct 2026), los tickets abiertos no se sincronizan entre dispositivos sin internet y no hay stock visible hasta reconectar.

**UX — DOCUMENTADO:** app móvil primero (iPhone/iPad/Android), hardware propio del negocio (impresora, escáner, cajón), pantalla para cliente que muestra el pedido. Centro de ayuda con tutoriales en 17 idiomas y chat en vivo 24/7 (este último, según polotab, habilitado al contratar un complemento de pago). **INFERIDO:** su patrón es "el celular es la caja": densidad baja, botones grandes, catálogo con fotos. **NO VERIFICADO:** onboarding, estados vacíos/errores y contraste real, porque no se usó la app.

**Necesidades insatisfechas — DOCUMENTADO:** en Google Play (actualización 20 feb 2026), una reseña citada señala que un producto sin inventario permanece listado como disponible y genera confusión; la respuesta oficial remite a las alertas de stock negativo. Comparativas (jun–nov 2026) coinciden en: no factura CFDI, complementos en USD, soporte en vivo condicionado a pago, y límites offline. **INFERIDO:** el costo real aparece al crecer (empleados + inventario + historial), y el salto de "gratis" a ~$50 USD/mes es el momento en que muchos micronegocios mexicanos re-evalúan.

**Fuentes:** https://loyverse.com/es (27 nov 2026); https://loyverse.com/es/pricing (27 nov 2026); https://play.google.com/store/apps/details?id=com.loyverse.sale&hl=es_US; https://www.repos.mx/contenido/repos-vs-loyverse (29 oct 2026); https://www.polotab.com/blog/polotab-vs-loyverse (jun 2026).

### 2.4 Shopify POS — https://www.shopify.com/pos — POS / omnicanal (internacional)

**Público y problema — DOCUMENTADO:** Retailers de una o varias tiendas, pop-ups y mercados, que ya venden (o quieren vender) online. "El poder de vender en persona respaldado por el poder de vender online". No es un POS para abarrotes: es un sistema de **comercio unificado**.

**Monetización — DOCUMENTADO:**
- **México (shopify.com/mx/precios, según guías que la consultaron 29 oct–13 nov 2026):** Basic **$399 MXN/mes** ($299 con pago anual), Grow **$949 MXN** ($829 anual), Advanced **$6,999 MXN** ($6,299 anual), Plus desde **USD 2,300/mes**. Oferta de lanzamiento: 3 días gratis y luego 3 meses a $20 MXN/mes.
- **Shopify Payments México (online):** Basic 3.5% + $3 MXN, Grow 3.4% + $3, Advanced 3.3% + $3, Plus desde 3.1% + $3; Amex/internacional +0.5 pp; pasarela externa: 2% / 1% / 0.6% / 0.2% según plan. **Crítico — DOCUMENTADO (guía 13 nov 2026):** "Shopify Payments solo sirve para vender online en México (para cobrar en una tienda física con Shopify POS necesitas…)" — la frase queda truncada en la fuente, pero la misma guía afirma que Shopify Payments en México **aún no procesa pagos presenciales (POS), ni MSI ni OXXO** (estos dos últimos sí se activan por otros medios: OXXO y MSI online se documentan en la misma guía). **NO VERIFICADO en la web oficial en esta lectura:** la tarifa presencial en México y la disponibilidad de hardware POS en México.
- **EE. UU. / global (secundarias):** POS Lite incluido en todo plan pago; **POS Pro $89 USD/ubicación/mes** ($79 anual); Plus incluye Pro hasta 20 ubicaciones. Hardware EE. UU.: lector Tap & Chip $49, terminal POS $349, kits desde $219–$459.
- **INFERIDO:** en México, Shopify POS es hoy un POS de catálogo/inventario que cobra en persona **con una pasarela externa** (p. ej., Mercado Pago) y paga el recargo por pasarela externa; no debe venderse como "Shopify cobra en tienda en México" sin verificar.

**Módulos — DOCUMENTADO (página oficial, 27 nov 2026):** venta omnicanal (tienda, online, redes, marketplaces), gestión de personal con permisos, procesamiento de pagos, inventario multi-ubicación, gestión de clientes, reportes y analítica. **DOCUMENTADO (secundarias):** catálogo único online/físico, 10 ubicaciones de inventario en Basic/Grow/Advanced, Smart Grid (cuadrícula de mosaicos personalizable), escaneo de código de barras con cámara, descuentos manuales, tarjetas regalo, reembolsos y seguimiento de efectivo en el plan incluido; **Pro añade:** cambios/devoluciones complejas, compra online/recoge en tienda, envío desde tienda, informes avanzados, personal ilimitado solo-POS, recibos impresos personalizados y previsión de demanda. **NO VERIFICADO:** caja (apertura/arqueo/cierre) como módulo formal, facturación CFDI, operación offline en México y soporte en español de México.

**UX — DOCUMENTADO:** Smart Grid como patrón central: mosaico de acciones/productos que el cajero personaliza; interfaz en tablet con soporte para mostrador. La página oficial usa fotografía editorial de retail (KOTN, Parachute, Alo, Glossier) y promete "99.9% uptime" y "Start for free — no credit card required". Rating de la app iOS: 4.5/5 (7,322 valoraciones) en la propia página. **INFERIDO:** su lección de diseño es la **cuadrícula como atajo**: lo más usado, a un toque, sin menús. Su riesgo es el contrario: depender del admin web para lo avanzado y cobrar por ubicación lo que en México se espera incluido. **NO VERIFICADO:** onboarding, estados de error y accesibilidad (no se usó el producto).

**Necesidades insatisfechas — DOCUMENTADO (secundarias):** requiere suscripción de ecommerce aunque solo se venda en persona; funciones avanzadas (lealtad, reportes profundos) dependen de apps o planes altos; modo offline "puede ser lento en entornos de alto tráfico" (ecomm.design, mar 2026); sin plan gratuito. **INFERIDO:** para la PyME mexicana sin tienda online, Shopify es caro y sobredimensionado; su valor aparece cuando el negocio ya vende online.

**Fuentes:** https://www.shopify.com/pos (27 nov 2026); https://ecommerce-avenue.com/shopify-mexico-precios/ (13 nov 2026); https://www.vitaminaonline.com.mx/e-commerce/precios-de-shopify-segun-shopify-experts.html (29 oct 2026); https://avada.io/blog/shopify-pos-pricing/; https://www.nerdwallet.com/business/software/reviews/shopify-pos.

### 2.5 Square — https://squareup.com/ — POS / cobros (internacional; NO opera pagos en México)

**Público y problema — DOCUMENTADO:** Pequeños y medianos negocios en sus países de operación (retail, alimentos y bebidas, belleza, servicios) que quieren empezar sin costo inicial y crecer en un solo ecosistema (pagos, inventario, personal, marketing, lealtad, citas, nómina, préstamos).

**Disponibilidad — DOCUMENTADO (clave):** Square **no procesa pagos con tarjeta en México**. Fuentes secundarias que citan la lista oficial de países de Square (sacscloud, 18 sep 2026; polotab, 2026; oden.food, sep 2026): solo EE. UU., Canadá, Australia, Japón, Reino Unido, Irlanda, Francia y España. México no está. No tiene sitio en pesos ni timbra CFDI 4.0. **Por tanto, todas sus tarifas y funciones se citan solo como referente de diseño y de modelo, no como opción contratable en México.**

**Monetización (EE. UU., secundarias oct–nov 2026) — DOCUMENTADO:** software Free **$0/mes por ubicación**, Plus **$49/mes**, Premium **$149/mes** (página oficial https://squareup.com/ confirma $0 / $49 / $149 por ubicación, 27 nov 2026). Procesamiento Free: presencial 2.6% + 15¢, online 3.3% + 30¢, tecleado 3.5% + 15¢; Plus/Premium bajan presencial a 2.5% / 2.4% + 15¢. Hardware oficial: Reader $59, Terminal $299, Register $899 (o $44/mes a 24 meses), Stand $149. Sin contrato; transferencias al día hábil siguiente gratis, instantáneas con comisión (~1.75–1.95%).

**Módulos — DOCUMENTADO:** app POS gratuita, biblioteca de artículos, inventario con alertas y órdenes de compra (en planes de pago), clientes y lealtad, marketing, citas, facturas/enlaces de pago, terminal virtual, nómina y turnos, reportes y Dashboard web, ~1,000 integraciones en su marketplace, KDS ($20–$30/mes por dispositivo en planes de pago), modos de restaurante (servicio rápido/completo/bar), Tap to Pay en iPhone/Android. **Resiliencia — DOCUMENTADO:** modo offline que guarda pagos con tarjeta hasta 24 horas y los procesa al reconectar, con tope por transacción.

**UX — DOCUMENTADO (página oficial, 27 nov 2026):** portada centrada en hardware (Register, Terminal, Stand, Reader, Kiosk) con precios y pago a meses; secciones "Take payments / Manage your team / Grow your customer base / Control your cash flow / Connect your favorite apps". Es el referente más claro de **"empieza gratis, crece por hardware"** y de un Dashboard único para todo. **INFERIDO:** su lección es la progresión física (lector → terminal → mostrador → kiosco) sin cambiar de software. Su límite documentado: sin modo de entrenamiento para personal nuevo (tech.co, nov 2026) y soporte telefónico restringido por plan. **NO VERIFICADO:** ninguna pantalla real de Square en esta investigación (no se usó el producto).

**Fuentes:** https://squareup.com/ (27 nov 2026); https://www.sacscloud.com/comparar/sacs-vs-square/ (18 sep 2026); https://www.polotab.com/blog/polotab-vs-square (2026); https://softwareconnect.com/reviews/square-pos/ (12 oct 2026); https://tech.co/pos-system/square-pos-review (20 nov 2026).

### 2.6 Eleventa — https://eleventa.com/ — POS escritorio (México)

**Público y problema — DOCUMENTADO:** Comercios físicos mexicanos de bajo a medio volumen — abarrotes, papelerías, farmacias, tiendas de conveniencia — que buscan cobrar rápido, controlar inventario y facturar, **sin depender de internet** y sin pagar renta mensual. Desarrollado en México desde 2001 (BAMBU CODE). "El software punto de venta más fácil y económico"; "en menos de 5 minutos estarás vendiendo".

**Monetización — DOCUMENTADO:**
- Página oficial de compra (vía búsqueda, consultada 27 nov 2026): **MonoCaja $1,699 MXN, pago único** (una computadora); **MultiCaja $3,499 MXN, pago único** (varias computadoras en red local); **eleventa 6: $129 MXN/mes en pago anual ($1,548) o $149 mes a mes** (2 dispositivos incluidos). Incluyen 12 meses de actualizaciones esenciales (Mono/Multi) y soporte preferencial.
- **eleventa 6 — DOCUMENTADO (https://eleventa.com/6):** compatible con Windows, Mac, Android e iOS; **funciona sin internet hasta 7 días** y sincroniza al reconectar; respaldo automático en la nube.
- Timbres CFDI aparte: 50 por $189, 100 por $249, 1,000 por $1,199 (secundarias, sep–nov 2026); las cancelaciones no consumen timbre (nuvvo.org, 1 sep 2026). Renovación anual de actualizaciones/soporte: $479 (Mono) / $959 (Multi) según secundarias — **NO VERIFICADO en la página oficial en esta lectura**. Fuentes secundarias antiguas citan $1,499 (precio anterior); se usa $1,699 por ser el precio de la página de compra leída en noviembre de 2026.
- Prueba: 30 días gratis (descarga sin compartir información, según portada).

**Módulos — DOCUMENTADO:**
- Venta: cobro rápido por código de barras, venta a granel (con báscula, según comparativas), productos con código, descuentos. Catálogo **eleventa Presto**: más de 190,000 productos con código de barras y nombres ya listos, actualizado a diario (portada).
- Cobro: efectivo y tarjeta vía **integración con Mercado Pago** (registra el pago automáticamente, sin captura manual); recargas electrónicas y pago de servicios. **NO VERIFICADO:** QR, links, pagos mixtos y cambio dentro de Eleventa.
- Posventa: **NO VERIFICADO en detalle** en las páginas consultadas (devoluciones/cancelaciones no documentadas en la portada).
- Caja: cajeros y turnos (eleventa 6); control de efectivo. **NO VERIFICADO:** arqueo/cierre formal y corte ciego.
- Inventario: actualización instantánea, avisos de existencias bajas, historial de movimientos, carga desde Excel, venta a granel. **No documentado:** lotes/caducidades ni variantes talla/color (pulpos.com, 27 oct 2026: "no aparecen en su página de inventario").
- Clientes: crédito a clientes / fiado (módulo histórico de Eleventa, según comparativas); gestión de clientes. Alcance real **NO VERIFICADO en la portada actual**.
- Administración: reportes; app **Pulso eleventa** (antes solo lectura de ventas/reportes en móvil; en eleventa 6 la app ya vende/administra, según la página de eleventa 6). MultiCaja solo en red LAN; **sin multi-sucursal real** (dos tiendas en calles distintas no comparten inventario). Exportación a Excel; sin asientos contables automáticos (programascontabilidad.com).
- Facturación: **CFDI 4.0 desde v5.0**, timbres aparte; catálogos SAT con actualización manual o por parche (según comparativas). **Sin autofacturación por QR** según una comparativa de farmacias (puntodeventa.com.mx, nov 2026) — **NO VERIFICADO en la web oficial**.
- Resiliencia: **offline nativo** (base de datos local en Windows); eleventa 6 hasta 7 días sin internet. Es su mayor fortaleza documentada.

**UX — DOCUMENTADO:** software de escritorio Windows (7–11) con instalador; la promesa es "descárgalo, cómpralo en 1 solo pago". La portada actual (27 nov 2026) ya presenta eleventa 6 como "la nueva era": administrar "desde donde estés, incluso sin internet". **INFERIDO:** su patrón es el de la **caja de mostrador**: teclado y escáner primero, pantalla densa, todo a la vista. Su deuda es la contraria: acceso remoto solo a reportes en la versión clásica, y una segunda sucursal que rompe el modelo. **NO VERIFICADO:** pantallas reales, onboarding y accesibilidad (no se instaló el software).

**Necesidades insatisfechas — DOCUMENTADO (comparativas 2026):** vive en una PC (si se descompone, ahí estaba el negocio); sin ventas desde el móvil en la versión clásica; sin sucursales con inventario único; sin contabilidad ni compras a proveedores integradas; renovación anual con precio no publicado en la lista oficial; catálogos SAT manuales. **INFERIDO:** Eleventa es el competidor a batir en abarrotes, y su punto débil es exactamente la nube + multi-sucursal + CFDI sin fricción.

**Fuentes:** https://eleventa.com/ (27 nov 2026); https://eleventa.com/6; https://eleventa.com/comprar (vía búsqueda, 27 nov 2026); https://daniel-pereda.dev/blog/punto-de-venta-para-abarrotes (18 nov 2026); https://nuvvo.org/blog/eleventa-vs-nuvvo.html (1 sep 2026); https://programascontabilidad.com/comparativas-de-software/alegra-vs-eleventa-mexico/.

### 2.7 Odoo POS — https://www.odoo.com/app/point-of-sale — POS / ERP (global)

**Público y problema — DOCUMENTADO:** Retailers, restaurantes y servicios que quieren POS + ERP en un solo sistema: inventario, contabilidad, CRM, ecommerce y lealtad compartiendo la misma base de datos. "Complex meets intuitive… anyone can master it in minutes". 28 millones de usuarios (página oficial).

**Monetización — DOCUMENTADO (con conflicto):**
- Página oficial de precios https://www.odoo.com/pricing (rastreo 27 nov 2026): **One App Free $0** (una app, usuarios ilimitados, Odoo Online, para siempre, con sus dependencias incluidas); **Standard USD 16.90/usuario/mes** en el primer año con facturación anual (USD 21.10 mensual) — todas las apps, hosting, soporte y mantenimiento incluidos; **Custom USD 32.00/usuario/mes** anual (USD 40.00 mensual) — añade Studio, IA, multi-compañía y API externa; Light User USD 5.90.
- **CONFLICTO:** secundarias que leyeron la misma página entre septiembre y noviembre de 2026 citan Standard **$31.10** ($38.90 mensual) y Custom **$61.00** ($76.20 mensual), con primer año a $24.90/$49.00. La diferencia es grande y no se explica en las fuentes; puede ser cambio de precios, variación por región o por versión (Odoo 20, estable desde sep 2026). **Se cita la página oficial leída el 27 nov 2026 como referencia y se marca el conflicto; debe re-verificarse antes de presupuestar.** No incluye: implementación/Success Packs, hosting Odoo.sh, créditos de SMS/IA ni mantenimiento de código propio.
- Community Edition: código abierto, gratis, autoalojado.

**Módulos — DOCUMENTADO (página oficial, 27 nov 2026):** venta personalizada, programas de lealtad (puntos, recompensas, gift cards, eWallet, cupones, promociones), múltiples métodos de pago, filtro por categorías de producto, auto-pedido (kiosco y desde el móvil del cliente), click-and-collect, pantallas de preparación, multi-cajero con insignias o PIN, facturación flexible (impresa, por email o QR), pagos offline que se sincronizan al reconectar, inventario/RFID, multi-tienda, contabilidad y ecommerce nativos, integración con Stripe/Adyen/Worldline/Square como procesadores. **NO VERIFICADO:** CFDI 4.0 mexicano nativo (Odoo tiene localización mexicana vía partners, pero no se verificó en la página oficial en esta lectura); caja formal (arqueo/cierre) y fiado como módulos estándar.

**UX — DOCUMENTADO:** interfaz web que corre en tablet, laptop, escritorio y máquinas industriales; sincroniza con escáneres y básculas; "Interface that has it all". **INFERIDO:** su patrón es el **backoffice total**: todo está, pero todo exige configuración; el costo no es la licencia, es la implementación (partners citan $9,000–$30,000 USD según tiendas, octurasolutions.com). **NO VERIFICADO:** onboarding, estados de error y accesibilidad (no se usó el producto).

**Necesidades insatisfechas — DOCUMENTADO (secundarias):** la gratuidad de "una app" se acaba al instalar la segunda (salto a Standard por usuario); Standard no permite código propio; la implementación y la curva de aprendizaje son el costo oculto. **INFERIDO:** para una PyME mexicana sin equipo técnico, Odoo es potente pero sobredimensionado; su lección es la **integración real** (el stock baja en tienda y en línea a la vez porque es la misma base de datos), no la suma de integraciones.

**Fuentes:** https://www.odoo.com/app/point-of-sale (27 nov 2026); https://www.odoo.com/pricing (27 nov 2026); https://www.posusa.com/odoo-pos-review/ (oct 2026); https://ecosire.com/blog/odoo-pos-vs-square-toast-clover-lightspeed-2026.

### 2.8 Stripe — https://stripe.com/mx — pagos / checkout (México; no es un POS)

**Público y problema — DOCUMENTADO:** Empresas (desde startups hasta grandes) que aceptan pagos online o en persona y necesitan infraestructura programable: Payments, Terminal, Billing, Radar, Connect, Tax. No es un POS para el mostrador: es la **infraestructura sobre la que se construye** un cobro. 135+ monedas, 99.999% de uptime histórico, USD 1.9 B en volumen 2025 (página oficial).

**Monetización — DOCUMENTADO (página oficial de precios MX, rastreo ~24 nov 2026):** sin comisiones mensuales ni de instalación en el plan Estándar. **Tarjeta nacional 3.6% + MXN 3.00** por transacción exitosa; internacional +0.5%; conversión de moneda +2%; disputa **MXN 150.00**; OXXO 4% + $3.00 y SPEI $7.00 + IVA (según guías que citan la página oficial, may–oct 2026). **Terminal (presencial): 3.6% + MXN 3.00** por cargo, +0.5% internacional, +MXN 2.00 por autorización Tap to Pay; lectores: BBPOS WisePad 3 **MXN 899.00 sin IVA**, Reader S710 **MXN 5,199.00 sin IVA**. Productos adicionales: Billing +0.7% del volumen, Radar desde MXN 0.95 por transacción revisada, Tax 0.5%. **Todas las comisiones excluyen el IVA** (página oficial). Plan Personalizado por volumen.

**Módulos — DOCUMENTADO:** Checkout y Payment Links sin código desde el Dashboard; API/SDK; pagos recurrentes (Billing); Terminal con gestión de flota en la nube; métodos locales (OXXO, SPEI, MSI); Radar antifraude; Sigma/reportes. **NO APLICA como POS:** no tiene catálogo, inventario, caja, clientes ni facturación CFDI propios. **INFERIDO:** Stripe es el candidato natural como **procesador** de nuestro producto (o uno de ellos), no como competidor de mostrador.

**UX — DOCUMENTADO:** Dashboard sin código para facturación, links y pagos presenciales; documentación y depuración para desarrolladores. **INFERIDO:** su lección es la **claridad de la tarifa** (una cifra, sin letra chica) y la **confiabilidad medida** (uptime publicado). Su límite para la PyME es el contrario: exige saber integrar o pagar a quien integre.

**Fuentes:** https://stripe.com/mx (27 nov 2026); https://stripe.com/mx/pricing (vía búsqueda, rastreo 24 nov 2026); https://platformdtc.com/es/fees/stripe/mexico (31 oct 2026).

### 2.9 Segunda ronda (breve; solo si hay fuentes claras)

| Competidor | Qué es (DOCUMENTADO) | Precio (DOCUMENTADO, secundarias) | Nota para México |
|---|---|---|---|
| **Pulpos** (pulpos.com) | POS en la nube hecho en México: venta, inventario, CFDI 4.0, catálogo en línea. Comprado por Clip el 28 oct 2026, conserva marca/equipo. | $89–$599/mes pago anual; $129–$859/mes mensual, + IVA (mexsaas, 7 nov 2026). | El rival local más completo; cobra con Clip (su dueña). |
| **Alegra POS** | Módulo POS del ecosistema contable Alegra (13+ países); fortaleza: contabilidad integrada; cobra con Clip. | Desde $149–$199 MXN/mes (mexsaas / pulpos.com, oct–nov 2026). | Sin catálogo en línea en el POS, según Pulpos. |
| **Poster** | POS en la nube para restaurantes/cafés, popular en LatAm por interfaz limpia y precio accesible. | ~$495–$1,179 MXN/mes (mexsaas, 7 nov 2026); otra fuente: desde $549 MXN/mes. | Sede fuera de México; CFDI según listados, **NO VERIFICADO en su web oficial**. |
| **SumUp** | Terminales y cobro en Europa/LatAm (Brasil, Chile, Colombia, Perú). | **NO VERIFICADO** para México en esta ronda. | No se asume operación en México. |
| **Toast** | POS para restaurantes (EE. UU.), hardware propietario, ~189,000 locales. | ~$69+/local/mes + procesamiento (secundarias EE. UU.); ~$10,500 MXN/mes por local según mexsaas. | **No disponible en México** según secundarias (polotab, jun 2026). Solo referente de restaurante. |
| **PayPal** | Pagos online y POS (Zettle en algunos mercados). | Listado mexsaas: 3.95% + $4 MXN por pago nacional, + IVA. | **NO VERIFICADO en la web oficial** en esta ronda; no se asume POS en México. |

---

## 3. Matriz comparativa funcional

**Estados:** ✅ Confirmada (documentado) · ◐ Parcial (documentado, con límites) · ❌ No disponible (documentado) · ❓ No verificada · — No aplica.
**Evidencia por fila:** la fuente principal está en la columna de evidencia; el detalle está en §2 y §8. Precios al 27 nov 2026 salvo indicación.

### 3.1 Venta

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square* | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| Catálogo con categorías | ◐ (catálogo e inventario; categorías solo en imagen promocional) | ❓ | ✅ | ✅ | ✅ | ✅ (Presto: 190k productos) | ✅ | — |
| Búsqueda de productos | ❓ | ❓ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Variantes (talla/color) | ❓ | ❓ | ✅ | ✅ | ✅ | ❌ (no documentado) | ✅ | — |
| Códigos de barras | ❓ | ❓ | ✅ (cámara o escáner) | ✅ (cámara) | ✅ | ✅ | ✅ | — |
| Carrito / venta rápida | ◐ (cobro por monto) | ◐ (cobro por monto) | ✅ | ✅ (Smart Grid) | ✅ | ✅ | ✅ | — |
| Descuentos | ❓ | ❓ | ✅ | ✅ (manuales; automáticos en Pro) | ✅ | ✅ | ✅ (cupones/promos) | — |
| Venta a granel / báscula | ❓ | ❓ | ❓ | ❓ | ❓ | ✅ | ✅ (báscula) | — |
| Cuentas abiertas / mesas | ❓ | ◐ (POS restaurante $149/mes, no verificado en oficial) | ✅ | ❓ | ✅ (restaurante) | ❓ | ✅ (mesas) | — |

### 3.2 Cobro

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square* | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| Efectivo | ◐ (registra venta; cambio ❓) | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Tarjeta (chip/banda/contactless) | ✅ | ✅ | ◐ (proveedor externo) | ◐ (en MX, con pasarela externa) | ✅ (en sus países) | ◐ (vía Mercado Pago) | ◐ (Stripe/Adyen/etc.) | ✅ (Terminal) |
| QR | ✅ | ✅ | ❓ | ❓ | ❓ | ❓ | ✅ (factura por QR) | ❓ |
| Transferencias / SPEI | ◐ (Clip Cuenta) | ✅ (SPEI, Link) | ❓ | ❓ | ❓ | ❓ | ❓ | ✅ (SPEI $7+IVA) |
| Enlaces de pago | ✅ | ✅ | ❓ | ✅ | ✅ | ❓ | ❓ | ✅ (Payment Links) |
| Pagos mixtos | ❓ | ❓ | ✅ (múltiples formas) | ✅ | ✅ | ❓ | ✅ (múltiples métodos) | ❓ |
| Cálculo de cambio | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ | — |
| MSI | ✅ (+30 bancos) | ✅ (hasta 24) | ❓ | ◐ (online MX) | ❓ | ❓ | ❓ | ✅ (cuotas MX) |
| Comprobantes / recibos | ✅ (digital) | ✅ | ✅ (impreso/email) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Tap to Pay en celular | ✅ | ❓ | ❓ | ❓ | ✅ | ❓ | ❓ | ✅ |

### 3.3 Posventa

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square* | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| Historial de ventas | ◐ (app) | ✅ (cuenta) | ◐ (limitado sin complemento) | ✅ | ✅ | ✅ | ✅ | ✅ (Dashboard) |
| Recibos reenviables | ❓ | ❓ | ✅ | ✅ | ✅ | ❓ | ✅ | ✅ |
| Cancelaciones | ❓ | ❓ | ✅ | ✅ | ✅ | ❓ | ✅ | ✅ (reembolsos) |
| Reembolsos / devoluciones | ❓ | ❓ | ✅ (no offline) | ✅ (cambios en Pro) | ✅ | ❓ | ✅ (eWallet) | ✅ |
| Permisos por rol | ❓ | ◐ (Point: +100 colaboradores) | ✅ (complemento) | ✅ (Pro: ilimitado) | ✅ | ✅ (cajeros) | ✅ (PIN/insignia) | ✅ (roles Dashboard) |

### 3.4 Caja

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square* | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| Apertura con fondo | ❓ | ❓ | ◐ (turnos) | ◐ (seguimiento efectivo) | ✅ | ◐ (turnos) | ◐ (sesiones) | — |
| Entradas / salidas | ❓ | ❓ | ✅ (movimientos) | ❓ | ✅ | ❓ | ✅ | — |
| Arqueo / cierre | ❓ | ❓ | ◐ (turnos) | ❓ | ✅ | ◐ | ◐ | — |
| Corte ciego | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ | — |
| Auditoría (quién, cuándo, diferencia) | ❓ | ❓ | ◐ (ventas por empleado) | ◐ (reportes) | ✅ | ❓ | ✅ | — |

*Square: funciones en sus países de operación; **no opera pagos en México**.

### 3.5 Inventario

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square* | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| Altas / existencias | ◐ (Inventario con IA, alcance ❓) | ❓ | ✅ | ✅ | ✅ | ✅ | ✅ | — |
| Alertas de stock bajo | ❓ | ❓ | ✅ | ✅ (Pro: previsión) | ✅ | ✅ | ✅ (reglas reposición) | — |
| Ajustes / conteos | ❓ | ❓ | ✅ (avanzado: conteos) | ✅ | ✅ | ✅ (movimientos) | ✅ | — |
| Compras / proveedores | ❓ | ❓ | ✅ (órdenes, avanzado) | ◐ (integración IMS) | ◐ (órdenes, pago) | ❓ | ✅ (compra nativa) | — |
| Sucursales / multi-tienda | ❓ | ❓ | ✅ | ✅ | ✅ | ❌ (solo red LAN) | ✅ | — |
| Lotes y caducidades | ❓ | ❓ | ❓ | ❓ | ❓ | ❌ (no documentado) | ✅ | — |
| Recetas / producción | ❓ | ❓ | ◐ (avanzado) | ❓ | ◐ (restaurante) | ❓ | ✅ | — |

### 3.6 Clientes, administración, facturación y resiliencia

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square* | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| Registro mínimo de clientes | ❓ | ❓ | ✅ (teléfono) | ✅ | ✅ | ✅ (fiado) | ✅ | — |
| Historial por cliente | ❓ | ❓ | ✅ | ✅ | ✅ | ❓ | ✅ | — |
| Fidelización / lealtad | ❓ | ❓ | ✅ | ◐ (apps) | ✅ | ❓ | ✅ | — |
| Fiado / cuentas por cobrar | ❓ | ❓ | ❓ | ❓ | ❓ | ✅ | ◐ | — |
| Dashboard / reportes | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Exportaciones | ❓ | ❓ | ✅ (hojas de cálculo) | ✅ | ✅ | ✅ (Excel) | ✅ | ✅ |
| Roles y sucursales | ❓ | ◐ | ✅ | ✅ | ✅ | ◐ (LAN) | ✅ | ✅ |
| Integraciones / API | ✅ (APIs/SDKs) | ✅ | ✅ (Marketplace/API) | ✅ (apps) | ✅ (~1,000) | ◐ (Mercado Pago) | ✅ | ✅ (API) |
| **Facturación CFDI 4.0** | ❓ | ◐ (vinculada, alcance ❓) | ❌ (no publicado) | ❓ | ❌ | ✅ (timbres aparte) | ❓ (vía partners, ❓) | — |
| **Operación sin conexión** | ◐ (terminal con datos) | ◐ (terminal con datos) | ✅ con límites | ◐ (lento en alto tráfico, según reseña) | ✅ (24 h, tope) | ✅ (nativo; 6: 7 días) | ✅ (sincroniza) | ❓ |
| Pagos pendientes / reintentos | ❓ | ❓ | ❌ (sin reembolsos offline) | ❓ | ✅ (cola 24 h) | ❓ | ✅ (sincroniza) | ❓ |

**Lectura de la matriz — INFERIDO:** ningún competidor marca ✅ en las cuatro columnas que más importan juntas en México (cobro con tarjeta en MXN + inventario real + caja auditable + CFDI 4.0 desde la venta). Clip y Mercado Pago ganan en cobro; Loyverse y Odoo, en gestión; Eleventa, en offline + CFDI de escritorio. El hueco es la intersección.

---

## 4. Comparación de navegación y patrones UI

> Todo lo de esta sección es DOCUMENTADO a partir de sitios oficiales, ayuda y tiendas de apps, salvo indicación. **No se observó el interior de ninguna app** (no se creó cuenta ni se completó onboarding), así que los estados internos (vacíos, carga, errores) son NO VERIFICADO salvo que la ayuda los describa.

| Patrón | Clip | Mercado Pago | Loyverse | Shopify POS | Square | Eleventa | Odoo POS | Stripe |
|---|---|---|---|---|---|---|---|---|
| **Puerta de entrada** | 3 verbos: Cobrar / Gestionar / Crecer (OBSERVADO) | Cuenta digital primero; negocios como suite | "Convierte tu celular en TPV" | Tienda online + tienda física | Hardware primero (lector → mostrador) | Descarga → prueba 30 días → pago único | "Empieza gratis" → elige app | Dashboard / API |
| **Navegación principal** | Menú superior por objetivo, no por función | App con saldo al centro; secciones por producto | App TPV + Back Office web | Smart Grid (mosaico) + admin web | App POS + Dashboard web | Menú de escritorio denso; app Pulso solo lectura (clásico) | Menú de apps (módulos) | Dashboard por producto |
| **Jerarquía en venta** | Un importe + una acción ("Acerca, inserta o desliza") (OBSERVADO en foto) | Cobrar: monto → método (tarjeta/QR/link/crédito) | Catálogo con fotos + carrito + cobrar | Mosaico de productos/acciones + carrito | Catálogo + carrito + cobrar | Teclado + escáner + total | Categorías + productos + pago | Monto → método → confirmar |
| **Buscador / filtros** | ❓ | ❓ | ✅ (productos/categorías) | ✅ | ✅ | ✅ | ✅ (categorías) | ✅ (Dashboard) |
| **Accesos rápidos** | Tap to Pay, links, QR | Link, QR, Point | Pantalla cliente, KDS | Smart Grid personalizable | Favoritos / acciones rápidas | Teclas rápidas (escritorio) | Atajos por categoría | Links guardados |
| **Tipografía / color** | Naranja + blanco + negro; foto grande (OBSERVADO) | Azul + amarillo; apretón de manos | Limpio, móvil, fotos de producto | Editorial, foto de retail, negro/blanco | Blanco/negro, hardware protagonista | Azul corporativo, ilustración | Morado Odoo, ilustración | Blanco/negro, morado, datos |
| **Densidad** | Baja (marketing) | Media | Baja (móvil) | Media | Baja–media | Alta (escritorio) | Media–alta | Baja (marketing) / alta (Dashboard) |
| **Teléfono / tablet / escritorio** | Móvil + terminal | Móvil + terminal | Móvil/tablet primero | Tablet/móvil + web | Móvil/tablet + hardware propio | Escritorio Windows; 6: multiplataforma | Navegador en todo | Web + móvil |
| **Teclado / escáner / táctil** | Táctil + NFC | Táctil + NFC | Cámara (código) + escáner | Cámara (código) | Escáner + NFC | Escáner + teclado + báscula | Escáner + báscula | Teclado (Dashboard) |
| **Cajero vs dueño** | Una sola app; roles ❓ | App + cuenta empresas | TPV (cajero) vs Back Office (dueño) | POS (cajero) vs admin (dueño) | POS vs Dashboard | Caja (cajero) vs reportes (dueño, en la PC) | POS (PIN) vs backend (dueño) | Dashboard con roles |
| **Estados vacíos / errores / confirmación** | Confirmación con palomita verde + importe (DOCUMENTADO, Tap to Pay) | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ |
| **Accesibilidad** | ❓ (no documentada en las páginas consultadas) | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ | ❓ |

**Patrones que vale la pena aprender (INFERIDO, a validar):**
1. **Una acción por pantalla en el cobro** (Clip, Square): importe gigante, un botón, una instrucción. El cajero no debe leer un menú para cobrar.
2. **La cuadrícula como memoria muscular** (Shopify Smart Grid): lo que más se vende, siempre en el mismo lugar.
3. **Dos productos, dos roles** (Loyverse, Shopify, Square, Odoo): una app tonta y rápida para el cajero, un panel rico para el dueño. Mezclarlos en una sola pantalla es el error más común.
4. **El hardware como progresión** (Square): se empieza con lo que se tiene (celular) y se sube de nivel sin cambiar de software.
5. **El precio como titular** (Stripe, Clip): la tarifa en grande, sin letra chica, genera más confianza que cualquier promesa.

**Patrones a evitar (INFERIDO):**
- El hero con vídeo como única explicación (en la visita en vivo a Clip los vídeos no reproducían; el mensaje debe entenderse sin vídeo).
- La comisión con asterisco sin explicar el asterisco en la misma pantalla (Clip: 2.59% / 2.99% / 3.5% / 3.6% según dónde se mire).
- El "gratis" que se acaba al crecer sin avisar el costo real (Loyverse: complementos en USD; Odoo: segunda app).

---

## 5. Ideas originales, posibles aplicaciones y diseños propuestos

> Todo lo de esta sección es **PROPUESTO** (decisión de diseño para nuestro producto), salvo que se indique DOCUMENTADO/INFERIDO como origen del vacío. Ninguna idea es copia de un competidor: cada una nace de un vacío documentado en §2–§4 y se formula para ser validada con usuarios antes de construirse.

### 5.1 Ideas originales de producto (al menos 8)

| # | Idea (PROPUESTO) | Problema que resuelve (origen documentado) | Qué requiere validación humana |
|---|---|---|---|
| 1 | **Corte ciego con evidencia.** El cajero cuenta el efectivo sin ver el esperado; al cerrar, la app pide foto del efectivo y del ticket de cierre, calcula la diferencia y la envía al dueño por WhatsApp. | DOCUMENTADO: nadie documenta corte ciego; las diferencias de caja se descubren tarde y sin evidencia. | ¿El dueño quiere la foto o le basta el número? ¿El cajero lo vive como control o como desconfianza? ¿WhatsApp es el canal o es intrusivo? |
| 2 | **Cola de pendientes visible ("Bandeja de salida").** Toda venta offline, pago pendiente o factura por timbrar vive en una lista con estado (pendiente / enviando / fallido / reintentar) y un botón "Reintentar todo". Nada se pierde en silencio. | DOCUMENTADO: Loyverse no permite devoluciones ni altas offline; Square encola 24 h sin mostrar la cola al cajero. | ¿El cajero entiende los estados? ¿Qué hace si un pago offline es rechazado horas después? ¿Quién asume el riesgo? |
| 3 | **CFDI en el ticket: autofactura por QR.** El ticket impreso/digital trae un QR; el cliente lo escanea, captura su RFC y recibe su CFDI sin que el cajero haga nada. Al cierre, la app propone la factura global del día en un toque. | DOCUMENTADO: Eleventa no tiene autofacturación por QR (según comparativa); Loyverse no publica CFDI; Clip/Mercado Pago no detallan el flujo. | ¿Cuántos clientes piden factura en cada giro? ¿El SAT/PAC permite este flujo sin fricción? ¿El dueño prefiere factura global automática o manual? |
| 4 | **Fiado con cobranza, no solo con registro.** El fiado se cobra como un producto: abonos parciales, recordatorio automático por WhatsApp al cliente, y "lista de cobranza del día" para el vendedor en ruta. El saldo del cliente se ve en la venta ("este cliente debe $X"). | DOCUMENTADO: Eleventa y los POS de abarrotes tienen crédito a clientes, pero ninguno documenta recordatorios ni ruta de cobranza. | ¿El tendero quiere automatizar el recordatorio o prefiere hacerlo él? ¿El cliente acepta el mensaje? ¿Qué pasa con la morosidad y la relación personal? |
| 5 | **Cobro por voz para manos ocupadas.** El cajero dice "cobra doscientos cincuenta" y la app pone el monto, confirma en voz alta y espera el acercamiento de la tarjeta. Pensado para taquerías, mercados y negocios sin mostrador. | DOCUMENTADO: todos presumen "vende desde tu celular", ninguno documenta un modo manos libres. | ¿El ruido del local lo hace inviable? ¿La confirmación por voz es suficiente o genera errores de monto? ¿Qué idiomas/acentos? |
| 6 | **Modo una mano / modo tianguis.** Interfaz espejo: botones grandes abajo, pulgar como centro; el monto y el botón "Cobrar" siempre al alcance del pulgar; el catálogo se usa por voz o por código, no por desplazamiento. Un interruptor, no un rediseño. | DOCUMENTADO: la venta móvil se anuncia, pero ningún competidor documenta ergonomía de una mano. | ¿Los vendedores en ruta lo usan de pie y con una sola mano? ¿El botón grande genera cobros accidentales? |
| 7 | **Precio del día explicado en la venta.** Antes de cobrar con tarjeta, la app muestra en una línea cuánto se llevará la comisión ("De $500, te quedan $X") y permite elegir: cobrar al cliente el mismo precio o ajustar. Sin sorpresas al cierre. | DOCUMENTADO: la comisión es la queja estructural (Clip: 2.59%/2.99%/3.5%/3.6% según fuente; Mercado Pago varía por plazo). | ¿El dueño quiere ver la comisión en cada venta o solo en el reporte? ¿Mostrarla desincentiva el cobro con tarjeta? |
| 8 | **Alta de producto por foto + voz.** Foto al producto, dictar nombre y precio, y la app crea el producto con categoría sugerida y código generado. Pensado para quien tiene 500 productos y odia capturarlos. | DOCUMENTADO: Eleventa Presto (190k productos precargados) y la importación CSV de Loyverse atacan el mismo dolor con catálogo o archivo; nadie lo resuelve con foto+voz en el mostrador. | ¿La foto es suficiente para identificar el producto después? ¿La categoría sugerida acierta? ¿Cuánto tiempo ahorra realmente frente a CSV? |
| 9 | **"¿Qué se me va a acabar?" — pedido sugerido.** Con ventas e inventario, la app sugiere el pedido al proveedor ("pide 12 de X, 6 de Y") y lo envía por WhatsApp al proveedor en un mensaje listo. No es un ERP: es una lista de compras inteligente. | DOCUMENTADO: Loyverse/Odoo tienen órdenes de compra formales (de pago o complejas); el abarrotero real pide por WhatsApp. | ¿El proveedor acepta pedidos por WhatsApp? ¿La sugerencia acierta o sobra producto? |
| 10 | **Doble cobro protegido: "¿Seguro?"** Si el mismo monto se cobra dos veces en menos de 2 minutos al mismo cliente/método, la app pregunta antes de procesar el segundo cobro. Prevención de acciones accidentales como función, no como texto de ayuda. | INFERIDO: ningún competidor documenta prevención de doble cobro en su página; es un error caro y silencioso. | ¿2 minutos es el umbral correcto? ¿El cajero lo vive como fricción o como alivio? |
| 11 | **Turno del dueño a distancia.** El dueño abre y cierra el día desde su celular, ve ventas en vivo por sucursal, y recibe una alerta solo si algo se sale de lo normal (diferencia de caja, venta anulada, producto sin stock). Sin alerta, silencio. | DOCUMENTADO: Loyverse/Odoo tienen Dashboard y multi-tienda; Eleventa clásica exige estar frente a la PC. | ¿Qué es "anormal" para cada dueño? ¿La alerta por WhatsApp se vuelve ruido? |
| 12 | **Venta sin mostrador: "cobra donde estés".** Un modo para negocios sin local (reparto, servicios a domicilio, tianguis): el vendedor lleva su catálogo, cobra en la puerta, emite recibo digital por WhatsApp y la venta entra al inventario y a la caja del día. | DOCUMENTADO: todos venden "en cualquier lugar", pero el flujo de reparto/domicilio no es de primera clase en ninguno. | ¿El recibo por WhatsApp sustituye al ticket? ¿Cómo se concilia el efectivo del repartidor? |

### 5.2 Posibles aplicaciones y casos de uso más allá del POS clásico (PROPUESTO)

- **Cobro por voz** (§5.1-5): taquerías, elotes, mercados, talleres con las manos ocupadas.
- **Cobranza de adeudos** (§5.1-4): fiado de abarrotes, colegiaturas de academias, rentas de equipos, servicios por suscripción cobrados en persona.
- **Recordatorios** (PROPUESTO): al cliente ("tu apartado vence mañana"), al dueño ("hoy se acaban 3 productos"), al proveedor ("pedido sugerido listo").
- **Operación con una mano** (§5.1-6): tianguis, ruta de reparto, venta en la calle.
- **Negocios sin mostrador** (§5.1-12): food trucks, servicios a domicilio (plomería, estética a domicilio), venta por catálogo y redes sociales con link + entrega.
- **Venta en ruta** (PROPUESTO): preventa en la mañana, entrega y cobro en la tarde, con inventario del vehículo separado del almacén.
- **Apartados y anticipos** (PROPUESTO): el cliente aparta con un anticipo, la app guarda el apartado y avisa cuando se completa o vence; el producto queda reservado en inventario.
- **Autofacturación para el cliente** (§5.1-3): el cliente factura solo, sin fila en caja.
- **Caja para eventos** (PROPUESTO): un evento (feria, concierto, bazar) con varios vendedores, una sola caja y un cierre por vendedor.

### 5.3 Diseños propuestos (PROPUESTO)

**Mapa de pantallas por rol y dispositivo (PROPUESTO):**

| Rol | Teléfono (cajero/vendedor) | Tablet (mostrador) | Escritorio / web (dueño) |
|---|---|---|---|
| **Dueño** | Hoy: ventas en vivo, alertas, corte ciego, aprobar anulaciones | Hoy + reportes del día | Dashboard, reportes, inventario, proveedores, facturación, roles, sucursales, exportaciones |
| **Cajero** | Vender, Cobrar, Devolver, Abrir/Cerrar turno | Vender (Smart Grid), Cobrar, Devolver, Turno | — (solo consulta si se le permite) |
| **Vendedor (ruta / sin mostrador)** | Catálogo, Cobrar en puerta, Cobranza del día, Recibo por WhatsApp | — | — |

**Flujos principales (PROPUESTO; cada flujo termina en una confirmación visible y reversible donde aplique):**
1. **Alta (negocio):** descarga → giro (abarrotes, ropa, comida, servicios, otro) → datos mínimos (nombre, RFC opcional, moneda MXN) → catálogo inicial (foto+voz, CSV o catálogo sugerido por giro) → primer cobro de prueba → listo. Meta: vender en menos de 10 minutos. **Validar:** ¿el giro cambia realmente la configuración inicial?
2. **Alta (producto):** foto → nombre por voz o texto → precio → categoría sugerida → código (generado o escaneado) → stock inicial → guardar. Un producto, una pantalla.
3. **Venta:** buscar/escanear/decir → carrito → descuento (si el rol lo permite) → cliente (opcional; si debe, avisar) → cobrar.
4. **Cobro:** método (efectivo / tarjeta / QR / link / mixto) → monto y comisión visible → confirmar → "Acerca, inserta o desliza" o cambio exacto → palomita + importe + recibo (impreso / WhatsApp / email).
5. **Confirmación:** pantalla de éxito con importe grande, método, folio y dos botones: "Nuevo cobro" y "Enviar recibo". Nada más.
6. **Devolución:** buscar venta por folio/fecha → motivo → monto (total/parcial) → autorización del dueño (PIN) si supera el umbral → reembolso → recibo de devolución. Sin devoluciones offline: se encolan y se confirman al reconectar, con estado visible.
7. **Cierre de caja:** contar efectivo (corte ciego) → foto de evidencia → diferencia calculada → motivo si hay diferencia → enviar al dueño → cierre firmado por cajero y dueño.
8. **Gestión de productos:** lista con foto, stock y precio → filtros por categoría/stock bajo → editar, ajustar stock con motivo, dar de baja (no borrar: archivar).
9. **Consulta de reportes:** hoy / semana / mes → ventas, ticket promedio, top productos, por método de pago, por cajero → exportar (CSV/PDF) → compartir por WhatsApp.

**Principios de un design system original (PROPUESTO; sin copiar marcas):**
- **Nombre de trabajo (PROPUESTO):** "Mostrador" — el sistema se llama como el lugar donde ocurre la venta, no como la empresa. (Validar nombre con usuarios; no es una marca registrada en este informe.)
- **Un importe, una acción:** en la pantalla de cobro solo hay un número grande y un botón. Todo lo demás es secundario.
- **El pulgar manda:** en móvil, lo importante vive en el tercio inferior; lo destructivo (anular, borrar) vive arriba y pide confirmación.
- **Color con significado, no con marca:** verde = dinero que entra; ámbar = pendiente; rojo = diferencia o error; gris = archivado. El color nunca es la única señal (siempre hay texto o icono).
- **Texto como habla la tienda:** "Te quedan $X", "¿Seguro?", "Falta $Y", no "Transacción procesada exitosamente".
- **Sin sorpresas de dinero:** la comisión, el cambio y la diferencia de caja se muestran antes de confirmar, nunca después.
- **Offline primero:** cada pantalla dice si está en línea o no, y qué pasará con lo que se haga ahora.
- **Dos velocidades:** modo cajero (rápido, tonto, sin menús) y modo dueño (rico, con contexto). Cambiar de modo exige PIN, no un menú escondido.
- **Densidad por dispositivo:** móvil = una cosa por pantalla; tablet = catálogo + carrito; escritorio = tablas y reportes.
- **Accesibilidad como requisito, no como adorno (PROPUESTO):** contraste mínimo AA, botones de al menos 48 dp, sin información solo por color, y lectura por voz del importe antes de cobrar.

---

## 6. PRD inicial

### 6.1 Alcance

**Dentro del MVP (PROPUESTO):** venta rápida (catálogo, categorías, búsqueda, código de barras por cámara, variantes simples, descuentos con permiso), cobro (efectivo con cambio, tarjeta vía un procesador en México, QR, link de pago, pago mixto), confirmación y recibo (digital por WhatsApp/email, impreso si hay impresora), historial y devoluciones con autorización, caja (apertura, entradas/salidas, corte ciego, cierre con foto y diferencia), inventario básico (altas, existencias, alertas, ajustes con motivo), clientes (registro mínimo por teléfono, historial, fiado con abonos), reportes del día/semana/mes y exportación CSV, roles (dueño/cajero/vendedor), operación offline con bandeja de pendientes, CFDI 4.0 (factura desde la venta + factura global + autofactura por QR, vía PAC), multi-sucursal básica.
**Fuera del MVP (PROPUESTO):** ecommerce propio, KDS/pantalla de cocina, nómina, contabilidad completa, programa de lealtad complejo, multi-moneda, integraciones con marketplaces.

### 6.2 Historias de usuario (PROPUESTO)

1. Como dueña de una abarrotes, quiero abrir mi negocio en la app en menos de 10 minutos para vender hoy mismo, no la próxima semana.
2. Como cajero, quiero cobrar con tarjeta o efectivo en menos de 30 segundos, viendo el cambio exacto, para no hacer fila en caja.
3. Como dueña, quiero ver cuánto se llevó la comisión en cada venta antes de que se cobre, para no sorprenderme al cierre.
4. Como cajero sin internet, quiero seguir vendiendo y ver qué ventas están pendientes de enviar, para no perder ventas ni duplicarlas.
5. Como cliente, quiero facturar escaneando el QR de mi ticket, sin pedirle nada al cajero.
6. Como dueña, quiero cerrar la caja sin estar en el local, con foto del efectivo y la diferencia explicada.
7. Como tendero, quiero que la app me recuerde a quién cobrarle hoy y enviarle el recordatorio por WhatsApp.
8. Como vendedor en ruta, quiero cobrar en la puerta del cliente y que la venta entre a la caja del día.
9. Como dueña, quiero dar de alta un producto con foto y voz en menos de un minuto.
10. Como cajero, quiero que la app me pregunte antes de cobrar dos veces lo mismo por accidente.

### 6.3 Requisitos (PROPUESTO)

**Funcionales:** los del §6.1, con los flujos del §5.3. **No funcionales:** funciona offline (venta y turno) y sincroniza al reconectar; tiempo de cobro objetivo <30 s en condiciones normales (a validar); datos en MXN; español de México; accesibilidad AA; respaldo automático.
**Dependencias (PROPUESTO, a validar):** procesador de pagos en México (Stripe Terminal y/o Clip/Mercado Pago como procesadores, a evaluar por tarifa y por disponibilidad de SDK); PAC autorizado por el SAT para CFDI 4.0; proveedor de WhatsApp (API oficial) para recibos y recordatorios; impresoras térmicas Bluetooth (ESC/POS).

### 6.4 Criterios de aceptación (ejemplos, PROPUESTO)

- Alta de negocio: un usuario nuevo, sin ayuda, vende su primer producto en ≤10 minutos (prueba con 5 usuarios por giro).
- Venta offline: 20 ventas sin internet se sincronizan sin duplicados ni pérdidas al reconectar; la bandeja muestra 0 pendientes al final.
- CFDI: el cliente factura por QR sin intervención del cajero en ≤2 minutos; la factura global del día se genera en un toque.
- Cierre de caja: la diferencia se calcula sola; el dueño recibe la evidencia (foto + diferencia) en el mismo día.
- Doble cobro: un segundo cobro idéntico en <2 minutos exige confirmación explícita.

### 6.5 Privacidad y riesgos (PROPUESTO)

- **Privacidad:** datos mínimos (teléfono del cliente solo con consentimiento; RFC solo para facturar); fotos de caja solo visibles para el dueño; sin venta de datos; aviso de privacidad en español y borrado a solicitud. Cumplimiento de la LFPDPPP (México) a validar con asesor legal — **NO VERIFICADO** en este informe.
- **Riesgos:** (a) dependencia de un procesador (retenciones, cambios de tarifa) — mitigar con más de un procesador; (b) riesgo fiscal por CFDI mal timbrado — mitigar con PAC y validación de RFC antes de timbrar; (c) riesgo de pagos offline rechazados — mitigar con tope por venta, cola visible y reglas claras de responsabilidad; (d) cambios de precios de competidores — re-verificar tarifas cada mes; (e) suplantación por WhatsApp — verificar número y no pedir datos sensibles por mensaje.

---

## 7. Roadmap MVP

**Criterio de priorización (según la misión):** utilidad 30%, frecuencia y gravedad del problema 25%, evidencia de necesidad 20%, facilidad técnica 15%, diferenciación 10%. **P0** = imprescindible para validar el núcleo; **P1** = mejora importante; **P2** = expansión. **No se calcula puntuación numérica cuando falta evidencia crítica** — en esos casos se marca "sin puntuación: falta evidencia" y la prioridad es provisional hasta la validación humana.

| Prioridad | Entregable | Por qué (evidencia) | Validación humana requerida |
|---|---|---|---|
| **P0** | Venta rápida + cobro (efectivo, tarjeta, QR, link, mixto) + confirmación y recibo | Núcleo: sin esto no hay producto. DOCUMENTADO: todos los competidores lo tienen. | 5 negocios por giro cobran 20 ventas reales; medir tiempo por cobro y errores. |
| **P0** | Caja: apertura, entradas/salidas, corte ciego, cierre con foto y diferencia | DOCUMENTADO: es el control que el dueño pide; nadie documenta corte ciego. | Dueños cierran 7 días seguidos; ¿la foto sobra o falta? |
| **P0** | Offline con bandeja de pendientes y reintentos | DOCUMENTADO: Loyverse/Eleventa/Square lo tienen con límites; es el dolor mexicano (internet inestable). | 20 ventas offline, reconexión, 0 pérdidas/duplicados. |
| **P0** | Inventario básico + alertas + ajustes con motivo | DOCUMENTADO: Loyverse/Eleventa lo tienen; sin stock no hay venta. | Alta de 50 productos por foto/voz; medir tiempo vs CSV. |
| **P0** | CFDI 4.0 desde la venta + factura global + autofactura por QR | DOCUMENTADO: vacío en Loyverse/Clip/Mercado Pago; fortaleza de Eleventa con fricción. | Contador valida 10 CFDIs reales; clientes facturan solos por QR. |
| **P0** | Roles dueño/cajero con PIN + historial y devoluciones con autorización | DOCUMENTADO: roles en Loyverse/Shopify/Odoo; devoluciones con control. | Cajero intenta anular sin permiso: debe bloquearse. |
| **P1** | Fiado + cobranza con recordatorios por WhatsApp | DOCUMENTADO: fiado en Eleventa/abarrotes; recordatorio no documentado en nadie. Sin puntuación numérica: falta evidencia sobre aceptación del mensaje por el cliente. | Tenderos y clientes: ¿el recordatorio ayuda o molesta? |
| **P1** | Precio del día: comisión visible antes de cobrar | DOCUMENTADO: confusión de comisiones (Clip). | ¿El dueño lo quiere en cada venta o solo en reporte? |
| **P1** | Pedido sugerido al proveedor por WhatsApp | DOCUMENTADO: órdenes formales existen; el pedido por WhatsApp es el uso real. | Proveedores: ¿aceptan el pedido por WhatsApp? |
| **P1** | Reportes, exportaciones y multi-sucursal básica | DOCUMENTADO: en todos los competidores. | Dueños con 2 sucursales: ¿el reporte único les basta? |
| **P1** | Prevención de doble cobro ("¿Seguro?") | INFERIDO: error caro no documentado. Sin puntuación: falta evidencia de frecuencia. | Medir cuántos dobles cobros ocurren en pruebas. |
| **P2** | Cobro por voz y modo una mano / tianguis | PROPUESTO: sin evidencia de demanda aún. Sin puntuación. | Prueba en tianguis con ruido real. |
| **P2** | Venta en ruta / negocios sin mostrador + apartados | PROPUESTO: sin evidencia de demanda aún. Sin puntuación. | Vendedores en ruta: ¿el recibo por WhatsApp sustituye al ticket? |
| **P2** | Lealtad simple, KDS y ecommerce | DOCUMENTADO en competidores, pero no es el núcleo mexicano inicial. | Validar solo si los P0/P1 lo piden los usuarios. |

**Plan de validación humana (PROPUESTO):** 2 semanas de entrevistas (5 dueños por giro: abarrotes, ropa, comida, servicios), 1 semana de pruebas de cobro/caja/CFDI con dinero y facturas reales (no simuladas), y una revisión con contador y con asesor legal (LFPDPPP y términos del procesador) antes del lanzamiento. Ninguna P0 se da por validada sin esa prueba.

---

## 8. Registro de fuentes y asuntos no verificados

### 8.1 Fuentes consultadas (27 de noviembre de 2026, salvo indicación)

**Oficiales (rastreos del 27 nov 2026, ~18:14–18:15 UTC):**
- https://www.clip.mx/ — OBSERVADO en vivo (portada, captura i1) y rastreo de texto.
- https://blog.clip.mx/articulo/cuanto-cobra-de-comision-clip
- https://www.mercadopago.com.mx/
- https://www.mercadopago.com.mx/herramientas-para-vender/link-de-pago (vía búsqueda)
- https://loyverse.com/es
- https://loyverse.com/es/pricing
- https://www.shopify.com/pos
- https://squareup.com/
- https://eleventa.com/
- https://www.odoo.com/app/point-of-sale
- https://www.odoo.com/pricing
- https://stripe.com/mx
- https://stripe.com/mx/pricing (vía búsqueda; rastreo ~24 nov 2026)
- https://play.google.com/store/apps/details?id=com.loyverse.sale&hl=es_US

**Secundarias fechadas (usadas solo donde se indica):**
- https://www.mexsaas.com/blog/clip-pulpos-guerra-terminales-mexico (7 nov 2026)
- https://www.repos.mx/contenido/repos-vs-clip (datos 19 nov 2026) y https://www.repos.mx/contenido/repos-vs-loyverse (29 oct 2026)
- https://www.aliviane.mx/guias/terminal-para-cobrar-con-tarjeta/ (12 nov 2026)
- https://tumenudigital.mx/mejor-terminal-punto-de-venta (25 nov 2026)
- https://www.elimparcial.com/dinero/2026/10/20/la-terminal-mercado-pago-point-smart-2-ofrece-un-descuento-del-73-por-ciento-e-incluye-conectividad-ilimitada-para-cobrar-con-tarjeta/ (20 oct 2026)
- https://ecommerce-avenue.com/shopify-mexico-precios/ (13 nov 2026); https://www.vitaminaonline.com.mx/e-commerce/precios-de-shopify-segun-shopify-experts.html (29 oct 2026)
- https://www.sacscloud.com/comparar/sacs-vs-square/ (18 sep 2026); https://www.polotab.com/blog/polotab-vs-square (2026); https://www.polotab.com/blog/polotab-vs-loyverse (jun 2026)
- https://daniel-pereda.dev/blog/punto-de-venta-para-abarrotes (18 nov 2026); https://nuvvo.org/blog/eleventa-vs-nuvvo.html (1 sep 2026); https://eleventa.com/comprar (vía búsqueda, 27 nov 2026); https://eleventa.com/6
- https://www.odoo.com/pricing (ver conflicto en §8.2); https://www.posusa.com/odoo-pos-review/ (oct 2026)
- https://platformdtc.com/es/fees/stripe/mexico (31 oct 2026)
- https://pulpos.com/blog/pulpos-vs-alegra/ (19 oct 2026); https://www.mexsaas.com/precios-de-software (2026)

### 8.2 Conflictos entre fuentes (no resueltos; re-verificar antes de decidir)

1. **Comisión de Clip:** portada 2.59% (promo, OBSERVADO 27 nov 2026) vs blog oficial 2.99% + $1 + IVA (>$87 MXN) / 3.5% + IVA (<$87) vs página de restaurantes 3.6% + IVA (según repos.mx, 19 nov 2026). Explicación probable: perfil + volumen + promoción vigente. **No citar una sola cifra.**
2. **Complementos de Loyverse:** empleados $5 USD/empleado/mes (jun–oct 2026) vs $25 USD/tienda/mes (29 oct y 20 nov 2026); historial $5 vs $7 USD/tienda/mes. La página oficial de precios leída el 27 nov 2026 no expuso los importes en el texto extraído. **Importes NO VERIFICADOS en la fuente oficial en esta lectura.**
3. **Precios de Odoo:** página oficial 27 nov 2026: Standard USD 16.90/21.10 y Custom USD 32.00/40.00; secundarias sep–nov 2026: Standard $31.10/$38.90 y Custom $61.00/$76.20. Posible cambio de precios o variación regional. **Se cita la página oficial leída hoy.**
4. **Mercado Pago Link (Oxxo/efectivo):** la misma página oficial muestra 3.49% en tabla y 3.79% en FAQ. **Se citan ambas.**
5. **Precios de terminales (Clip y Mercado Pago):** varían por promoción y por fecha entre $79 y $549 (Point) y $99–$1,099 (Clip) en noviembre de 2026. **No son precios fijos.**

### 8.3 Asuntos no verificados (lista completa)

- Precios exactos de terminales Clip y Mercado Pago en tienda oficial el 27 nov 2026; comisión aplicable a un perfil concreto (nuevo/antiguo/Empresas, por volumen).
- Importes actuales de los complementos de Loyverse en su página oficial; proveedor de pagos integrados de Loyverse en México y sus comisiones.
- Tarifa presencial de Shopify POS en México y disponibilidad de su hardware en México; alcance real de Shopify Payments MX para POS.
- Funciones internas no documentadas en páginas públicas: pagos mixtos y cambio en Clip/Mercado Pago/Eleventa; devoluciones/cancelaciones en Clip y Mercado Pago; apertura/arqueo/cierre formal y corte ciego en casi todos; onboarding, estados vacíos/carga/errores, accesibilidad y contraste real de todas las apps (no se usó ninguna app con cuenta).
- CFDI 4.0 nativo en Clip, Mercado Pago (alcance), Shopify, Odoo (localización MX) y Poster; timbres incluidos y catálogos SAT en Eleventa (renovación anual no verificada en oficial).
- SumUp, Toast y PayPal en México (sin fuentes oficiales claras en esta ronda); Poster (CFDI y precios en su web oficial).
- Cualquier queja individual de reseñas (retenciones, soporte, fallos): citadas solo como agregados de terceros, sin verificación caso por caso.
- Cumplimiento legal (LFPDPPP, términos del procesador, reglas del PAC/SAT) para nuestro producto: requiere asesoría profesional, no cubierta por esta investigación.
- El interior de la app de ningún competidor fue OBSERVADO: no se creó cuenta, no se hizo compra ni onboarding. Las capturas promocionales son estáticas; no se infieren de ellas animaciones, clics ni tiempos.

---

*Fin del informe. Fecha de consulta principal: 27 de noviembre de 2026. Re-verificar precios, comisiones y disponibilidad el día de la decisión.*
