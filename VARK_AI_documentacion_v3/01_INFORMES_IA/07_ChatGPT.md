# Ficha de autoría y procedencia

- **Autoría atribuida:** ChatGPT (OpenAI)
- **Base de atribución:** Informe independiente creado por ChatGPT en esta conversación.
- **Archivo original:** `chatgpt_investigacion_competidores_vark.md`
- **Nota:** No es uno de los archivos de investigación originales subidos por el usuario; se generó como informe independiente.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---
# Investigación independiente de ChatGPT --- VARK AI

**Proyecto:** VARK AI · Mexvark · Hackatón México 2026\
**Fecha de investigación:** 27 de noviembre de 2026\
**Mercado principal:** México\
**Alcance:** competencia, cobros, adeudos, CoDi/Pey, UX/UI y
oportunidades de producto.\
**Naturaleza:** informe independiente de ChatGPT, elaborado con los
documentos de contexto aportados y contraste puntual de fuentes públicas
oficiales.\
**Nota:** no se realizaron entrevistas a comerciantes ni pruebas con
cuentas privadas de competidores. Las páginas públicas no permiten
afirmar cómo se comportan todas las pantallas internas.

## 1. Resumen ejecutivo

La oportunidad de VARK AI no consiste en crear "otro POS con IA" ni en
afirmar que las herramientas actuales no permiten llevar fiado. Esa
afirmación sería incorrecta: Treinta ya publica funciones de registro de
deudas por cliente, abonos parciales, resumen de cuentas por cobrar,
historial y control de deudas con proveedores. Su oferta pública también
menciona inventario, variantes, catálogo, estadísticas, gestión de
empleados y comprobantes digitales.

La oportunidad más defendible es un flujo de cobranza digital con
trazabilidad:

**adeudo → selección inequívoca del cliente → solicitud CoDi → evento de
pago autenticado → aplicación del pago al saldo → historial claro.**

La voz puede acelerar la captura y la consulta, pero no debe convertirse
en una autoridad financiera. La IA interpreta instrucciones; el backend
valida clientes, importes, permisos, estados y pagos.

Un hallazgo técnico importante de la documentación pública de Pey cambia
el diseño de datos: un QR CoDi puede pagarse más de una vez mientras no
expire, y cada pago genera un `transactionId` diferente. Por eso, VARK
no debe modelar "un QR = un pago". Debe soportar múltiples eventos por
QR, deduplicación y asignación controlada de abonos.

### Recomendación central

**\[PROPUESTO\] Lanzar VARK como asistente conversacional de adeudos y
cobranza verificable para pequeños comercios mexicanos.** Mantener POS,
inventario, caja, CFDI y multi-sucursal fuera del MVP de 16 días.

## 2. Metodología y evidencia

Se revisaron el documento maestro del proyecto y los informes atribuidos
a DeepSeek, Perplexity, Qwen, Gemini, Muse y Grok. Además, se
contrastaron páginas públicas oficiales de Pey, Clip, Mercado Pago,
Treinta, Loyverse, Shopify, Odoo y Stripe.

### Etiquetas

-   **\[OBSERVADO\]** Interacción o pantalla observada directamente con
    fecha y contexto.
-   **\[DOCUMENTADO\]** Función o condición descrita en una fuente
    oficial o atribuible.
-   **\[INFERIDO\]** Interpretación que requiere validación.
-   **\[PROPUESTO\]** Recomendación para VARK.
-   **\[NO VERIFICADO\]** No hay evidencia suficiente.

### Límites

-   No se accedió a cuentas autenticadas de Clip, Mercado Pago, Treinta,
    Loyverse, Shopify, Eleventa, Odoo o Square.
-   No se realizaron pruebas con terminales ni pagos reales.
-   No se entrevistó a comerciantes.
-   Las páginas comerciales describen funciones y beneficios, pero no
    prueban la experiencia completa de uso.
-   Las promociones de comisiones pueden variar por fecha, elegibilidad,
    producto y perfil. No deben presentarse como tarifas permanentes.

