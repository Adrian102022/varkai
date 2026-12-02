# Ficha de autoría y procedencia

- **Autoría atribuida:** Gemini.
- **Base de atribución:** nombre del archivo y confirmación del usuario.
- **Archivo original:** `Investigacion Competidores Diseno Vark Ai.md`.
- **Nota:** copia duplicada exacta del cuerpo de `Investigacion Competidores Diseno Vark AI, gemini.md`; SHA-256 del cuerpo fuente: `260d1f66557fa5cbf0af6f041f1cf3f670432215c3b8ba4aedb2a7a15627ca79`. Se conserva para no perder ningún archivo recibido, pero no se cuenta como un informe independiente.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---

# Investigación profunda de competidores, propuestas originales, aplicaciones y diseño UX/UI — VARK AI

**Documento consolidable (Markdown)** — Diseñado para integrarse con informes de otras IAs.  
**Proyecto:** VARK AI (*Administra tu negocio hablando*) · Equipo Mexvark · Hackatón México 2026  
**Fecha de investigación y corte de precios:** 27 de noviembre de 2026  
**Mercado prioritario:** México (con referentes internacionales cuando aportan patrones de diseño)  
**Convención de etiquetas obligatorias:** `[OBSERVADO]` · `[DOCUMENTADO]` · `[INFERIDO]` · `[PROPUESTO]` · `[NO VERIFICADO]`

---

## 1. Resumen ejecutivo y mapa de brechas

El mercado mexicano de cobros y punto de venta (POS) para pequeños negocios se divide en cuatro grandes bloques: **adquirentes móviles y cuentas digitales** (Clip, Mercado Pago), **POS en la nube y omnicanal** (Loyverse, Shopify POS, Square como referente internacional), **POS de escritorio y ERP** (Eleventa, Odoo POS) e **infraestructura de pagos API** (Stripe México, Pey/CoDi). Al contrastar los 8 competidores del brief más las apps de libreta/fiado en México (Treinta, Alegra, Pulpos, Cuenti, Abona), emergen cuatro hallazgos accionables para **VARK AI**:

1. **Brecha de conciliación en el «fiado» y pagos digitales** `[DOCUMENTADO]` / `[INFERIDO]`: Las apps para micronegocios como [Treinta](https://treinta.co/control-de-deudas/), [Pulpos](https://ayuda.pulpos.com/gestionar-deuda-de-clientes-desde-el-portal-de-clientes) y [Abona](https://abona.mx/alternativa-a-treinta.html) digitalizan la libreta de deudas y facilitan mensajes por WhatsApp, pero dejan intacto el cuello de botella real: el comerciante sigue revisando capturas de pantalla o aprobando comprobantes manualmente. Ninguno de los 8 competidores principales ni las apps de fiado integra **CoDi verificado automáticamente** contra cuentas por cobrar.
2. **Erosión de margen por comisiones en tickets pequeños** `[DOCUMENTADO]` / `[INFERIDO]`: Los cobros con tarjeta y enlaces de pago en México oscilan entre **2.59% + $1 MXN** ([Calculadora Clip](https://www.clip.mx/como-funciona-clip/calculadora-clip)), **3.5% + IVA** ([Terminales Point Mercado Pago](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point)), **3.49%–3.79% + $4 + IVA** en enlaces ([Link de pago MP](https://www.mercadopago.com.mx/herramientas-para-vender/link-de-pago)) y **3.6% + $3 MXN** o **4% + $3 MXN** en OXXO ([Tarifas Stripe México](https://stripe.com/mx/pricing)). En contraste, **CoDi opera con 0% de comisión** ([Banxico – CoDi](https://www.banxico.org.mx/sistemas-de-pago/codi-cobro-digital-banco-me.html)) y la API de **Pey** ofrece plan básico en **$0.00 MXN** sin comisiones porcentuales sobre montos transferidos ([Términos y condiciones del API – Pey](https://pey.mx/legal/terminos-api)).
3. **Ausencia de operación conversacional manos libres en mostrador** `[INFERIDO]`: Salvo [Alegra Bot](https://ayuda.alegra.com/mex/crear-facturas-y-clientes-usando-whatsapp-ia) (orientado a pymes formales y timbrado CFDI 4.0 en planes de pago), ningún competidor permite gestionar clientes, adeudos, cobros verificables y consultas de saldo hablando en español mexicano sin tocar menús complejos.
4. **Ventana técnica favorable para el Hackatón México 2026** `[DOCUMENTADO]`: La documentación técnica de Pey ya es pública en [`docs.pey.mx`](https://docs.pey.mx/), incluye `POST /codi/qr`, `POST /codi/pn`, `POST /payment-link/create`, webhooks firmados (`Standard Webhooks`) y una **cuenta bancaria de pruebas inmediata en ambiente productivo (`api.pey.mx`)** para probar con `$0.01 MXN` sin esperar los 5 días hábiles de validación ante Banxico ([Crear una API key – Pey](https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/)).

---

## 2. Fichas verificadas de los competidores iniciales (C1–C8)

### C1. Clip (Cobros / POS móvil y mostrador)
* **Perfil y mercado** `[DOCUMENTADO]`: Operado por PayClip, S. de R.L. de C.V. en México. Atiende negocios nuevos, microempresas, PyMEs, comercio en línea y grandes empresas (> $100,000 MXN/mes en Clip Empresas), con foco en abarrotes, restaurantes (Wansoft by Clip), barberías, cafeterías, salones y gimnasios ([Clip](https://www.clip.mx/)).
* **Plataformas** `[DOCUMENTADO]`: App iOS/Android con Tap to Pay en ambos sistemas, Panel de Control web, terminales autónomas Android con 4G ilimitado sin costo (Clip Ultra, Clip Total 3, Clip Stand 2), lector Bluetooth (Clip Plus 2), accesorios (Clip Box, Clip Printer) y APIs ([Clip](https://www.clip.mx/), [Tap to Pay Android](https://www.clip.mx/soluciones/tap-to-pay-android), [Calculadora Clip](https://www.clip.mx/como-funciona-clip/calculadora-clip)).
* **Precios y comisiones (MXN)** `[DOCUMENTADO]`:
  * Tarjeta presencial contado: **2.59% + $1 MXN** promocional vigente hasta el 31 dic 2026; tasa regular documentada: **2.99% + $1 + IVA** ([Calculadora Clip](https://www.clip.mx/como-funciona-clip/calculadora-clip)).
  * Pagos digitales (Link de pago, QR, Checkout): **3.6% + IVA** ([Pagos digitales Clip](https://www.clip.mx/soluciones/pagos-online-clip)). Tarifa diferenciada de Tap to Pay: `[NO VERIFICADO]`.
  * MSI (> $300 MXN): sobretasa + IVA de **4.57%** (3m) a **27.17%** (24m) ([Blog MSI Clip](https://blog.clip.mx/articulo/como-se-cobra-a-meses-sin-intereses-con-clip)).
  * Hardware (promo / lista): Clip Plus 2 **$129** ($499), Clip Ultra **$499** ($3,299), Clip Total 3 **$599** ($4,499), Clip Stand 2 **$3,499** ($4,499), Clip Box **$1,999**, Clip Printer **$1,499** ([Calculadora Clip](https://www.clip.mx/como-funciona-clip/calculadora-clip)). Sin renta mensual; niveles Socio Clip por volumen.
* **UX, fortalezas y brechas**: Flujo centrado en calculadora rápida, pestaña *Actividad* y soporte 24/7 por WhatsApp `[DOCUMENTADO]` ([Ayuda Clip Cancelaciones](https://ayuda.clip.mx/s/article/como-cancelar-una-transaccion), [Contacto Clip](https://www.clip.mx/acerca-de-clip/contacto)). Alta sin RFC ni contrato bancario y depósito en 24 h (o 4 min vía Clip Cuenta Digital). **Brechas:** no documenta gestión de fiado/cuentas por cobrar `[NO VERIFICADO]`, sin timbrador CFDI 4.0 nativo para clientes `[DOCUMENTADO]` ([Blog Clip Facturas](https://blog.clip.mx/articulo/que-son-las-facturas-y-para-que-sirven)) y sin CoDi nativo ni voz.

### C2. Mercado Pago México (Cobros / cuenta digital / POS)
* **Perfil y mercado** `[DOCUMENTADO]`: Integra agregador (MP Agregador) y cuenta digital IFPE. Dirigido a emprendedores informales, micronegocios (abarrotes, puestos de comida, papelerías, ropa) y PyMEs multisucursal ([Terminales Point](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point), [Sistema de gestión MP](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)).
* **Plataformas** `[DOCUMENTADO]`: App iOS/Android (Point Tap en Android NFC y Tap to Pay en iPhone), Dashboard Cuenta Negocio web, Sistema de Punto de Venta web (computadora) y terminales Point Mini, Point Air y Point Smart 2 ([Terminales Point](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point), [Blog Point Tap](https://www.mercadopago.com.mx/blog/comisiones-requisitos-point-tap-mercado-pago)).
* **Precios y comisiones (MXN)** `[DOCUMENTADO]`:
  * Tarjeta presencial Point: **3.5% + IVA** al contado; MSI de **4.69%** (3m) a **27.29%** (24m) + IVA, con opción de trasladar costo al comprador ([Terminales Point](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point), [Ayuda Financiamiento MP](https://www.mercadopago.com.mx/ayuda/quiero-que-el-comprador-pague-financiamiento-point-tap_2606)).
  * Link de pago: tarjetas/Wallet/SPEI/Mercado Crédito **3.49% + $4 + IVA** (al instante), **3.19% + $4 + IVA** (7 días) o **2.95% + $4 + IVA** (30 días); efectivo OXXO/bancos **3.79% + $4 + IVA** en FAQ (tabla resumen muestra 3.49%, discrepancia documentada) ([Link de pago MP](https://www.mercadopago.com.mx/herramientas-para-vender/link-de-pago)). Tarifas exactas de QR y Point Tap: `[NO VERIFICADO]`.
  * Hardware (promo / lista): Point Mini **$99** ($499), Point Air **$349** ($2,999), Point Smart 2 **$429** ($4,499) ([Terminales Point](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point)).
  * Sistema de Punto de Venta web: 15 días gratis, luego **$99 MXN/mes** o **$950 MXN/año** ([Sistema de gestión MP](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)).
* **UX, fortalezas y brechas**: Combina cobros con cuenta digital, rendimientos (hasta 12% anual saldo disponible / 15% apartados) y Mercado Crédito `[DOCUMENTADO]`. Soporta >100 colaboradores con permisos granulares ([Blog Permisos Point Smart](https://www.mercadopago.com.mx/blog/permisos-cajeros-terminal-point-smart)). **Brechas:** las funciones de caja completa y «al fiado» viven en el Sistema de Punto de Venta web de pago ($99/mes), separadas de la app móvil gratuita `[DOCUMENTADO]` ([Sistema de gestión MP](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)); el catálogo en Point Smart 2 requiere internet para cobrar ([Blog Catálogo Point Smart](https://www.mercadopago.com.mx/blog/como-usar-catalogo-productos-point-smart)) y no tiene flujo conversacional por voz ni CoDi nativo.

### C3. Loyverse TPV (POS en la nube / inventario)
* **Perfil y mercado** `[DOCUMENTADO]`: POS freemium en la nube para restaurantes, cafeterías, bares, abarrotes y tiendas de ropa; opera en México en español ([Planes Loyverse](https://loyverse.com/es/pricing)).
* **Plataformas** `[DOCUMENTADO]`: App nativa iOS/Android (móvil/tablet), Back Office web y apps gratuitas Dashboard, KDS (cocina) y CDS (pantalla cliente); integra pagos con tarjeta en México vía **PayPal Zettle** o terminal externa no integrada ([Descarga Loyverse](https://loyverse.com/es/download-loyverse), [Loyverse y PayPal Zettle](https://help.loyverse.com/es/help/credit-cards-izettle)).
* **Precios (USD)** `[DOCUMENTADO]`: Base **$0 USD/mes** (TPV, lealtad, inventario esencial, analítica 31 días, multitienda). Complementos por tienda: Historial ilimitado **$7 USD/mes**, Gestión de empleados **$25 USD/mes**, Inventario avanzado **$25 USD/mes** — total completo **$57 USD/mes/tienda** ([POS System Pricing Loyverse](https://loyverse.com/pricing)). Sin comisión propia por transacción.
* **UX, fortalezas y brechas**: Excelente separación entre caja móvil rápida y Back Office web, cierre ciego de caja y protección por PIN de supervisor `[DOCUMENTADO]` ([Cierre de Caja](https://help.loyverse.com/es/help/shift-management-loyverse-pos), [Derechos de Acceso](https://help.loyverse.com/es/help/how-manage-access-rights-employees)). **Brechas:** costos en USD al activar módulos, sin timbrado CFDI 4.0 nativo `[NO VERIFICADO]`, reembolso en PayPal Zettle solo total ([Loyverse y PayPal Zettle](https://help.loyverse.com/es/help/credit-cards-izettle)), sin fiado/cobranza nativa ni CoDi.

### C4. Shopify POS (POS omnicanal)
* **Perfil y mercado** `[DOCUMENTADO]`: POS unificado con e-commerce Shopify para minoristas y cadenas omnicanal; opera en México ([POS Pricing Shopify MX](https://www.shopify.com/mx/pos/precios)).
* **Plataformas y limitación crítica en México** `[DOCUMENTADO]`: App iOS/Android + Shopify Admin web. Sin embargo, **Shopify Payments en México solo aplica para ventas online; no procesa pagos presenciales en POS** (salvo captura manual MOTO), exigiendo una terminal bancaria externa para cobro físico en mostrador ([Shopify Payments en México](https://help.shopify.com/es/manual/payments/shopify-payments/supported-countries/mexico)).
* **Precios** `[DOCUMENTADO]`: **POS Lite** incluido ($0 extra) desde plan Basic **$399 MXN/mes** (promo $20/mes 3 meses); **POS Pro** suma **+$89 USD/mes por sucursal**; Advanced **$399 USD/mes** y Plus **$2,300 USD/mes** (precio mensual MXN de Grow `[NO VERIFICADO]`). Comisiones online MX: **3.5% + $3 MXN** (Basic), **3.4% + $3** (Grow), **3.3% + $3** (Advanced) ([POS Pricing Shopify MX](https://www.shopify.com/mx/pos/precios), [How Much Does a POS System Cost](https://www.shopify.com/blog/pos-system-cost)).
* **UX, fortalezas y brechas**: Destacan el conteo de caja por denominaciones (`+`/`-`) y estados offline atenuados con avisos claros `[DOCUMENTADO]` ([Sesiones de registro](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/cash-register-management/register-sessions-in-shopify-pos), [Funciones offline](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/selling-offline/offline-features)). **Brechas:** fricción severa en México por falta de terminal integrada nativa, sin CFDI 4.0 nativo ([Requisitos por país](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/country-requirements)) y precio alto en USD para microcomercios.

### C5. Square (POS / cobros — Referente internacional)
* **Perfil y disponibilidad en México** `[DOCUMENTADO]`: Ecosistema integral de POS, pagos y hardware para retail, alimentos y servicios. **No opera ni procesa pagos en México** (solo EE. UU., Canadá, Japón, Australia, Reino Unido, Irlanda, Francia y España) ([Accept payment cards with Square](https://squareup.com/help/us/en/article/5085-accepted-cards), [Square Community MX](https://community.squareup.com/t5/Foro-de-la-Comunidad-Square/Disponible-en-Mexico/m-p/734454)).
* **Precios (EE. UU., USD)** `[DOCUMENTADO]`: **Free $0/mes**, **Plus $49/mes**, **Premium $149/mes**. Comisiones presenciales: **2.6% + 15¢** (Free), **2.5% + 15¢** (Plus), **2.4% + 15¢** (Premium); online/facturas **3.3% + 30¢** (Free) o **2.9% + 30¢** (Plus/Premium) ([Square Pricing](https://squareup.com/us/en/pricing), [Square Fees](https://squareup.com/help/us/en/article/5068-what-are-square-s-fees)).
* **Patrones UX de referencia para VARK AI** `[DOCUMENTADO]`:
  * **Modos por industria** asignables remotamente desde web ([Use modes with Square POS](https://squareup.com/help/us/en/article/8458-use-modes-with-square-point-of-sale)).
  * **Square House Accounts**: modelo ejemplar de fiado formal con límite de gasto, saldo corriente y cobro vía factura ([Square House Accounts](https://squareup.com/help/us/en/article/8034-create-and-charge-square-house-accounts)).
  * **Pagos offline con tarjeta** hasta 24 h (72 h para subir) con tope configurable ([Offline payments](https://squareup.com/help/us/en/article/7777-process-card-payments-with-offline-mode)).

### C6. Eleventa (POS de escritorio líder en México)
* **Perfil y mercado** `[DOCUMENTADO]`: Desarrollado por Bambú Code (Chihuahua, MX) para abarrotes, papelerías, farmacias y comercio minorista tradicional ([Comprar eleventa](https://eleventa.com/comprar)).
* **Plataformas** `[DOCUMENTADO]`: Windows 7–11 (MonoCaja y MultiCaja) + app *pulso eleventa*; nueva edición en nube **eleventa 6** en Windows, macOS, Android y iOS ([Punto de Venta eleventa](https://eleventa.com/), [Comprar eleventa](https://eleventa.com/comprar)).
* **Precios (MXN)** `[DOCUMENTADO]`: **MonoCaja $1,699 MXN** pago único; **MultiCaja $3,499 MXN** pago único (12 meses de actualizaciones/soporte incluidos); **eleventa 6 $129 MXN/mes** anual ($1,548) o **$149 MXN/mes** mensual (2 dispositivos). Timbres CFDI aparte ([Comprar eleventa](https://eleventa.com/comprar), [Compra de timbres](https://eleventa.com/aprender/compra-de-timbres)).
* **UX, fortalezas y brechas**: Referente en velocidad con teclado (`F1`, `0 + Enter`), operación 100% offline en PC, CFDI 4.0 integrado y **crédito/fiado nativo** con límite y abonos `[DOCUMENTADO]` ([Crédito eleventa 6](https://eleventa.com/aprender-eleventa6/asigna-cliente-cobra-credito), [¿Requiero internet?](https://eleventa.com/aprender/requiero-internet)). **Brechas:** transferencias y CoDi solo se registran manualmente sin conciliación bancaria automática ([Pago con transferencia](https://eleventa.com/aprender/forma-pago-transferencia)); sin asistente de voz ni borradores de recordatorios de cobranza.

### C7. Odoo POS (POS / ERP modular)
* **Perfil y mercado** `[DOCUMENTADO]`: Punto de venta web integrado a un ERP completo (inventario, contabilidad, e-commerce, CRM) con sólida localización fiscal mexicana (`l10n_mx_edi_pos`) ([Odoo PdV](https://www.odoo.com/es/app/point-of-sale-shop), [Localización México 19.0](https://www.odoo.com/documentation/19.0/applications/finance/fiscal_localizations/mexico.html)).
* **Plataformas y precios** `[DOCUMENTADO]`: Web responsivo (PC/tablet/terminal). **Una app gratis ($0)**; **Estándar US$24.90/usuario/mes** (1er año anual, lista US$31.10); **Personalizado US$49.00/usuario/mes** (lista US$61.00); **Usuario light US$8.90/mes**. Precios específicos en MXN `[NO VERIFICADO]`. PAC y créditos IAP aparte ([Precios de Odoo](https://www.odoo.com/es/pricing)).
* **UX, fortalezas y brechas**: Interfaz táctil en 3 zonas, cambio de cajero por NIP, portal de autofacturación QR/URL y soporte nativo a Mercado Pago Point Smart `[DOCUMENTADO]` ([Workflow 20.0](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/use.html), [Mercado Pago POS](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/payment_methods/terminals/mercado_pago.html)). **Brechas:** alta complejidad de configuración contable/SAT para un micronegocio, modo offline frágil (caché de navegador: no se puede cerrar ni recargar) y sin CoDi nativo ni interfaz de voz.

### C8. Stripe México (Infraestructura de pagos / checkout)
* **Perfil y mercado** `[DOCUMENTADO]`: Plataforma API-first de pagos digitales, enlaces sin código y Stripe Terminal en México para startups, SaaS, e-commerce y negocios híbridos ([Productos Stripe MX](https://stripe.com/mx/products), [Stripe Terminal MX](https://stripe.com/mx/terminal)).
* **Precios y comisiones (MXN, más IVA)** `[DOCUMENTADO]`: Tarjetas nacionales (online y Terminal MX) **3.6% + $3.00 MXN**; **SPEI $7.00 MXN** por cobro y $7.00 por reembolso; **OXXO 4% + $3.00 MXN** (no reembolsable nativamente); Tap to Pay **+$2.00 MXN/autorización**; lectores WisePad 3 (**$899**) y S710 (**$5,199**); Payment Links incluido; Invoicing Starter **0.4%** ([Tarifas Stripe México](https://stripe.com/mx/pricing), [Métodos locales MX](https://stripe.com/mx/pricing/local-payment-methods), [Docs OXXO](https://docs.stripe.com/payments/oxxo?locale=es-419)).
* **UX, fortalezas y brechas**: Estándar de oro en confiabilidad (99.999% uptime), webhooks, conciliación SPEI vía CLABE virtual y checkout de alta conversión `[DOCUMENTADO]` ([Docs SPEI MX](https://docs.stripe.com/payments/mx-bank-transfers?locale=es-419)). **Brechas:** no es un POS ni una app de mostrador lista para tenderos, no soporta CoDi en México ([Métodos locales MX](https://stripe.com/mx/pricing/local-payment-methods)) y sus comisiones fijas + porcentuales castigan tickets chicos.

---

## 3. Ecosistema CoDi, API de Pey y apps de fiado/cobranza en México

### 3.1 API de Pey (`pey.mx` / `docs.pey.mx` / `pey.build`)
* **Rol legal y operación** `[DOCUMENTADO]`: Pey (Koshi, S.A. de C.V., CDMX) es **desarrollador tercero certificado de CoDi ante Banxico**; no custodia fondos ni es banco: genera solicitudes CoDi que se liquidan vía SPEI directo a la CLABE del comercio ([Términos y condiciones del API – Pey](https://pey.mx/legal/terminos-api)).
* **Endpoints públicos confirmados (`https://api.pey.mx`, Bearer Auth)** `[DOCUMENTADO]`:
  * `POST /codi/qr`: genera código QR CoDi (`amount`, `concept`, `expiration`, `numRef`) ([Documentación Pey](https://docs.pey.mx/)). Payload exacto de respuesta: `[NO VERIFICADO]`.
  * `POST /codi/pn`: envía notificación push CoDi a celular de 10 dígitos (`amount` > 0 y ≤ 1,000,000 MXN en esquema, `expiration` mín. 360 s, `metadata` hasta 50 pares); retorna `transactionId` (ULID) y `codiId` (folio Banxico de 20 dígitos) ([Crear notificación push – Pey](https://docs.pey.mx/docs/api/create-push-notification/)).
  * `POST /payment-link/create`: genera enlace alojado (`app.pey.mx/payment-link/<id>`) compatible con **CoDi, tarjetas, Apple Pay y Google Pay** (métodos no-CoDi requieren vincular Stripe), con soporte para propinas (`hasTip`) y pagos parciales (`isMultiplePayments`) ([Crear link de pago – Pey](https://docs.pey.mx/docs/api/create-payment-link/)).
  * **Webhooks y consulta `GET`**: webhooks firmados con **Standard Webhooks** (`webhook-signature`), 1 webhook por API key; evento `codi.qr.payment_received` (con `amount`, `codiQrId`, `transactionId`, `datePaid`, `numRef`, `metadata.trackingKey`) más eventos push/link ([Configurar webhooks – Pey](https://docs.pey.mx/en/docs/tutorials/getting-started/set-up-webhooks/), [Webhook QR CoDi – Pey](https://docs.pey.mx/docs/webhooks/codi/qr/)). Consulta paginada de pagados en `GET /transaction/bank-account/:id` ([Consultar transacciones – Pey](https://docs.pey.mx/docs/api/get-bank-account-transactions/)).
* **Restricciones y requisitos del Hackatón** `[DOCUMENTADO]`: Las reglas exigen operación en **ambiente productivo**, generar al menos un Mensaje de Cobro CoDi vía API y reaccionar a su resultado ([Reglas Hackatón México](https://hackatonmexico.com/reglas)). Pey ofrece cuenta bancaria de pruebas inmediata en producción (`$0.01 MXN`, no reembolsables) porque el alta de CLABE propia tarda 5 días hábiles ante Banxico ([Crear una API key – Pey](https://docs.pey.mx/docs/tutorials/getting-started/create-an-api-key/)). Operar multi-comercio con cuentas de terceros post-hackatón requiere **Contrato Particular por escrito** (cláusula 5.4) ([Términos API Pey](https://pey.mx/legal/terminos-api)). Límites exactos de rate-limiting (`429 CALL_LIMIT_REACHED`): `[NO VERIFICADO]`.

### 3.2 CoDi de Banxico en 2026: oportunidades y barreras reales
* **Reglas y cifras clave** `[DOCUMENTADO]`: **0% de comisión** para comercio y pagador, 24/7 sobre SPEI, sin devolución nativa (reembolso por SPEI manual) ([Banxico – CoDi](https://www.banxico.org.mx/sistemas-de-pago/codi-cobro-digital-banco-me.html), [CoDi para cobrar](https://www.codi.org.mx/secundarias/cobrar.html)). Límite normativo mínimo de **$8,000 MXN** por operación ([Circular 8/2019](https://www.banxico.org.mx/marco-normativo/normativa-emitida-por-el-banco-de-mexico/circular-14-2017/%7B09910831-DD20-8D60-9D26-1997F4A1C6B9%7D.pdf)), sujeto en 2026 al banco y al **Monto Transaccional del Usuario (MTU)** (guías reportan $8,000–$25,000 MXN) ([SPEI y MTU – Kapital](https://kapital.com/blog/educacion-financiera/spei-horarios-limites-comisiones)). En junio 2026, la **Circular 9/2026** creó la **Cuenta Nivel 2 Bis** para pequeños comercios elevando el tope mensual a **15,000 UDIs** ([Circular 9/2026 – Banxico](https://www.banxico.org.mx/marco-normativo/normativa-emitida-por-el-banco-de-mexico/circular-14-2017/%7B33EFD864-87F6-89BF-9F19-35E4D80E4CF4%7D.pdf), [Nuevas reglas 2026 – Mundi](https://mundi.io/finanzas/nuevas-reglas-de-banxico-para-pagos-digitales-en-2026/)).
* **Adopción y fricciones** `[DOCUMENTADO]`: A julio 2026, CoDi acumulaba **23.2 millones de cuentas validadas** (37% debajo de la meta ABM de 37M) y 21.5M de transacciones; el efectivo sigue concentrando ~85% de pagos. **Barreras reales:** 2–4 toques ocultos en apps bancarias, cobertura desigual (25 de 48 bancos con banca móvil reportan CoDi activo), dependencia de internet en ambos equipos y conciliación manual cuando se usa QR estático ([Mexico Business News – Sept 2026](https://mexicobusiness.news/es/finance/news/codi-232-millones-de-cuentas-37-bajo-meta-2026), [Avances CoDi – Banxico](https://www.banxico.org.mx/sistemas-de-pago/codi-avances-banco-mexico.html)).

### 3.3 Apps de fiado/cobranza en México y demos del ecosistema Pey

| Solución | Fiado / cuentas por cobrar | WhatsApp / Voz / IA | Verificación automática CoDi | Fuente verificada |
| :--- | :--- | :--- | :--- | :--- |
| **Treinta** | `confirmada` — Deudas, abonos y saldo en app móvil `[DOCUMENTADO]`. | `parcial` — Comprobantes/recordatorios por WhatsApp; sin plan gratis visible en MX sept. 2026 `[DOCUMENTADO]`. | `no disponible (documentado)` — Solo etiqueta manual de caja. | [Control de deudas](https://treinta.co/control-de-deudas/) · [Guía CoDi Treinta](https://treinta.co/blog/codi-cobrar-negocio/) |
| **Alegra / POS** | `confirmada` — Cartera ligada a CFDI 4.0 para pymes `[DOCUMENTADO]`. | `confirmada` — Alegra Bot en WhatsApp, dictado por voz y Agente de Cobros IA (plan Plus+) `[DOCUMENTADO]`. | `no disponible (documentado)` — El comercio valida pagos manualmente. | [Agente de cobros IA](https://ayuda.alegra.com/mex/agente-de-cobros-con-ia) · [WhatsApp IA](https://ayuda.alegra.com/mex/crear-facturas-y-clientes-usando-whatsapp-ia) |
| **Pulpos** | `confirmada` — Fiado con límite de crédito y abonos múltiples `[DOCUMENTADO]`. | `parcial` — Portal de Clientes vía WhatsApp/QR; voz `[NO VERIFICADO]`. | `no disponible (documentado)` — Cliente sube comprobante y comercio aprueba a mano. | [Pulpos Abarrotes](https://pulpos.com/tiendas-de-abarrotes/) · [Portal Clientes](https://ayuda.pulpos.com/gestionar-deuda-de-clientes-desde-el-portal-de-clientes) |
| **Cuenti** | `confirmada` — Cuentas por cobrar sobre facturación (enfoque Colombia) `[DOCUMENTADO]`. | `parcial` — App auxiliar WhatsApp/SMS; voz `[NO VERIFICADO]`. | `no verificada` — Sin CoDi documentado. | [Funcionalidades Cuenti](https://cuenti.com/funcionalidades/) |
| **Abona** | `confirmada` — Especializada en fiados y abonos en MX `[DOCUMENTADO]`. | `confirmada` — Recordatorios automáticos WhatsApp desde plan Cobra ($149 MXN/mes) `[DOCUMENTADO]`. | `no verificada` — Sin CoDi ni voz documentada. | [Abona vs Treinta](https://abona.mx/alternativa-a-treinta.html) |
| **Demos Hackatón México** | `no verificada` — Existen **Varísimo** (CoDi WhatsApp), **Barrio** (pedidos voz/texto + CoDi) y **Abarpay** (POS CoDi) `[DOCUMENTADO]`. | `parcial` — Validan interés en voz/WhatsApp + CoDi, sin evidencia pública de cobranza de fiado integral `[NO VERIFICADO]`. | `confirmada` — Usan API de Pey `[DOCUMENTADO]`. | [Hackatón México](https://hackatonmexico.com/) |

---

## 4. Matriz comparativa funcional consolidada (9 módulos)

Estados conforme al brief: `confirmada` · `parcial` · `no disponible (documentado)` · `no verificada` · `no aplica` (y `propuesta MVP` para VARK AI).

| Módulo | C1 Clip | C2 Mercado Pago | C3 Loyverse | C4 Shopify POS | C5 Square *(EE. UU.)* | C6 Eleventa | C7 Odoo POS | C8 Stripe MX | **VARK AI (`[PROPUESTO]` MVP)** |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Venta** | `confirmada` ([link](https://www.clip.mx/soluciones/inventario-digital)) | `confirmada` ([link](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)) | `confirmada` ([link](https://loyverse.com/advanced-inventory)) | `confirmada` ([link](https://www.shopify.com/mx/pos/precios)) | `confirmada` ([link](https://squareup.com/help/us/en/article/8334-set-up-item-grid)) | `confirmada` ([link](https://eleventa.com/aprender/mas-informacion)) | `confirmada` ([link](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/use.html)) | `parcial` ([link](https://stripe.com/mx/payments/payment-links)) | `parcial` — Registro rápido de pedido/concepto por voz o texto (sin SKU masivo en MVP). |
| **2. Cobro (CoDi/QR/Link)** | `parcial` — Sin CoDi verificado ([link](https://www.clip.mx/soluciones/pagos-online-clip)) | `parcial` — Sin CoDi verificado ([link](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point)) | `parcial` — Zettle MX, sin CoDi ([link](https://help.loyverse.com/es/help/credit-cards-izettle)) | `parcial` — Sin terminal MX ni CoDi ([link](https://help.shopify.com/es/manual/payments/shopify-payments/supported-countries/mexico)) | `no disponible (documentado)` en MX ([link](https://squareup.com/help/us/en/article/5085-accepted-cards)) | `parcial` — CoDi manual ([link](https://eleventa.com/aprender/forma-pago-transferencia)) | `parcial` — Sin CoDi verificado ([link](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/payment_methods.html)) | `parcial` — SPEI/OXXO, sin CoDi ([link](https://stripe.com/mx/pricing/local-payment-methods)) | **`confirmada` (propuesta MVP)** — CoDi QR, push y link vía Pey con verificación real. |
| **3. Posventa** | `confirmada` ([link](https://ayuda.clip.mx/s/article/como-cancelar-una-transaccion)) | `confirmada` ([link](https://www.mercadopago.com.mx/ayuda/devolver-pago-point_21399)) | `confirmada` ([link](https://help.loyverse.com/es/help/receipts-list-pos)) | `confirmada` ([link](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/payment-management/store-credit/returns-and-exchanges)) | `confirmada` ([link](https://squareup.com/help/us/en/article/6116-process-refunds)) | `confirmada` ([link](https://eleventa.com/aprender/ventas-devoluciones-y-cancelaciones)) | `confirmada` ([link](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/use.html)) | `parcial` — OXXO sin reembolso ([link](https://docs.stripe.com/payments/oxxo?locale=es-419)) | `parcial` — Historial y comprobante de estado verificado (CoDi no tiene devolución nativa). |
| **4. Caja** | `parcial` ([link](https://shop.clip.mx/products/clip-box)) | `confirmada` ([link](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)) | `confirmada` ([link](https://help.loyverse.com/es/help/shift-management-loyverse-pos)) | `confirmada` ([link](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/cash-register-management/register-sessions-in-shopify-pos)) | `confirmada` ([link](https://squareup.com/help/us/en/article/8344-start-and-end-a-cash-drawer-session)) | `confirmada` ([link](https://eleventa.com/aprender/cortes)) | `confirmada` ([link](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/use.html)) | `no aplica` ([link](https://docs.stripe.com/payouts)) | `parcial` — Resumen diario hablado/visual de cobros confirmados y cartera pendiente. |
| **5. Inventario** | `parcial` ([link](https://www.clip.mx/soluciones/inventario-digital)) | `confirmada` ([link](https://www.mercadopago.com.mx/blog/guia-catalogo-productos-control-stock)) | `confirmada` ([link](https://help.loyverse.com/es/help/advanced-inventory-management)) | `confirmada` ([link](https://www.shopify.com/mx/pos/precios)) | `confirmada` ([link](https://squareup.com/help/us/en/article/8330-use-inventory-tracking-for-square-invoices)) | `confirmada` ([link](https://eleventa.com/aprender/mas-informacion)) | `confirmada` ([link](https://www.odoo.com/documentation/19.0/applications/finance/fiscal_localizations/mexico.html)) | `no aplica` ([link](https://stripe.com/mx/products)) | `no aplica` (fuera de alcance MVP; P2). |
| **6. Clientes y fiado** | `no verificada` ([link](https://www.clip.mx/soluciones/pagos-online-clip)) | `parcial` — Solo web $99/mes ([link](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)) | `parcial` — Lealtad, sin fiado ([link](https://help.loyverse.com/es/help/how-work-customer-base-back-office)) | `parcial` — B2B solo Plus ([link](https://www.shopify.com/blog/pos-system-cost)) | `confirmada` — House Accounts ([link](https://squareup.com/help/us/en/article/8034-create-and-charge-square-house-accounts)) | `confirmada` — Crédito nativo ([link](https://eleventa.com/aprender-eleventa6/asigna-cliente-cobra-credito)) | `confirmada` — Cuenta cliente ([link](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/payment_methods.html)) | `parcial` — Facturas B2B ([link](https://stripe.com/mx/invoicing)) | **`confirmada` (propuesta MVP)** — Clientes, adeudos, abonos, saldo real y recordatorios. |
| **7. Administración** | `confirmada` ([link](https://blog.clip.mx/articulo/3-cosas-que-puedes-hacer-con-clip-empresas)) | `confirmada` ([link](https://www.mercadopago.com.mx/blog/permisos-cajeros-terminal-point-smart)) | `confirmada` ([link](https://loyverse.com/pricing)) | `confirmada` ([link](https://www.shopify.com/mx/pos/precios)) | `confirmada` ([link](https://squareup.com/help/us/en/article/5381-in-app-summaries-and-reports)) | `confirmada` ([link](https://eleventa.com/aprender/mas-informacion)) | `confirmada` ([link](https://www.odoo.com/es/pricing)) | `confirmada` ([link](https://docs.stripe.com/get-started/account/teams)) | `parcial` — Dashboard simple por negocio aislado con RLS (multi-sucursal fuera de MVP). |
| **8. Facturación CFDI MX** | `parcial` — Solo comisiones ([link](https://ayuda.clip.mx/s/article/obtener-factura-clip-comisiones)) | `parcial` — Alcance CFDI `[NO VERIFICADO]` ([link](https://www.mercadopago.com.mx/herramientas-para-vender/sistemas-de-gestion)) | `no disponible (documentado)` ([link](https://help.loyverse.com/es/help/how-taxes-are-calculated)) | `no disponible (documentado)` ([link](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/country-requirements)) | `no aplica` ([link](https://squareup.com/help/us/en/article/5085-accepted-cards)) | `confirmada` — CFDI 4.0 ([link](https://eleventa.com/aprender/compra-de-timbres)) | `confirmada` — CFDI 4.0 ([link](https://www.odoo.com/documentation/19.0/applications/finance/fiscal_localizations/mexico.html)) | `parcial` — Vía socios ([link](https://stripe.com/mx/invoicing)) | `no aplica` (fuera de alcance MVP; P2). |
| **9. Resiliencia offline** | `parcial` ([link](https://blog.clip.mx/articulo/terminal-tpv-offline)) | `parcial` ([link](https://www.mercadopago.com.mx/blog/cobrar-sin-conexion-modo-offline-terminal-point)) | `parcial` ([link](https://help.loyverse.com/es/help/offline-work-of-pos)) | `parcial` ([link](https://help.shopify.com/es/manual/sell-in-person/shopify-pos/selling-offline/offline-features)) | `confirmada` ([link](https://squareup.com/help/us/en/article/7777-process-card-payments-with-offline-mode)) | `confirmada` ([link](https://eleventa.com/aprender/requiero-internet)) | `parcial` ([link](https://www.odoo.com/documentation/20.0/applications/sales/point_of_sale/use.html)) | `parcial` — Solo Terminal ([link](https://docs.stripe.com/terminal/features/operate-offline/overview)) | `parcial` — Fallback de voz→texto, reintento idempotente y consulta `GET` si falla webhook. |

---

## 5. Ideas originales para VARK AI (`[PROPUESTO]`)

Todas las ideas siguientes parten de las brechas verificadas en el benchmark y respetan las reglas de seguridad de `VARK_AI_PROYECTO.md` (el servidor conserva autoridad sobre saldos y cobros; nunca se confirma un pago por captura ni por afirmación de la IA).

### 1. «Libreta Parlante con Cierre Verificado» (Zero-Screenshot Fiado Loop)
* **Qué resuelve:** Elimina la ruptura entre anotar una deuda y validar el pago sin depender de capturas manipulables ni revisar la app bancaria manualmente.
* **Cómo funciona:** El comerciante dicta «Registra a Carlos con 200 pesos por su pedido» → tarjeta táctil de confirmación → luego «Cobra los 200 a Carlos» → VARK AI genera un **QR dinámico CoDi** (`POST /codi/qr`) o una **notificación push al celular** (`POST /codi/pn`) vía Pey y solo descuenta el adeudo cuando el backend recibe el webhook firmado (`codi.qr.payment_received`) o confirma `status: PAID` por consulta autenticada `GET`.

### 2. «Cobranza Empática en 3 Tonos + Enlace de Abono Parcial»
* **Qué resuelve:** Muchos microcomerciantes pierden dinero porque les da pena cobrar a vecinos o clientes frecuentes.
* **Cómo funciona:** Al pedir «Prepara un recordatorio para Ana», el agente redacta el mensaje seleccionando entre tres tonos calibrados al español de México (**Amable / Vecinal**, **Recordatorio Claro** y **Propuesta de Abono Parcial**), mostrando el monto exacto desde PostgreSQL y adjuntando un enlace de pago de Pey (`POST /payment-link/create`, con `isMultiplePayments: true` si el cliente abonará en partes). Nunca se envía sin confirmación explícita del comerciante (copiar / abrir WhatsApp / enviar).

### 3. «Cobro Compuesto Inteligente» (Pedido nuevo + deuda arrastrada)
* **Qué resuelve:** En la práctica, el cliente que debe llega a comprar algo nuevo y dice «cóbremelo todo junto». Ningún POS simple resuelve esa asignación sin errores.
* **Cómo funciona:** Ante «Cobra 350 del pedido de hoy más los 200 que debe Carlos», el agente presenta un desglose atómico (`$350 nuevo + $200 adeudo #14 = $550 MXN`), solicita confirmación única y, al confirmarse el pago vía Pey, distribuye el monto en `payment_allocations` liquidando primero el adeudo vencido y registrando la venta nueva en una sola transacción SQL.

### 4. «Modo Mostrador Manos Libres con Doble Candado» (Hablar para preparar, tocar para ejecutar)
* **Qué resuelve:** El temor de que la IA malentienda un monto en un local ruidoso (licuadora, calle, clientes hablando).
* **Cómo funciona:** La voz **nunca ejecuta directamente** una escritura ni un cobro. Cada comando mutante genera una **Tarjeta de Confirmación Efímera** (expira en 120 s, ligada a `confirmation_id` e `idempotency_key` en servidor) con botones gigantes de «Confirmar» y «Corregir». Si hay ruido o falla el micrófono, aparecen 4 chips de acción rápida sobre el teclado (`+ Adeudo`, `Cobrar CoDi`, `¿Quién me debe?`, `Recordatorio`).

### 5. «Escudo Anti-Ambigüedad y Desambiguación Visual»
* **Qué resuelve:** En barrios mexicanos abundan homónimos («Carlos», «Doña Mary», «Juan»).
* **Cómo funciona:** Si `search_customer("Carlos")` devuelve más de un registro, el agente no adivina: muestra tarjetas compactas diferenciadas por apellido/apodo, último concepto y saldo pendiente (`Carlos Ruiz · Debe $200 · Pedido 25 nov` vs. `Carlos López · Al corriente`) para selección con un toque.

### 6. «Fallback Inteligente ante Cobertura Bancaria de CoDi»
* **Qué resuelve:** Dado que solo 25 de 48 bancos reportan CoDi activo en México (`[DOCUMENTADO]` en [Mexico Business News](https://mexicobusiness.news/es/finance/news/codi-232-millones-de-cuentas-37-bajo-meta-2026)), un cliente puede decir «mi banco no tiene CoDi».
* **Cómo funciona:** En la misma pantalla de cobro pendiente, VARK AI ofrece un botón secundario «¿Su banco no tiene CoDi?» que cambia el mecanismo a **Link de pago de Pey** (`POST /payment-link/create`, compatible con tarjetas/Apple Pay/Google Pay si el comercio vinculó Stripe) o permite registrar un pago en efectivo manual claramente etiquetado como *Manual (no verificado por banco)* para no mezclar evidencia real con registro manual.

### 7. «Corte Hablado del Día y Semáforo de Cartera»
* **Qué resuelve:** Los dueños no tienen tiempo de navegar reportes tabulares al cerrar el negocio.
* **Cómo funciona:** Con un toque o frase («¿Cómo nos fue hoy?»), VARK AI consulta `get_sales_summary` y `list_outstanding_receivables` en base de datos y responde con tres métricas verificadas: **Cobrado hoy (confirmado)**, **Pendiente en espera de pago** y **Top 3 deudores por antigüedad** con indicador visual (verde < 3 días, ámbar 3–7 días, rojo > 7 días).

### 8. «Expediente Verificable de Flujo CoDi» (Visión post-MVP P2)
* **Qué resuelve:** Microcomercios informales que hoy no pueden demostrar ingresos ante proveedores o instituciones porque cobran en efectivo.
* **Cómo funciona:** Exportación mensual en CSV/PDF de cobros CoDi conciliados con `codiId` y `trackingKey` de Banxico/Pey como constancia ordenada de flujo (sin ofrecer crédito ni custodia de dinero).

---

## 6. Posibles aplicaciones y verticales prioritarias (`[PROPUESTO]`)

Aunque VARK AI nace como agente transversal para microcomercios, su combinación de **voz + libreta de adeudos + cobro CoDi 0% verificable** tiene encaje diferenciado en seis verticales concretas en México:

| Vertical / Aplicación | Dolor operativo específico | Flujo estrella en VARK AI | Mecanismo Pey óptimo |
| :--- | :--- | :--- | :--- |
| **1. Tiendas de abarrotes y misceláneas** | Libreta de fiado desordenada, manos ocupadas despachando, márgenes muy bajos (<10%) donde pagar 3.5% de comisión destruye utilidad. | «Apunta 85 pesos de despensa a Doña Rosa» + «Cobra el acumulado de Doña Rosa». | QR dinámico CoDi en mostrador (`POST /codi/qr`). |
| **2. Fondas, taquerías, cafeterías y puestos de comida** | Manos ocupadas o sucias cocinando; cuentas abiertas de oficinistas o vecinos que pagan al final de la semana. | «Agrega 2 comidas corridas de 90 a la cuenta de Luis» + cobro compuesto el viernes. | QR CoDi en barra o pantalla orientada al cliente. |
| **3. Talleres, estéticas, barberías y lavanderías** | Anticipos al dejar prenda/auto + saldo pendiente al entregar; clientes que olvidan recoger o pagar. | «Registra anticipo y 320 pendientes de tintorería para Ana» + borrador de recordatorio «Ya está lista tu ropa» con link/push CoDi. | Notificación push CoDi (`POST /codi/pn`) o Link de pago. |
| **4. Venta por catálogo, repostería casera y entregas locales** | Cobros 100% a distancia; dependencia extrema de capturas de transferencia por WhatsApp. | «Envía cobro de 450 a Sofía por el pastel» → notificación push directa a su app bancaria sin esperar captura. | `POST /codi/pn` + Link de pago con abonos parciales (`isMultiplePayments`). |
| **5. Profesionistas independientes, tutores y entrenadores** | Seguimiento manual de clases o sesiones semanales sin querer pagar un ERP ni cobrar por terminal física. | «¿Quién no me ha pagado las clases de esta semana?» → borradores en tono amable en 10 segundos. | Link de pago Pey / push CoDi. |
| **6. Preventa y reparto local B2B (agua, pan, tortillas, insumos)** | Chóferes manejando efectivo riesgoso y conciliando cuentas de tienditas al final de la ruta. | Cobro por voz al entregar mercancía; el dueño ve en tiempo real los pagos confirmados sin esperar a que regrese la camioneta. | QR CoDi en celular del repartidor + dashboard central. |

---

## 7. Propuesta de diseño original (UX/UI, flujos y Design System) (`[PROPUESTO]`)

Inspirado en los mejores patrones comprobados del benchmark —la **inmediatez** de Clip, la **separación de capas** de Loyverse, el **control de estados atenuados** de Shopify POS y las **cuentas de la casa** de Square— pero diseñado de cero con una identidad **Conversational-First** (no un POS tradicional con un chatbot pegado encima).

### 7.1 Principios de diseño
1. **Regla del Pulgar (Mobile-First, una sola mano):** Controles primarios (botón de micrófono Push-to-Talk, barra de texto, botones de confirmación) ubicados en el tercio inferior de la pantalla; áreas táctiles mínimas de `48 × 48 px` (`56 px` para acciones primarias).
2. **Doble señal de estado (nunca solo color):** Todo cobro y adeudo muestra **ícono + etiqueta textual + color** (`⏳ Pendiente`, `✅ Confirmado por Pey/CoDi`, `⚠️ Expirado`, `❌ Fallido`) para accesibilidad y lectura rápida bajo sol o prisa.
3. **Números tabulares y verdad financiera visible:** Todos los montos en MXN usan `font-variant-numeric: tabular-nums` y etiquetan claramente el entorno (`MODO PRUEBA PEY` vs. `PRODUCCIÓN`) y la fuente de verificación (`Verificado por CoDi` vs. `Registro manual`).
4. **Cero callejones sin salida:** Si el navegador bloquea el micrófono o falla el LLM, la interfaz nunca se bloquea; despliega controles directos de texto y formularios rápidos.

### 7.2 Arquitectura de información (5 pantallas núcleo MVP)

| Pantalla | Navegación | Objetivo principal | Componentes clave |
| :--- | :--- | :--- | :--- |
| **1. Inicio (Dashboard)** | Tab 1 (`Inicio`) | Pulso financiero inmediato en 3 segundos. | 3 KPI cards reales (Cobrado hoy, Por cobrar total, Cobros en espera), botón flotante central al Agente de Voz, lista corta de actividad reciente verificada y semáforo de deudores. |
| **2. Agente VARK** | Tab central destacado (`Hablar`) | Núcleo operativo por voz y texto. | Hilo conversacional con **tarjetas interactivas** (Confirmación de adeudo, Tarjeta QR/Push CoDi con estado en vivo, Borrador de recordatorio editable), barra inferior con botón de micrófono grande + input de texto + 4 chips de acceso rápido. |
| **3. Clientes y Adeudos** | Tab 3 (`Clientes`) | Libreta digital estructurada y respaldo manual. | Buscador instantáneo, filtros (`Todos`, `Con adeudo`, `Vencidos`), ficha del cliente con historial cronológico, botón directo «Cobrar con CoDi» y «Preparar recordatorio». |
| **4. Cobros** | Tab 4 (`Cobros`) | Auditoría, seguimiento y reintento seguro. | Lista filtrable por estado (`Pendiente`, `Pagado`, `Expirado`, `Fallido`), vista detalle con QR ampliable a pantalla completa, folio `codiId`/`transactionId`, botón «Verificar estado» (`GET`) y «Reintentar cobro» con nueva `idempotency_key`. |
| **5. Negocio y Cuenta** | Ícono superior (`Ajustes`) | Configuración mínima y transparencia de entorno. | Nombre del negocio, estado de conexión Pey/CoDi (badge de prueba/producción), prueba de micrófono, preferencias de tono de cobranza y cierre de sesión. |

### 7.3 Diagramas de flujos críticos (`[PROPUESTO]`)

#### Flujo 1: Registro de adeudo, cobro CoDi y confirmación verificada (idempotente)

```mermaid
flowchart TD
    A[Comerciante habla o escribe: Cobra 200 a Carlos] --> B[Backend + Agente IA]
    B --> C{¿Cliente único y datos completos?}
    C -- No: homónimos --> D[Mostrar tarjetas de desambiguación]
    D --> B
    C -- No: falta monto/concepto --> E[Preguntar dato faltante]
    E --> B
    C -- Sí --> F[Consultar saldo real en Supabase]
    F --> G[Tarjeta de Confirmación en UI con expiración 120s]
    G -- Cancelar / Editar --> A
    G -- Confirmar --> H[Crear payment_request con idempotency_key]
    H --> I[API Pey: POST /codi/qr o /codi/pn]
    I --> J[Mostrar QR / Push en estado PENDIENTE]
    J --> K[Cliente autoriza pago en app bancaria]
    K --> L{Confirmación del proveedor}
    L -- Webhook firmado Standard Webhooks --> M[Validar firma, monto, moneda y unicidad]
    L -- Consulta manual GET /transaction --> M
    M --> N[Transacción SQL: status PAID + payment_allocations]
    N --> O[UI actualiza en tiempo real: CONFIRMADO + saldo actualizado]
```

#### Flujo 2: Degradación segura ante fallos operativos

```mermaid
flowchart LR
    U[Acción del comerciante] --> M{¿Micrófono disponible?}
    M -- No --> T[Activar teclado + chips rápidos]
    M -- Sí --> V[Web Speech API es-MX]
    V --> AI{¿Agente IA responde?}
    AI -- Timeout / Error --> F[Abrir formulario rápido de 2 campos: Cliente + Monto]
    AI -- OK --> P{¿Cliente tiene CoDi en su banco?}
    P -- Sí --> QR[QR o Push CoDi 0% comisión]
    P -- No --> LK[Fallback: Link de pago Pey o registro manual etiquetado]
```

### 7.4 Anatomía de los 3 componentes UI más críticos

1. **Tarjeta de Confirmación de Operación (Confirm-Card):**
   * Encabezado con tipo de acción (`Nuevo cobro CoDi` / `Registrar adeudo`).
   * Cuerpo con 3 líneas escaneables: **Cliente**, **Concepto / Desglose** y **Monto grande en MXN** (`$550.00 MXN`).
   * Pie con temporizador discreto (`Expira en 1:58`) y dos botones de alto contraste: `Confirmar y generar QR` (primario verde menta) y `Editar` (secundario contorno).
2. **Tarjeta de Cobro CoDi en Vivo (Payment-Card):**
   * QR de alto contraste sobre **fondo blanco puro obligatorio** (incluso en modo oscuro, para garantizar lectura inmediata por cámaras de gama baja en mostradores mal iluminados).
   * Indicador de estado en tiempo real (`⏳ Esperando confirmación bancaria...`), botón «Ampliar QR para cliente», botón «Enviar push por celular» / «Copiar enlace» y botón «Verificar ahora».
3. **Tarjeta de Borrador de Recordatorio (Reminder-Card):**
   * Selector de 3 pastillas de tono (`Amable`, `Claro`, `Abono parcial`).
   * Caja de texto editable prellenada con el saldo exacto de PostgreSQL.
   * Botón «Copiar mensaje» y «Abrir en WhatsApp» (usando `wa.me` sin envío automático silencioso).

### 7.5 Propuesta de Design System base (`[PROPUESTO]`)

Partiendo de la dirección sugerida en `VARK_AI_PROYECTO.md` (azul oscuro + verde menta), se propone un sistema **Dual-Contrast** (modo oscuro principal para reducir fatiga en interiores y modo claro opcional de alto contraste para puestos al aire libre / tianguis bajo sol directo):

| Token | Modo Oscuro (Principal) | Modo Claro (Exterior / Sol) | Uso semántico |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#0B1220` (Azul medianoche) | `#F8FAFC` (Gris hielo) | Fondo principal de la app |
| `--bg-surface` | `#131E32` (Azul pizarra) | `#FFFFFF` (Blanco puro) | Tarjetas, modales y barra inferior |
| `--border-subtle` | `#24344D` | `#E2E8F0` | Separadores y bordes de tarjetas |
| `--brand-accent` | `#2DD4BF` (Verde menta brillante) | `#0D9488` (Teal profundo) | CTA primario, botón de voz activo, foco |
| `--text-primary` | `#F8FAFC` (Contraste > 14:1) | `#0F172A` (Contraste > 15:1) | Títulos, montos MXN, cuerpo principal |
| `--text-secondary` | `#94A3B8` (Contraste > 5.5:1) | `#475569` (Contraste > 7:1) | Fechas, conceptos, metadatos |
| `--status-paid` | `#22C55E` + ícono `check-circle` | `#15803D` | Cobro confirmado por proveedor |
| `--status-pending` | `#F59E0B` + ícono `clock` | `#B45309` | Cobro o adeudo pendiente |
| `--status-error` | `#F87171` + ícono `alert-triangle` | `#B91C1C` | Fallo, expirado o adeudo vencido |

* **Tipografía sugerida:** `Plus Jakarta Sans` o `Inter` para interfaz y conversación (alta legibilidad en pantallas pequeñas) + `tabular-nums` en todas las cifras monetarias.
* **Regla QR obligatoria:** Todo código QR renderizado debe llevar un contenedor blanco `#FFFFFF` con zona tranquila (*quiet zone*) mínima de `16 px` alrededor.

---

## 8. Priorización MVP (P0 / P1 / P2) y plan de validación humana (`[PROPUESTO]`)

Aplicando los pesos del brief (`contexto_benchmark_pos.md`: Utilidad 30%, Frecuencia/Gravedad 25%, Evidencia 20%, Facilidad técnica 15%, Diferenciación 10%) alineados al calendario de 16 días (27 nov – 12 dic 2026):

| Prioridad | Capacidad | Puntaje ponderado (1–5) | Justificación basada en evidencia |
| :--- | :--- | :---: | :--- |
| **P0 (Hackatón obligatorio)** | Integración real Pey/CoDi (`POST /codi/qr` + webhook firmado `Standard Webhooks` + `GET` fallback) | **4.85** | Requisito explícito de las [Reglas del Hackatón](https://hackatonmexico.com/reglas) y mayor brecha frente a C1–C8. |
| **P0 (Hackatón obligatorio)** | Agente conversacional texto + voz (`Web Speech API`) con Tarjeta de Confirmación server-side | **4.70** | Diferenciador central; el doble candado evita errores de montos en ambientes ruidosos. |
| **P0 (Hackatón obligatorio)** | Clientes, adeudos, saldo calculado en PostgreSQL/RLS y conciliación idempotente | **4.65** | Resuelve el dolor diario del fiado con exactitud financiera verificable. |
| **P0 (Hackatón obligatorio)** | Borradores de recordatorio de cobranza en 3 tonos (revisión y copia/WhatsApp manual) | **4.35** | Alta utilidad percibida y baja complejidad técnica sin riesgo de spam automatizado. |
| **P1 (Si sobra tiempo antes del día 12)** | Notificación push CoDi (`POST /codi/pn`) y cobro compuesto (venta nueva + adeudo) | **4.20** | Gran impacto en venta a distancia y demo en vivo; depende de probar `POST /codi/pn` temprano. |
| **P1 (Si sobra tiempo)** | Fallback a Link de pago Pey (`isMultiplePayments` para abonos parciales) y síntesis de voz | **3.95** | Mitiga bancos sin CoDi y mejora accesibilidad manos libres. |
| **P2 (Post-Hackatón)** | Contrato multi-comercio con Pey (cláusula 5.4), envíos programados WhatsApp Business, inventario ligero, exportación de flujo CoDi y evaluación CFDI | **3.50** | Requiere trámites legales/comerciales o excede el plazo de un solo desarrollador. |

### Plan mínimo de validación humana (2–3 comerciantes, días 11–13)
1. **Prueba de tarea cronometrada:** Comparar cuántos segundos y toques le toma al comerciante registrar un fiado y generar un cobro en su método actual (libreta + app bancaria) vs. dictarlo en VARK AI.
2. **Prueba de ruido y confianza:** Probar comandos reales en mostrador con ruido ambiental para validar si la Tarjeta de Confirmación genera confianza suficiente antes de emitir el QR.
3. **Prueba de tono de cobranza:** Mostrar los 3 borradores de recordatorio a 2–3 tenderos/prestadores de servicios y verificar cuál enviarían realmente a un cliente conocido.

---

## 9. Registro de fuentes, discrepancias y asuntos `[NO VERIFICADO]`

### Discrepancias detectadas en fuentes oficiales
* **Mercado Pago Link de pago (efectivo OXXO/bancos):** La tabla resumen en [Link de pago MP](https://www.mercadopago.com.mx/herramientas-para-vender/link-de-pago) muestra **3.49%**, mientras la sección de preguntas frecuentes de la misma página detalla **3.79% + $4 + IVA** (acreditación a 3 días). Se recomienda validar en cuenta autenticada antes de usar esa cifra en comparativos comerciales.
* **Pey ambiente de pruebas vs. producción:** La cláusula 3.5 de [Términos y condiciones del API – Pey](https://pey.mx/legal/terminos-api) menciona un ambiente de pruebas, pero [Documentación oficial – Pey](https://docs.pey.mx/) lista el sandbox como *«Próximamente»* y guía a probar en producción (`api.pey.mx`) con la cuenta bancaria de pruebas inmediata y montos de `$0.01 MXN`.

### Asuntos marcados como `[NO VERIFICADO]` (pendientes de comprobar con acceso autenticado o contacto directo)
* **Pey:** payload completo de respuesta de `POST /codi/qr` (si entrega cadena cruda o imagen lista) y umbrales exactos de rate-limiting (`429 CALL_LIMIT_REACHED`).
* **Clip:** tarifa diferenciada de Tap to Pay, precio de Wansoft by Clip, corte de caja por turno en app gratuita, lector de códigos de barras nativo en app base y límites exactos del modo TPV offline.
* **Mercado Pago México:** porcentajes exactos vigentes de QR y Point Tap (no renderizados en centro de ayuda público) y alcance técnico CFDI 4.0 del facturador incluido en el Sistema de Punto de Venta ($99/mes).
* **Shopify POS:** precio mensual exacto en MXN del plan **Grow**.
* **Odoo POS:** equivalencia oficial en MXN de los planes Estándar y Personalizado (el portal en español los publica en USD).
* **Loyverse / Pulpos / Abona / Cuenti:** soporte nativo de CoDi verificado y operación por voz (no documentados en fuentes consultadas).

### Notas para fusión con archivos `.md` de otras IAs
* Todos los competidores conservan los IDs exactos del brief (`C1`–`C8`) y los 9 módulos estándar para facilitar cruces tabla contra tabla.
* Al fusionar con informes de otras IAs, priorizar cualquier dato marcado aquí como `[DOCUMENTADO]` con URL oficial directa frente a afirmaciones sin enlace; si otra IA reporta un dato distinto para un campo `[NO VERIFICADO]`, exigir la URL oficial vigente a 2026 antes de actualizar el documento maestro.