## 3. Hallazgos competitivos

### 3.1 Clip --- cobro rápido y herramientas de negocio

**\[DOCUMENTADO\]** Clip comunica cobros con terminal, Tap to Pay y
links de pago; también promociona gestión de catálogo, inventario y
cuenta digital desde su app. La tienda de Clip muestra distintos
dispositivos, como Clip Total 3, Clip Plus 2 y Clip Ultra.

**\[DOCUMENTADO\]** A la fecha de consulta, Clip publicaba una tasa
promocional de 2.59% + \$1 MXN para determinados participantes y durante
un periodo definido. Los términos de la promoción indican elegibilidad
restringida y vigencia hasta el 31 de diciembre de 2026; no debe
confundirse con una tarifa universal permanente.

**Aprendizaje UX \[INFERIDO\]:** la propuesta de valor se organiza
alrededor de acciones concretas: cobrar, gestionar y crecer. VARK debe
evitar esconder la acción principal entre módulos administrativos.

**Oportunidad VARK \[PROPUESTO\]:** tomar la claridad del cobro, pero
añadir una capa de adeudos y confirmación automática de pagos CoDi. No
competir con Clip en hardware ni en aceptación de tarjetas durante el
MVP.

Fuentes: - [Clip --- soluciones para cobrar y
gestionar](https://www.clip.mx/) - [Clip --- términos de promoción
2.59% + \$1](https://www.clip.mx/term/tyc-estrena-clip-tasa-especial) -
[Clip --- terminales](https://shop.clip.mx/)

### 3.2 Mercado Pago --- ecosistema de pagos y cuenta

**\[DOCUMENTADO\]** Mercado Pago publica terminales Point, Point Tap,
Tap to Pay, links de pago, checkout y sistema de punto de venta como
soluciones de negocio. Su página de Point describe una comisión base de
3.5% + IVA para cobros al contado, y comisiones adicionales para meses
sin intereses. La página también promociona terminales con descuentos y
campañas para nuevos usuarios.

**Aprendizaje UX \[INFERIDO\]:** el producto integra cobro y servicios
financieros en un mismo ecosistema. La variedad es una fortaleza para
comercios con necesidades amplias, pero VARK debe mantener una tarea
principal muy visible.

**Oportunidad VARK \[PROPUESTO\]:** no competir como billetera o
adquirente; conectarse al flujo bancario/CoDi disponible mediante Pey y
hacer más fácil el seguimiento de cuentas por cobrar.

Fuente: - [Mercado Pago --- terminales
Point](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point)

### 3.3 Treinta --- competidor directo en deudas y fiados

**\[DOCUMENTADO\]** Treinta presenta explícitamente control de deudas y
fiados. Publica registro de deudas por cliente, abonos parciales,
resumen total de cuentas por cobrar, historial, deuda con proveedores y
funciones de inventario y POS.

Este dato obliga a corregir una hipótesis frecuente de los otros
informes: **la digitalización del fiado ya existe**. VARK no puede
diferenciarse únicamente por sustituir la libreta de papel.

**Oportunidad VARK \[PROPUESTO\]:** especializarse en el ciclo de cobro
y conciliación: convertir una deuda en una solicitud CoDi y reflejar el
pago solo cuando se reciba confirmación autenticada del proveedor. Esa
integración es una hipótesis de diferenciación que aún debe contrastarse
con otras apps y bancos.

**UX que conviene investigar:** cómo Treinta muestra abonos parciales,
saldo pendiente, antigüedad de la deuda y la ficha de cada cliente. Las
imágenes de la página pública no sustituyen una prueba de la aplicación.

Fuente: - [Treinta --- control de deudas y
fiados](https://treinta.co/control-de-deudas/)

### 3.4 Loyverse --- POS modular con complementos

**\[DOCUMENTADO\]** Loyverse publica planes base y complementos para
gestión de personal e inventario avanzado. La página consultada muestra
complementos a 25 USD al mes por tienda y opciones anuales, con 14 días
de prueba; los precios excluyen impuestos.

**\[DOCUMENTADO\]** Su documentación de modo offline describe límites:
no se pueden procesar reembolsos sin conexión; no se pueden crear nuevos
clientes ni editar los existentes; los terminales integrados no
funcionan; los niveles y alertas de stock no se muestran; los recibos no
sincronizados requieren reconexión.

**Aprendizaje UX \[INFERIDO\]:** "offline" debe describirse por
operación, no como una etiqueta general. Un sistema puede permitir
registrar ventas sin internet y bloquear pagos, clientes o inventario.

**Oportunidad VARK \[PROPUESTO\]:** no prometer offline-first en el MVP.
Si se agrega después, diferenciar claramente borradores locales,
operaciones sincronizadas y pagos confirmados.

Fuentes: - [Loyverse --- precios](https://loyverse.com/es/pricing) -
[Loyverse --- modo
offline](https://help.loyverse.com/es/help/offline-work-of-pos)

### 3.5 Shopify POS --- sincronización omnicanal

**\[DOCUMENTADO\]** Shopify POS se instala en dispositivos iOS y Android
y sincroniza pedidos e inventario con la tienda online y otros canales
activos. Su documentación describe carritos por cliente y aceptación de
distintas formas de pago.

**Aprendizaje UX \[INFERIDO\]:** el valor aparece cuando una misma
información de catálogo, pedido y cliente se mantiene sincronizada en
varios canales.

**Oportunidad VARK \[PROPUESTO\]:** diseñar el registro de adeudo para
que sea una entidad propia, vinculable a cliente y concepto, y no una
nota perdida en una conversación. La sincronización multicanal no es
prioridad para el MVP.

Fuentes: - [Shopify POS ---
documentación](https://help.shopify.com/es/manual/sell-in-person) -
[Shopify POS --- vender en
persona](https://help.shopify.com/es/manual/sell-in-person/shopify-pos)

### 3.6 Odoo POS --- amplitud funcional y localización fiscal

**\[DOCUMENTADO\]** Odoo describe un POS basado en navegador que
mantiene funcionalidad durante interrupciones temporales de red. Incluye
funciones para tiendas y restaurantes, empleados, pedidos, periféricos,
métodos de pago y reportes.

**\[DOCUMENTADO\]** La localización mexicana de Odoo contempla CFDI 4.0
y adaptación de facturas desde POS. Su documentación señala requisitos
como RFC válido, Certificado de Sello Digital (CSD) y elección de un
PAC.

**Aprendizaje UX \[INFERIDO\]:** integrar módulos reduce duplicidad de
datos, pero una plataforma amplia puede imponer configuración y
conceptos que un pequeño comercio no necesita al inicio.

**Oportunidad VARK \[PROPUESTO\]:** posponer fiscalidad y ERP. Cuando
exista demanda, evaluar una integración con PAC en vez de implementar
timbrado propio.

Fuentes: - [Odoo --- Punto de
venta](https://www.odoo.com/documentation/19.0/es/applications/sales/point_of_sale.html) -
[Odoo --- localización
mexicana](https://www.odoo.com/documentation/19.0/es/applications/finance/fiscal_localizations/mexico.html)

### 3.7 Stripe --- infraestructura de pagos

**\[DOCUMENTADO\]** Stripe ofrece Payment Links como una forma de
aceptar pagos sin construir un checkout propio. La página mexicana
consultada publica un precio desde 3.6% + 3 MXN por cargo con tarjeta
para Payment Links.

**Aprendizaje técnico \[INFERIDO\]:** la infraestructura de pagos
necesita separar creación de solicitud, estado del proveedor,
confirmación, conciliación y devolución. No debe confundirse un checkout
o API con un sistema POS completo.

**Oportunidad VARK \[PROPUESTO\]:** usar un adaptador de pagos
desacoplado y un modelo interno de transacciones, aunque el primer
proveedor sea Pey.

Fuente: - [Stripe México --- Payment Links y
tarifas](https://stripe.com/mx/payments/payment-links)

## 4. Hallazgo técnico decisivo: CoDi mediante Pey

### 4.1 Qué confirma la documentación pública

**\[DOCUMENTADO\]** La documentación pública de Pey describe una API
para crear QR CoDi, notificaciones push CoDi, links de pago y consultar
detalles de links/transacciones. La URL base de producción publicada es
`https://api.pey.mx`; la autenticación se realiza con Bearer API key.

La documentación recomienda probar en producción con importes pequeños
como \$0.01 MXN y señala que un entorno de pruebas dedicado estará
disponible próximamente. Por tanto, no se debe diseñar el plan técnico
suponiendo que ya existe un sandbox aislado.

Fuentes: - [Pey --- API CoDi](https://docs.pey.mx/docs/api/codi-api/) -
[Pey --- documentación general](https://docs.pey.mx/)

### 4.2 Webhooks y seguridad

**\[DOCUMENTADO\]** Pey indica que firma las solicitudes con Standard
Webhooks y recomienda validar la firma con SDKs oficiales. La guía
identifica `webhook-id` como clave para deduplicar solicitudes y pide
verificar el cuerpo original sin procesar.

Fuente: - [Pey --- introducción a
webhooks](https://docs.pey.mx/docs/webhooks/introduction/)

### 4.3 Un QR puede recibir varios pagos

**\[DOCUMENTADO\]** El webhook `codi.qr.payment_received` incluye el
importe, el ID del QR, la referencia, fecha de pago y `transactionId`.
La documentación indica que cualquier QR puede pagarse más de una vez
mientras no expire; cada pago genera un `transactionId` diferente.

Fuente: - [Pey --- webhook de pago QR
recibido](https://docs.pey.mx/docs/webhooks/codi/qr/)

**Consecuencia \[INFERIDO\]:** VARK debe soportar múltiples pagos
asociados a un QR, sin duplicar transacciones y sin aplicar
automáticamente más dinero del que corresponde al adeudo.

### 4.4 Reglas de implementación propuestas

1.  Guardar el QR/solicitud como entidad distinta del pago recibido.
2.  Guardar cada pago del proveedor como evento/transacción
    independiente.
3.  Crear restricción única para `transactionId` y deduplicar entregas
    con `webhook-id`.
4.  Validar firma antes de confiar en el payload.
5.  Validar importe, moneda, referencia, cuenta receptora y relación con
    el negocio.
6.  Aplicar el pago y actualizar el saldo dentro de una transacción de
    base de datos.
7.  Si el pago supera el saldo, dejarlo en revisión o aplicar una regla
    aprobada; no descartar la diferencia silenciosamente.
8.  Si hay pago parcial, mantener el saldo remanente visible.
9.  Si hay pago duplicado, no volver a aplicar el saldo.
10. Mantener los estados "pendiente", "verificando", "confirmado",
    "expirado" y "fallido".

## 5. Síntesis de posicionamiento

### 5.1 Qué ya existe

-   POS y terminales para cobro con tarjeta.
-   Gestión de inventario, clientes y reportes.
-   Libreta digital de deudas y abonos parciales.
-   Links de pago y checkout.
-   APIs y webhooks para recibir notificaciones de pago.
-   Sistemas POS con módulos fiscales y ERP.

### 5.2 Qué se propone diferenciar

**\[INFERIDO + PROPUESTO\]** La oportunidad no es inventar el fiado,
sino unir en una experiencia guiada:

-   Captura rápida por voz o texto.
-   Desambiguación segura del cliente.
-   Registro de concepto, monto y adeudo.
-   Solicitud CoDi desde el registro.
-   Confirmación autenticada.
-   Aplicación automática e idempotente de pagos parciales.
-   Historial comprensible para el comerciante.

No se afirma que ningún competidor tenga esta combinación. Es un espacio
de diferenciación que debe comprobarse con más productos, demos y
entrevistas.

### 5.3 Posicionamiento recomendado

> VARK AI ayuda a pequeños comercios a registrar adeudos, solicitar
> pagos y mantener saldos actualizados hablando o escribiendo, con
> confirmación del proveedor de pago.

Evitar promesas como "nunca más te deben", "cobra sin comisiones" o "la
primera IA que administra tu negocio" hasta contar con pruebas.

## 6. Ideas originales priorizadas

  -----------------------------------------------------------------------
  ID                Concepto          Descripción       Prioridad
  ----------------- ----------------- ----------------- -----------------
  CG-001            Libreta           "Anota \$180 a    P0
                    conversacional    Laura por el      
                                      pedido de hoy";   
                                      el sistema        
                                      presenta el       
                                      resumen antes de  
                                      guardar.          

  CG-002            Desambiguación    Si hay dos        P0
                    guiada            clientes llamados 
                                      Laura, mostrar    
                                      alias y últimos   
                                      dígitos de        
                                      teléfono, sin     
                                      revelar datos     
                                      innecesarios.     

  CG-003            Cobro verificable Generar QR CoDi y P0
                                      mostrar pendiente 
                                      hasta recibir     
                                      evento firmado.   

  CG-004            Abonos            Cada              P0 si se
                    automáticos       `transactionId`   habilitan pagos
                                      se aplica una     parciales
                                      sola vez al       
                                      saldo, con saldo  
                                      restante          
                                      actualizado.      

  CG-005            Estado explicable Mostrar por qué   P0
                                      un cobro está     
                                      pendiente,        
                                      confirmado,       
                                      expirado o en     
                                      revisión.         

  CG-006            Recordatorio      Crear texto       P1
                    editable          amable, directo o 
                                      propuesta de      
                                      abono; el usuario 
                                      lo revisa y       
                                      comparte          
                                      manualmente.      

  CG-007            Cierre hablado    "¿Cuánto me deben P1
                                      hoy?" con cifras  
                                      calculadas en     
                                      servidor y        
                                      desglose          
                                      consultable.      

  CG-008            Cobro compuesto   Agrupar deuda     P2
                                      anterior y pedido 
                                      nuevo, mostrando  
                                      cada concepto     
                                      antes de          
                                      solicitar el      
                                      pago.             

  CG-009            Modo manos        Micrófono         P1
                    ocupadas          accesible,        
                                      botones grandes y 
                                      fallback de       
                                      texto.            

  CG-010            Resumen de        Mostrar costo     P2
                    comisiones        estimado del      
                                      método de cobro y 
                                      neto recibido     
                                      cuando los datos  
                                      estén             
                                      disponibles.      
  -----------------------------------------------------------------------

## 7. Diseño UX/UI recomendado

### 7.1 Principios

-   Empezar por la tarea cotidiana y no por un dashboard lleno de KPIs.
-   La conversación debe convivir con controles manuales.
-   Mostrar el resumen de cada acción que cambie datos.
-   No usar solo color para indicar estados.
-   Montos, saldos y nombres deben tener jerarquía clara.
-   El usuario debe poder corregir la transcripción antes de guardar.
-   La aplicación debe funcionar con teclado y lector de pantalla.
-   Priorizar una mano, pantallas pequeñas y ambientes de mostrador.
-   Usar lenguaje natural mexicano y mensajes concretos.
-   Evitar estética genérica de IA: gradientes decorativos,
    glassmorphism, neón, tarjetas en exceso, sombras exageradas y
    animaciones gratuitas.

### 7.2 Arquitectura mínima

-   **Inicio:** por cobrar, cobrado hoy, solicitudes pendientes y
    actividad reciente.
-   **VARK:** conversación, micrófono, campo de texto, accesos rápidos y
    tarjetas de confirmación.
-   **Clientes:** búsqueda, ficha, saldo, historial y acción cobrar.
-   **Cobros:** pendientes, confirmados, expirados, fallidos y detalle
    del proveedor.
-   **Negocio:** datos básicos, sesión y conexión con Pey.

### 7.3 Wireframe textual

``` text
┌──────────────────────────────────┐
│ VARK AI                    Inicio│
│                                  │
│ Por cobrar                       │
│ $ 3,450.00                       │
│ 8 clientes                       │
│                                  │
│ Cobrado hoy                      │
│ $ 920.00                         │
│                                  │
│ Cobros pendientes                │
│ 2 solicitudes                    │
│                                  │
│ Actividad reciente               │
│ Laura · $180 · Pendiente         │
│ Pedro · $250 · Confirmado        │
│                                  │
│ [Hablar con VARK]                │
│ [Escribir una instrucción]       │
└──────────────────────────────────┘
```

### 7.4 Tarjeta de confirmación

``` text
Voy a registrar este adeudo:

Cliente: Laura Méndez
Concepto: Pedido de hoy
Monto: $180.00 MXN

[Confirmar]  [Corregir]
```

### 7.5 Tarjeta de estado

``` text
Cobro a Laura Méndez
$180.00 MXN

Estado: Pendiente
Esperando confirmación del banco.

[Mostrar QR] [Consultar estado]

No marques el adeudo como pagado hasta
recibir una confirmación válida.
```

## 8. Roadmap recomendado

### P0 --- ciclo central

-   Autenticación y aislamiento por negocio.
-   Clientes y adeudos.
-   Entrada de texto y voz.
-   Confirmación de acciones.
-   Adaptador Pey.
-   Webhook verificado.
-   Modelo de múltiples pagos por QR.
-   Idempotencia.
-   Historial y saldo.
-   Dashboard mínimo.

### P1 --- mejora de uso

-   Recordatorios editables.
-   Abonos parciales si se confirma el flujo.
-   Resumen hablado.
-   Link de pago como fallback, si la cuenta y API lo permiten.
-   Pruebas de usabilidad y accesibilidad.

### P2 --- expansión

-   POS y catálogo.
-   Inventario.
-   Caja y turnos.
-   CFDI 4.0.
-   Multi-sucursal.
-   Operación offline con sincronización.
-   Reportes avanzados.

## 9. Riesgos y preguntas abiertas

  -----------------------------------------------------------------------
  Riesgo                              Tratamiento
  ----------------------------------- -----------------------------------
  QR puede recibir más de un pago.    Modelar una solicitud y múltiples
                                      transacciones; validar cada evento.

  Reenvío de webhooks.                Verificar firma y deduplicar con
                                      `webhook-id`/`transactionId`.

  IA reconoce mal nombre o monto.     Mostrar resumen y pedir
                                      confirmación.

  Clientes homónimos.                 Desambiguar antes de registrar.

  CoDi no está disponible para algún  Probar compatibilidad real; no
  cliente/banco.                      prometer cobertura universal.

  Sandbox no disponible según docs    Confirmar el entorno y usar pruebas
  consultadas.                        autorizadas de bajo monto.

  El fiado ya está cubierto por otros Diferenciar por conciliación
  productos.                          verificada y flujo conversacional,
                                      no por libreta digital.

  Falta investigación primaria.       Entrevistar y observar
                                      comerciantes.
  -----------------------------------------------------------------------

Preguntas que requieren respuesta antes de fijar producto:

1.  ¿Qué giro tiene más frecuencia de fiado y cobranza?
2.  ¿Qué bancos utilizan los clientes de los comerciantes?
3.  ¿Los usuarios necesitan pagos parciales o liquidación completa?
4.  ¿Cómo debe tratarse un pago mayor que el saldo?
5.  ¿Qué datos mínimos distinguen a dos clientes con el mismo nombre?
6.  ¿Qué canal de recordatorio aceptan y con qué consentimiento?
7.  ¿Cuánto pagarían por esta función?
8.  ¿Qué tarea de administración quieren resolver después de la
    cobranza?

## 10. Conclusión

La investigación pública confirma que la gestión de adeudos y abonos ya
existe en el mercado; por tanto, VARK debe evitar presentarla como una
innovación aislada. La oportunidad está en conectar la conversación con
un flujo de pago verificable y con un saldo que se actualiza
correctamente.

La documentación de Pey permite diseñar un backend más preciso: webhooks
firmados, identificadores de entrega y transacción, y posibilidad de
múltiples pagos por QR. Esto debe reflejarse en el modelo de datos desde
el inicio.

**Recomendación final:** construir primero un asistente de cobranza
verificable, pequeño y confiable. Expandir hacia POS y administración
solo después de comprobar que comerciantes reales usan y valoran el
ciclo completo.

## 11. Fuentes consultadas

  --------------------------------------------------------------------------------------------------------------------------------------------------------------------
  ID                Fuente                                                                                                        Fecha de consulta Uso
  ----------------- ------------------------------------------------------------------------------------------------------------- ----------------- ------------------
  S-001             [Pey --- API CoDi](https://docs.pey.mx/docs/api/codi-api/)                                                    27-nov-2026       Métodos, URL base,
                                                                                                                                                    autenticación,
                                                                                                                                                    entorno.

  S-002             [Pey --- Webhooks](https://docs.pey.mx/docs/webhooks/introduction/)                                           27-nov-2026       Firma Standard
                                                                                                                                                    Webhooks,
                                                                                                                                                    `webhook-id`,
                                                                                                                                                    validación del
                                                                                                                                                    cuerpo original.

  S-003             [Pey --- Pago QR recibido](https://docs.pey.mx/docs/webhooks/codi/qr/)                                        27-nov-2026       Payload,
                                                                                                                                                    `transactionId`,
                                                                                                                                                    múltiples pagos
                                                                                                                                                    por QR.

  S-004             [Clip --- sitio oficial](https://www.clip.mx/)                                                                27-nov-2026       Terminal, Tap to
                                                                                                                                                    Pay, links,
                                                                                                                                                    catálogo e
                                                                                                                                                    inventario.

  S-005             [Clip --- promoción 2.59% + \$1](https://www.clip.mx/term/tyc-estrena-clip-tasa-especial)                     27-nov-2026       Condiciones y
                                                                                                                                                    vigencia de
                                                                                                                                                    promoción.

  S-006             [Mercado Pago --- Point](https://www.mercadopago.com.mx/herramientas-para-vender/lectores-point)              27-nov-2026       Terminales,
                                                                                                                                                    comisión base y
                                                                                                                                                    medios de pago.

  S-007             [Treinta --- control de deudas](https://treinta.co/control-de-deudas/)                                        27-nov-2026       Deudas por
                                                                                                                                                    cliente, abonos
                                                                                                                                                    parciales, cartera
                                                                                                                                                    y proveedores.

  S-008             [Loyverse --- precios](https://loyverse.com/es/pricing)                                                       27-nov-2026       Complementos y
                                                                                                                                                    tarifas públicas.

  S-009             [Loyverse --- modo offline](https://help.loyverse.com/es/help/offline-work-of-pos)                            27-nov-2026       Restricciones del
                                                                                                                                                    modo sin conexión.

  S-010             [Shopify POS --- documentación](https://help.shopify.com/es/manual/sell-in-person)                            27-nov-2026       Sincronización,
                                                                                                                                                    dispositivos y
                                                                                                                                                    ventas
                                                                                                                                                    presenciales.

  S-011             [Odoo --- POS](https://www.odoo.com/documentation/19.0/es/applications/sales/point_of_sale.html)              27-nov-2026       Capacidades POS y
                                                                                                                                                    funcionamiento con
                                                                                                                                                    interrupciones de
                                                                                                                                                    red.

  S-012             [Odoo --- localización                                                                                        27-nov-2026       CFDI 4.0, RFC, CSD
                    mexicana](https://www.odoo.com/documentation/19.0/es/applications/finance/fiscal_localizations/mexico.html)                     y PAC.

  S-013             [Stripe --- Payment Links México](https://stripe.com/mx/payments/payment-links)                               27-nov-2026       Enlaces de pago y
                                                                                                                                                    tarifa publicada.
  --------------------------------------------------------------------------------------------------------------------------------------------------------------------
