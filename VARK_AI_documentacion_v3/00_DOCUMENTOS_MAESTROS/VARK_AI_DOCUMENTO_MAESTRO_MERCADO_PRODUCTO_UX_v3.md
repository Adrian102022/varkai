# VARK AI --- Documento maestro de mercado, producto y UX/UI

**Versión:** 3.0\
**Fecha de consolidación:** 27 de noviembre de 2026 (actualización de
autorías y evidencia técnica)\
**Proyecto:** Mexvark · Hackatón México 2026\
**Eslogan:** *Administra tu negocio hablando.*\
**Estado:** síntesis estratégica actualizada; autorías corregidas y evidencia técnica de Pey ampliada con documentación pública citada. Decisiones sujetas a validación humana y técnica.

------------------------------------------------------------------------

## 0. Propósito y reglas de lectura

Este documento consolida el documento maestro de VARK AI, el brief de
benchmarking y los informes de investigación entregados en Markdown. Su
objetivo es convertir los hallazgos dispersos en una dirección común de
producto, alcance MVP, UX/UI, arquitectura y validación.

No reemplaza el reglamento del hackatón, la documentación oficial de
Pey/CoDi ni una revisión legal, fiscal o de seguridad. Tampoco convierte
una hipótesis de una IA en un hecho.

### 0.1 Jerarquía de fuentes

En caso de contradicción, aplicar este orden:

1.  **Documento maestro original `VARK_AI_PROYECTO.md`:** gobierna la
    visión, el alcance comprometido, las restricciones y el calendario
    del proyecto.
2.  **Evidencia primaria vigente:** documentación oficial, términos,
    páginas de precios, centros de ayuda y capturas identificadas con
    fecha.
3.  **Informes de investigación:** sirven para descubrir patrones,
    preguntas, competidores y posibles explicaciones; no son evidencia
    por sí solos.
4.  **Inferencias y propuestas:** sirven para orientar experimentos, no
    para afirmar demanda ni disponibilidad técnica.

### 0.2 Etiquetas de evidencia

  ---------------------------------------------------------------------
  Etiqueta                           Uso en este documento
  ---------------------------------- ----------------------------------
  **\[OBSERVADO\]**                  Visto directamente en una captura
                                     o interacción identificada, con
                                     fecha y contexto.

  **\[DOCUMENTADO\]**                Descrito por una fuente
                                     atribuible; no necesariamente
                                     probado en una cuenta real.

  **\[INFERIDO\]**                   Interpretación razonada de los
                                     documentos, pendiente de
                                     validación.

  **\[PROPUESTO\]**                  Decisión o concepto recomendado
                                     para VARK AI.

  **\[NO VERIFICADO\]**              Sin evidencia suficiente,
                                     contradictorio o inaccesible.
  ---------------------------------------------------------------------

**Regla de consolidación:** si un informe usa la etiqueta OBSERVADO,
pero reconoce que no abrió la aplicación ni tiene captura identificable,
este documento rebaja la afirmación a INFERIDO o NO VERIFICADO. La
ausencia de información no demuestra que una función no exista.

### 0.3 Estados para matrices funcionales

-   `Confirmada`: respaldada por documentación atribuible.
-   `Parcial`: disponible con límites, integración externa o
    condiciones.
-   `No disponible (documentado)`: la fuente declara que no está
    disponible.
-   `No verificada`: no hay evidencia suficiente.
-   `No aplica`: el producto pertenece a otra categoría.
-   `Propuesta VARK`: capacidad planeada, todavía no implementada ni
    validada.

------------------------------------------------------------------------

## 1. Resumen ejecutivo

### 1.1 Decisión estratégica central

**\[PROPUESTO\] VARK AI debe iniciar como una libreta de adeudos
conversacional con cobranza y confirmación de pagos verificable, no como
un POS completo.**

Su núcleo es conectar cuatro tareas que suelen estar separadas:

1.  Registrar qué debe un cliente, cuánto y por qué.
2.  Consultar el saldo real de ese cliente.
3.  Preparar una solicitud de cobro CoDi mediante Pey.
4.  Confirmar el pago con evidencia del proveedor y actualizar el saldo
    sin duplicarlo.

La voz y el texto son formas de operar esa libreta. No son el producto
por sí solos. La IA interpreta la petición; el servidor valida permisos,
clientes, montos, saldos y pagos.

### 1.2 Hallazgos con mayor coincidencia entre informes

  -----------------------------------------------------------------------
  ID                      Hallazgo consolidado    Evidencia y lectura
  ----------------------- ----------------------- -----------------------
  H-001                   Clip y Mercado Pago son \[DOCUMENTADO\] en
                          referentes fuertes en   varios informes. No son
                          cobro móvil, terminales equivalentes a un POS
                          y enlaces.              integral.

  H-002                   Loyverse, Shopify POS,  \[DOCUMENTADO\], con
                          Eleventa y Odoo cubren  diferencias de país,
                          capas más amplias de    precio, hardware y
                          venta, inventario, caja complejidad.
                          o administración.       

  H-003                   La cobranza informal y  \[INFERIDO\]. Eleventa,
                          el seguimiento de       Pulpos, Treinta, Abona,
                          adeudos son una         Alegra y Square House
                          oportunidad para        Accounts ya cubren
                          investigar.             partes del problema.

  H-004                   No se encontró          \[INFERIDO\] a partir
                          evidencia de un flujo   de los informes; no
                          equivalente que una     equivale a demostrar
                          voz, registro de        que ningún competidor
                          adeudo, solicitud CoDi  lo haga.
                          y conciliación          
                          automática del saldo en 
                          una sola experiencia.   

  H-005                   La confirmación del     \[DOCUMENTADO\] en el
                          pago debe provenir de   documento maestro del
                          Pey/CoDi o una consulta proyecto y reiterado
                          autenticada, nunca de   por los informes.
                          una captura ni de lo    
                          que diga el modelo.     

  H-006                   La voz puede reducir    \[INFERIDO\]. Debe
                          pasos, pero puede       existir texto y
                          fallar o ser más lenta  controles manuales
                          en entornos ruidosos.   equivalentes.

  H-007                   El POS completo, CFDI,  \[INFERIDO\] por
                          inventario, caja,       alcance, dependencias y
                          multi-sucursal y        calendario del
                          offline-first exceden   documento maestro.
                          el alcance razonable    
                          del MVP de 16 días.     
  -----------------------------------------------------------------------

### 1.3 Propuesta de valor consolidada

> **VARK AI ayuda al pequeño comerciante a registrar, consultar y cobrar
> adeudos hablando o escribiendo, y le muestra cuándo un pago quedó
> realmente confirmado.**

No prometer todavía ahorro porcentual, aumento de ventas, demanda
demostrada ni compatibilidad universal con bancos. Esas afirmaciones
requieren medición y validación.

### 1.4 Lo que no debe ser el MVP

-   No construir un ERP ni un POS con todas sus funciones.
-   No incluir inventario completo, compras, proveedores o
    multi-sucursal.
-   No desarrollar CFDI 4.0 sin un PAC y revisión fiscal especializada.
-   No afirmar operación de pagos offline. Un cobro CoDi necesita
    conectividad con el proveedor y el sistema bancario.
-   No enviar recordatorios automáticamente sin canal, consentimiento y
    autorización.
-   No tratar voz, IA o una captura de pantalla como fuente de verdad
    financiera.

------------------------------------------------------------------------

## 2. Documentos recibidos y calidad de la consolidación

### 2.1 Inventario de fuentes

| Archivo de origen | Autoría | Aporte principal | Limitación relevante |
|---|---|---|---|
| `VARK_AI_PROYECTO.md` | Equipo Mexvark; documento de proyecto proporcionado por el usuario | Visión, alcance comprometido, arquitectura, seguridad, calendario y demo | Gobierna el alcance del proyecto; no es un informe de mercado |
| `contexto_benchmark_pos.md` | Brief común del proyecto; autoría individual no declarada en el archivo | Categorías, competidores, preguntas, etiquetas y método de investigación | Sus hipótesis iniciales no son hallazgos |
| `deepseek.md` | DeepSeek Uncensored; atribución indicada por el usuario | Posicionamiento como cobrador inteligente, deuda como objeto central, voz con confirmación y alcance reducido | El encabezado original usa la descripción genérica “Investigación profunda (agente IA)”; declara no haber hecho navegación en vivo ni capturas propias |
| `perplox.md` | Perplexity; identificado explícitamente en el archivo | Monetización, integración, modo hora pico, costo real y cierre guiado | Declara que no abrió apps ni paneles ni vio capturas; sus observaciones UX son inferidas o propuestas |
| `Qwen.md` | Qwen; atribución indicada por el usuario | POS modular offline-first, modos por giro, caja ciega y facturación por QR/WhatsApp | El cuerpo no presenta una ficha de autoría detallada; varias propuestas exceden el MVP |
| `Investigacion Competidores Diseno Vark AI, gemini.md` | Gemini; identificado por el nombre del archivo y por el usuario | Análisis de Pey/CoDi, fiado, cobro compuesto, desambiguación y diseño conversacional | Las afirmaciones técnicas deben contrastarse con documentación vigente; no demuestra uso de paneles privados |
| `Benchmark POS México.md` | Muse; atribución confirmada por el usuario | Benchmark extenso, matriz funcional, precios en conflicto, offline, CFDI, caja y PRD alternativo | El informe reconoce límites de observación: no usó aplicaciones autenticadas; las pantallas internas no quedan verificadas |
| `investigacion_competidores_pos_vark.md` | Grok; atribución confirmada por el usuario | Resumen de competidores, matriz, ideas de VARK y datos reportados sobre Pey | La atribución procede de la aclaración del usuario; las afirmaciones técnicas requieren contraste con documentación primaria |
| `chatgpt_investigacion_competidores_vark.md` | ChatGPT; informe independiente creado en esta conversación | Contraste de fuentes oficiales, análisis de brechas y recomendaciones para VARK | Investigación pública; no incluye pruebas de cuentas privadas ni entrevistas con comerciantes |
| `Investigacion Competidores Diseno Vark Ai.md` | Gemini; copia duplicada exacta | Repite el informe identificado como Gemini | Se conserva en `99_DUPLICADOS`; no se cuenta como un octavo informe independiente |

### 2.2 Cobertura real de las siete IA

Los siete informes independientes quedan identificados como: **DeepSeek Uncensored, Perplexity, Qwen, Gemini, Muse, Grok y ChatGPT**.

La autoría de Muse y Grok se asigna según la aclaración expresa del usuario. La de DeepSeek Uncensored y Qwen también se toma de la identificación del usuario, ya que sus archivos no incluyen una firma completa. Perplexity aparece identificado en su propio documento; Gemini aparece en el nombre del archivo y fue confirmado por el usuario. El informe de ChatGPT fue creado en esta conversación como documento independiente.

El segundo archivo de Gemini (`Investigacion Competidores Diseno Vark Ai.md`) fue comparado con el archivo principal y su contenido fuente tiene el mismo SHA-256; por eso se conserva como duplicado, pero se cuenta una sola vez en la comparación.

Para futuras rondas, cada IA debe incluir nombre, variante/modelo, fecha, fuentes y limitaciones en la primera página del MD.

### 2.3 Calidad de evidencia visual

- **[OBSERVADO, según el informe de Muse]** `Benchmark POS México.md` declara que observó en vivo la portada de Clip el 27 de noviembre de 2026.
- **[DOCUMENTADO, según el informe de ChatGPT]** Se contrastaron páginas y documentación pública oficial de Pey, Clip, Mercado Pago, Treinta, Loyverse, Shopify, Odoo y Stripe.
- **[NO VERIFICADO]** El interior autenticado de las aplicaciones, los flujos completos de onboarding, los estados de error, la accesibilidad medida y el comportamiento real de la mayoría de los productos.
- **[INFERIDO]** Algunas descripciones de UI de DeepSeek, Qwen y otros informes no tienen captura identificada. No se deben tratar como observaciones directas.
- **[PROPUESTO]** Para la siguiente ronda, usar capturas públicas fechadas o cuentas demo autorizadas, con datos ficticios y sin información personal.

## 3. Comparación de los informes de IA

### 3.1 Qué aporta cada enfoque

  --------------------------------------------------------------------------------------------
  Fuente                                     Tesis principal Aporte que se    Qué no se adopta
                                                             conserva         literalmente
  ------------------------------------------ --------------- ---------------- ----------------
  DeepSeek                                   VARK debe ser   Deuda como       La afirmación
                                             un "cobrador    objeto central;  absoluta de que
                                             inteligente",   confirmación en  no existe ningún
                                             no otro POS.    línea; estados   producto
                                                             de pago;         similar;
                                                             desambiguación   requiere
                                                             de clientes;     investigación
                                                             texto como       adicional.
                                                             fallback.        

  Perplexity                                 Integrar cobro  Costo real del   Hacer venta,
                                             y gestión, con  día, modo hora   caja y
                                             transparencia   pico, caja       offline-first
                                             de costos y     guiada, cola de  P0: contradice
                                             operación       pendientes como  el alcance del
                                             sencilla.       conceptos        documento
                                                             futuros.         maestro.

  Qwen                                       Un POS modular  Adaptar densidad Construir
                                             y offline-first y navegación al  inventario,
                                             que se adapte a contexto; caja   caja, CFDI y
                                             rol y giro.     ciega;           sincronización
                                                             facturación por  P2P en el MVP.
                                                             QR como          
                                                             oportunidad      
                                                             futura.          

  Gemini                                     Cerrar el ciclo Cobro compuesto, Dar por
                                             deuda →         recordatorios    verificados
                                             solicitud CoDi  con tonos,       endpoints,
                                             → pago          resolución de    sandbox, límites
                                             verificado →    homónimos,       o condiciones
                                             saldo.          fallback de pago contractuales
                                                             y estados de     sin revisión
                                                             proveedor.       técnica.

  Informe `Benchmark POS México.md`          El hueco podría Matriz funcional Convertir un POS
                                             estar en un POS profunda;        completo en P0.
                                             mexicano móvil, conflictos de    No cabe en el
                                             offline, fiscal precios;         calendario
                                             y auditable.    distinción por   original y
                                                             categoría;       cambia la visión
                                                             oportunidades de del proyecto.
                                                             CFDI y control   
                                                             de caja.         

  Informe                                    El diferencial  Coherencia con   Sus precios y
  `investigacion_competidores_pos_vark.md`   es voz +        el documento     afirmaciones de
                                             adeudos + CoDi  maestro; flujo   competidores sin
                                             verificado.     principal y      fuente directa
                                                             requisitos de    no se consideran
                                                             idempotencia.    definitivos.
  --------------------------------------------------------------------------------------------

### 3.2 Coincidencias que forman la dirección común

1.  La experiencia debe comenzar por una tarea real del comerciante, no
    por un catálogo de módulos.
2.  Los importes, clientes, conceptos y estados deben ser visibles y
    fáciles de corregir.
3.  El comerciante debe poder usar voz o texto.
4.  Las acciones que modifican datos financieros requieren confirmación
    explícita.
5.  El backend debe ser la fuente de verdad.
6.  La interfaz debe funcionar bien en móvil y mantener una alternativa
    manual.
7.  Las funciones complejas deben aplazarse hasta validar necesidad y
    capacidad de implementación.

### 3.3 Desacuerdos que se resuelven

**Desacuerdo A --- ¿VARK es un POS completo o una herramienta de
cobranza?**

Decisión: empezar como herramienta de cobranza conversacional. El POS
completo es una posible expansión, no el MVP. Esta decisión respeta
`VARK_AI_PROYECTO.md` y permite demostrar el ciclo distintivo dentro del
plazo.

**Desacuerdo B --- ¿Offline-first es requisito P0?**

Decisión: no para pagos CoDi. Se puede permitir que el usuario conserve
un borrador local o continúe consultando información previamente
sincronizada, si es seguro; nunca se debe mostrar un pago como creado o
confirmado sin respuesta verificable del proveedor. La cola de acciones
offline queda fuera del MVP.

**Desacuerdo C --- ¿CFDI 4.0 debe entrar desde el inicio?**

Decisión: no. Tiene valor potencial en México, pero exige PAC,
validaciones fiscales, manejo de datos y revisión especializada. Se
registra como oportunidad futura.

**Desacuerdo D --- ¿La voz debe ser la única interfaz?**

Decisión: no. Voz primero como atajo, texto y formularios como
alternativa permanente. Las operaciones sensibles siempre muestran un
resumen antes de ejecutarse.

**Desacuerdo E --- ¿Debe definirse ya el sistema visual?**

Decisión: no fijar identidad gráfica final sin validar con usuarios. Sí
se fijan principios de UX/UI y restricciones contra la estética genérica
de sitios generados por IA.

------------------------------------------------------------------------

## 4. Mercado y mapa competitivo

Los productos se deben comparar por categoría. Una API de pagos no es
equivalente a una app de caja y una terminal no sustituye un sistema de
inventario.

### 4.1 Categorías

  -----------------------------------------------------------------------
  Categoría         Productos         Qué resuelven     Relevancia para
                                                        VARK
  ----------------- ----------------- ----------------- -----------------
  Cobro móvil y     Clip, Mercado     Tarjeta,          Referentes de
  adquirencia       Pago Point        terminal, QR,     cobro rápido,
                                      enlaces, cuenta y claridad de
                                      depósitos.        estado y
                                                        confianza.

  POS cloud /       Loyverse, Shopify Catálogo, venta,  Referentes de
  tablet            POS               clientes,         flujo de venta,
                                      inventario y      roles y
                                      operación de      backoffice.
                                      mostrador.        

  POS mexicano /    Eleventa          Venta de          Referente de las
  escritorio                          mostrador, caja,  necesidades de
                                      inventario,       comercio
                                      crédito y         tradicional y
                                      funciones         operación sin
                                      fiscales.         conexión.

  POS / ERP modular Odoo POS          POS conectado con Referente de
                                      inventario,       integración de
                                      contabilidad y    datos; riesgo de
                                      otras             complejidad.
                                      aplicaciones.     

  Infraestructura   Stripe            API, checkout,    Referente técnico
  de pagos                            enlaces, Terminal para pagos,
                                      y métodos de      webhooks y
                                      pago.             estados; no es un
                                                        POS para
                                                        tenderos.

  Cobranza y        Treinta, Pulpos,  Libreta digital,  Competidores
  gestión de        Abona, Alegra,    fiado, cartera,   adyacentes
  adeudos           Cuenti            facturación y     esenciales para
                                      recordatorios,    validar la
                                      según producto.   diferenciación.

  Infraestructura   Banxico / Pey     Solicitud y       Dependencia
  CoDi                                procesamiento del técnica central
                                      pago mediante     del MVP; no es un
                                      CoDi.             competidor POS.
  -----------------------------------------------------------------------

### 4.2 Fichas resumidas de competidores principales

#### C1 --- Clip

-   **Categoría:** cobro móvil, terminal y herramientas de gestión.
-   **Fortalezas reportadas:** hardware, cobro rápido, Tap to Pay, links
    y QR, presencia en México y mensajes claros de cobro.
-   **Aprendizaje UX:** importe prominente, acción principal clara y
    confirmación visible.
-   **Brecha para VARK:** los informes no encuentran una experiencia
    centralizada de libreta de adeudos conversacional con conciliación
    CoDi.
-   **Pendiente:** alcance real del inventario, caja, clientes,
    devoluciones, roles y precios por perfil.

#### C2 --- Mercado Pago

-   **Categoría:** cuenta digital, terminal y cobro.
-   **Fortalezas reportadas:** ecosistema, Point, links de pago, QR,
    cuenta y opciones para comercios.
-   **Aprendizaje UX:** un flujo de cobro simple y variedad de métodos.
-   **Brecha para VARK:** la gestión de adeudos no parece ser el núcleo
    de la propuesta principal; algunas funciones viven en productos
    distintos.
-   **Pendiente:** tarifas exactas por modalidad, alcance fiscal y
    funcionalidades del sistema POS según plan.

#### C3 --- Loyverse

-   **Categoría:** POS cloud y gestión de inventario.
-   **Fortalezas reportadas:** catálogo, inventario, clientes, reportes,
    operación móvil/tablet y versión base gratuita.
-   **Aprendizaje UX:** separar la operación de caja del backoffice.
-   **Brecha para VARK:** no se documenta un flujo nativo de cobranza
    conversacional y CoDi verificado.
-   **Pendiente:** precios vigentes de complementos y disponibilidad de
    integraciones de pago en México.

#### C4 --- Shopify POS

-   **Categoría:** POS omnicanal vinculado a ecommerce.
-   **Fortalezas reportadas:** catálogo, sincronización de inventario,
    clientes, devoluciones y administración web.
-   **Aprendizaje UX:** jerarquía, navegación consistente y acciones
    configurables.
-   **Brecha para VARK:** coste y complejidad potenciales para un
    microcomercio físico; los informes indican limitaciones de Shopify
    Payments para cobro presencial en México.
-   **Pendiente:** verificar condiciones actuales de hardware, POS Pro y
    pagos presenciales en México.

#### C5 --- Square

-   **Categoría:** POS y cobros internacionales.
-   **Fortalezas reportadas:** House Accounts, caja, modos por
    industria, pagos offline y herramientas para comercios.
-   **Aprendizaje UX:** cuentas de cliente con saldo y límites, control
    de caja y modos por giro.
-   **Disponibilidad:** los informes lo tratan como referente
    internacional y no como procesador operativo en México. Verificar la
    lista oficial de países antes de cualquier decisión.
-   **Uso para VARK:** referencia conceptual, no dependencia de
    integración.

#### C6 --- Eleventa

-   **Categoría:** POS mexicano, escritorio y nueva oferta
    multiplataforma según los informes.
-   **Fortalezas reportadas:** velocidad de mostrador, teclado/escáner,
    inventario, crédito de clientes, caja y funciones fiscales.
-   **Aprendizaje UX:** no sacrificar velocidad operativa por estética;
    el teclado y las acciones directas importan.
-   **Brecha para VARK:** los informes señalan menor centralidad de la
    voz y la conciliación automática CoDi.
-   **Pendiente:** verificar condiciones de Eleventa 6, días de
    operación offline, CFDI, precios y diferencias entre versiones.

#### C7 --- Odoo POS

-   **Categoría:** ERP modular con POS.
-   **Fortalezas reportadas:** datos integrados, inventario, múltiples
    métodos, usuarios, localización fiscal y módulos conectados.
-   **Aprendizaje UX:** una sola fuente de datos para varias áreas.
-   **Riesgo para VARK:** configuración y amplitud funcional superiores
    a lo necesario para el MVP.
-   **Pendiente:** confirmar precios regionales, integración fiscal
    mexicana y límites offline.

#### C8 --- Stripe

-   **Categoría:** infraestructura de pagos y API.
-   **Fortalezas reportadas:** Payment Links, Terminal, SPEI/OXXO,
    documentación, webhooks y herramientas para desarrolladores.
-   **Aprendizaje técnico:** estados explícitos, eventos, idempotencia y
    trazabilidad.
-   **Límite:** no es un POS conversacional ni una libreta de adeudos
    para el comerciante.
-   **Uso para VARK:** referencia técnica, no sustituto de Pey/CoDi.

### 4.3 Competidores adyacentes de cobranza

  -----------------------------------------------------------------------
  Producto                Función o enfoque       Qué debe investigar
                          reportado               VARK
  ----------------------- ----------------------- -----------------------
  Treinta                 Deudas, abonos y        Cómo registra una deuda
                          gestión de pequeños     y qué tan fácil es
                          negocios.               cobrar después.

  Pulpos                  POS de abarrotes y      Fiado, abonos, portal
                          portal de               de pago y relación con
                          clientes/adeudos.       Clip.

  Abona                   Gestión de fiados y     Automatización de
                          recordatorios.          mensajes, precio y
                                                  aceptación del
                                                  comerciante.

  Alegra                  Facturación, cartera y  Diferenciar dictado o
                          funciones               chatbot de una
                          conversacionales/IA por conciliación CoDi real.
                          WhatsApp según el       
                          informe Gemini.         

  Cuenti                  Cuentas por cobrar      Alcance de mercado
                          ligadas a facturación,  mexicano y pagos
                          con enfoque regional.   disponibles.

  Square House Accounts   Crédito/cuenta de       Modelo de saldo,
                          cliente en mercados     límite, historial y
                          donde opera.            autorización; no asumir
                                                  disponibilidad
                                                  mexicana.
  -----------------------------------------------------------------------

**Conclusión competitiva:** la diferenciación no puede basarse en "nadie
tiene fiado" ni en "nadie usa IA". Los documentos muestran productos con
cuentas por cobrar, recordatorios y funciones de IA. La oportunidad más
específica es unir **registro conversacional + solicitud CoDi +
verificación de proveedor + aplicación del pago al adeudo** en una
experiencia simple para pequeños negocios mexicanos.

------------------------------------------------------------------------

## 5. Matriz funcional consolidada

La siguiente matriz es orientativa. Resume lo que los informes
documentan; `No verificada` no significa que el producto carezca de la
función.

  -------------------------------------------------------------------------------------------------------------------------------------------------------
  Producto   Venta / POS    Cobro con tarjeta  Adeudos / fiado Inventario   Offline         CFDI 4.0               Voz / IA         CoDi conciliado con
                            en México                                                                              conversacional   adeudo
  ---------- -------------- ------------------ --------------- ------------ --------------- ---------------------- ---------------- ---------------------
  Clip       Parcial /      Confirmado         No verificado   Parcial /    Parcial         Parcial o vinculado;   No verificado    No documentado en los
             herramientas                      en el alcance   alcance                      alcance pendiente                       informes
             POS                               descrito        pendiente                                                            

  Mercado    POS y          Confirmado         Parcial, con    Parcial /    Parcial         Parcial; alcance       No verificado    No documentado en los
  Pago       herramientas                      funciones en    confirmado                   pendiente                               informes
             de gestión                        sistema de      según                                                                
                                               gestión         producto                                                             

  Loyverse   Confirmado     Parcial, con       No verificado / Confirmado   Confirmado con  No publicado como      No documentado   No documentado
                            proveedor externo  limitado                     límites         nativo en México                        

  Shopify    Confirmado     Parcial en México; Parcial según   Confirmado   Parcial         No confirmado como     Sidekick/IA en   No documentado
  POS                       revisar terminal   plan/caso                                    nativo                 ecosistema, no   
                            externa                                                                                equivale a       
                                                                                                                   cobranza por voz 

  Square     Confirmado en  No disponible en   Confirmado en   Confirmado   Confirmado en   No aplica para CFDI MX No documentado   No documentado
             sus mercados   México según       House Accounts               mercados                               como flujo       
                            informes           en mercados                  admitidos                              central          
                                               admitidos                                                                            

  Eleventa   Confirmado     Parcial,           Confirmado      Confirmado   Fuerte según    Confirmado según       No documentado   No;
                            integraciones                                   informes;       informes; validar                       transferencias/CoDi
                                                                            validar versión condiciones                             se reportan como
                                                                                                                                    registro manual

  Odoo POS   Confirmado     Parcial por        Parcial /       Confirmado   Parcial, sujeto Requiere confirmar     No documentado   No documentado
                            integraciones      configuración                a caché y       localización/partner   como flujo       
                                               ERP                          configuración                          principal        

  Stripe     No aplica como Confirmado como    No aplica como  No aplica    Depende del     No es facturador CFDI  No es agente     No nativo documentado
             POS            infraestructura,   libreta de                   producto        propio                 para el          
                            según producto     fiado                                                               comerciante      

  Treinta /  Variable       Variable           Confirmado en   Variable     No comparable   Alegra y otros según   Alegra reporta   No verificado
  Pulpos /                                     distintos                    con la          plan/país              funciones de     
  Abona /                                      grados                       evidencia                              IA/voz por       
  Alegra                                                                    disponible                             WhatsApp         

  VARK AI    No es POS      No prioritario en  **Propuesta     Fuera del    Fuera del MVP   Fuera del MVP          **Propuesta      **Propuesta P0**,
             completo en    MVP                P0**            MVP                                                 P0**, texto y    pendiente de
             MVP                                                                                                   voz con fallback integración y prueba
  -------------------------------------------------------------------------------------------------------------------------------------------------------

------------------------------------------------------------------------

## 6. Conflictos y datos que no deben usarse como cifras definitivas

Los informes contienen precios y condiciones que cambian por promoción,
perfil, país, fecha y método de pago. No se consolidan como precios
oficiales únicos.

  ------------------------------------------------------------------------
  Producto               Conflicto reportado    Decisión
  ---------------------- ---------------------- --------------------------
  Clip                   Se reportan            No publicar una sola tasa
                         promociones de 2.59% + sin perfil, fecha, monto y
                         \$1, tasas de 2.99% +  modalidad.
                         \$1 + IVA, 3.5% + IVA  
                         en ciertos montos y    
                         3.6% en algunas        
                         páginas/verticales.    

  Mercado Pago           Tarjeta Point se       Consultar la página
                         reporta en 3.5% + IVA; vigente y la cuenta real
                         Link de Pago varía por antes de comparar.
                         plazo. Para OXXO       
                         aparece 3.49% en tabla 
                         y 3.79% + \$4 + IVA en 
                         FAQ.                   

  Loyverse               Los informes citan     No presupuestar add-ons
                         distintos importes y   con cifras secundarias sin
                         unidades de cobro para confirmar.
                         complementos (por      
                         empleado o por         
                         tienda); la lectura    
                         oficial no expuso      
                         todas las tarifas.     

  Shopify                Planes y POS Pro       Verificar plan mexicano,
                         aparecen con precios   facturación mensual/anual
                         mensuales/anuales y    y coste por sucursal.
                         monedas distintas      
                         según fuente.          

  Eleventa               Se citan MonoCaja a    Confirmar la versión, el
                         \$1,499 o \$1,699 MXN, precio oficial y qué
                         MultiCaja alrededor de incluye
                         \$3,499 MXN y Eleventa soporte/actualizaciones.
                         6 por suscripción.     

  Odoo                   Se reportan importes   No convertir a MXN ni
                         oficiales y            presupuestar hasta
                         secundarios            consultar la página
                         diferentes, con USD y  regional y el plan
                         condiciones de primer  concreto.
                         año.                   

  Stripe                 Los informes reportan  Usar la tabla oficial
                         tarifas de tarjeta,    vigente por método, canal
                         SPEI, OXXO y Terminal  e impuestos; no mezclar
                         con condiciones e IVA. online y presencial.

  Pey                    Los informes señalan   Confirmar por escrito el
                         API básica sin coste   entorno, coste, cuenta de
                         porcentual, sandbox    prueba, límites y contrato
                         "próximamente" y       antes de integrar.
                         cuenta de pruebas en   
                         producción por \$0.01; 
                         hay diferencias entre  
                         documentación y        
                         términos.              
  ------------------------------------------------------------------------

**Regla comercial:** no mostrar precios de competidores ni prometer
"cobro gratis" en la web de VARK hasta verificar tarifas, impuestos,
condiciones y costes propios.

------------------------------------------------------------------------

## 7. Oportunidades de producto y posicionamiento

### 7.1 Segmentos a investigar primero

No se ha confirmado un único vertical. Los documentos proponen:

1.  **Abarrotes y misceláneas:** recurrencia de clientes, fiado, abonos
    y operaciones rápidas.
2.  **Servicios locales:** talleres, estéticas, barberías, lavanderías,
    tutores y profesionales que reciben anticipos y saldos.
3.  **Comida y fondas:** cuentas abiertas, pagos al final y manos
    ocupadas.
4.  **Venta por catálogo y reparto:** cobros a distancia, pagos por
    pedido y seguimiento de entregas.

**\[PROPUESTO\] Orden de validación:** comenzar con
abarrotes/misceláneas y servicios locales, porque permiten comprobar dos
variantes del mismo problema: fiado recurrente y saldo/anticipo por
servicio. No asumir que uno será el mercado definitivo hasta entrevistar
usuarios.

### 7.2 Usuario principal --- hipótesis

**Dueño o encargado que realiza ventas y administración en el mismo
día**, utiliza un teléfono, conoce a sus clientes y necesita recordar
quién debe, cuánto debe y cuándo se pagó.

Necesidades que se deben validar:

-   Registrar un adeudo sin detener la operación.
-   Evitar confundir clientes con nombres similares.
-   Saber si un pago entró realmente.
-   Consultar cuánto falta por cobrar.
-   Cobrar con tacto a clientes conocidos.
-   No aprender un sistema administrativo complejo.

### 7.3 Jobs to Be Done

-   "Cuando vendo a crédito, quiero registrar la deuda en segundos para
    no depender de la libreta o la memoria."
-   "Cuando un cliente quiere pagar, quiero generar una solicitud clara
    y saber si el pago se confirmó."
-   "Cuando tengo varios clientes con adeudos, quiero saber a quién
    cobrar y cuánto."
-   "Cuando necesito recordar un pago, quiero preparar un mensaje
    respetuoso sin escribirlo desde cero."
-   "Cuando la voz no funciona, quiero completar la misma tarea
    escribiendo o tocando la pantalla."

### 7.4 Posicionamiento recomendado

**Categoría inicial:** asistente conversacional de cobranza y control de
adeudos para pequeños negocios.

**Promesa:** "Registra adeudos, genera cobros y consulta pagos hablando
o escribiendo."

**No prometer:** sustituir toda la caja, contabilidad, facturación,
inventario, banca o terminal física.

------------------------------------------------------------------------

## 8. Ideas originales de producto priorizadas

Todas las ideas de esta sección son **\[PROPUESTO\]**. Deben probarse
antes de convertirse en requisitos.

  -----------------------------------------------------------------------------------------
  ID          Idea                      Valor             Prioridad     Dependencias /
                                                          sugerida      riesgo
  ----------- ------------------------- ----------------- ------------- -------------------
  P-001       **Libreta parlante con    Une la tarea      P0            Pey, base de datos,
              cierre verificado:**      cotidiana y el                  webhook/consulta,
              registrar adeudo por      pago real.                      RLS e idempotencia.
              voz/texto, generar CoDi y                                 
              actualizar saldo solo al                                  
              confirmar el proveedor.                                   

  P-002       **Tarjeta de confirmación Evita errores de  P0            Confirmación
              de operación:** muestra   voz y montos.                   firmada/expirable
              cliente, concepto, monto                                  en servidor.
              y acción exacta antes de                                  
              guardar o cobrar.                                         

  P-003       **Resolución de           Evita asignar     P0            Búsqueda y UI de
              homónimos:** si existen   deuda al cliente                desambiguación.
              varios "Carlos", muestra  equivocado.                     
              apellido, alias y saldo                                   
              para que el comerciante                                   
              elija.                                                    

  P-004       **Estado financiero       Distingue "el     P0            Estados del
              verificable:** pendiente, cliente dice que                proveedor, eventos
              procesando/verificando,   pagó" de "el                    únicos y consulta
              confirmado, expirado o    proveedor                       autenticada.
              fallido, con origen de    confirmó".                      
              confirmación.                                             

  P-005       **Recordatorio empático   Reduce fricción   P1            Texto generado
              en tres tonos:** amable,  social al cobrar.               desde saldo real;
              directo y propuesta de                                    envío manual.
              abono; editar y                                           
              copiar/abrir WhatsApp.                                    

  P-006       **Cobro compuesto:**      Resuelve cobros   P1            Modelo de
              pedido nuevo + adeudo     acumulados.                     asignaciones,
              anterior, con desglose y                                  reglas de prioridad
              asignación del pago.                                      y transacción SQL.

  P-007       **Fallback de pago:** si  Reduce bloqueos   P2            Verificar métodos
              CoDi no está disponible   en el cobro.                    habilitados y sus
              para el cliente, mostrar                                  costes.
              alternativas permitidas                                   
              por la cuenta y                                           
              proveedor.                                                

  P-008       **Corte hablado del       Facilita          P2            Consultas
              día:** resumen de cobros  consultas sin                   confiables y
              confirmados, pagos        navegar reportes.               lenguaje
              pendientes y cartera por                                  explicable.
              cobrar.                                                   

  P-009       **Modo manos ocupadas:**  Ayuda en          P1 como       Pruebas de ruido,
              controles grandes,        mostradores y     mejora UX; no permisos y
              dictado, confirmación     servicios.        como sistema  compatibilidad.
              táctil y alternativa de                     separado      
              teclado.                                                  

  P-010       **Costo real del cobro:** Ayuda al dueño a  P2            Datos reales de
              mostrar comisiones y neto entender el                     cada proveedor y
              por método/proveedor.     margen.                         tarifas vigentes.

  P-011       **Cola offline de         Evita perder una  P2            Sincronización
              borradores:** conservar   captura manual de               segura y resolución
              una nota local si se      datos.                          de conflictos.
              pierde internet, sin                                      
              generar ni confirmar                                      
              cobros.                                                   

  P-012       **Modo hora pico /        Reduce navegación P2            Validar giro y
              plantillas por giro:**    en negocios de                  frecuencia de
              atajos para tareas        alto flujo.                     acciones.
              frecuentes.                                               

  P-013       **Caja ciega con          Control           Fuera del     Permisos,
              evidencia:** el cajero    administrativo.   MVP; posible  privacidad,
              cuenta efectivo sin ver                     módulo POS    hardware y
              el esperado; el dueño                       futuro        aceptación del
              recibe la diferencia.                                     equipo.

  P-014       **Facturación por QR      Reduce el tiempo  Fuera del MVP PAC, CFDI, datos
              desde ticket:** el        en caja.                        personales y
              cliente captura datos                                     revisión fiscal.
              fiscales en su propio                                     
              teléfono.                                                 

  P-015       **Inventario y reabasto   Expansión a       Fuera del MVP Catálogo,
              conversacional:**         administración                  movimientos,
              consultar existencias y   operativa.                      proveedores y
              preparar pedidos al                                       validación de
              proveedor.                                                demanda.

  P-016       **Venta en ruta /         Abre un caso de   Exploración   Pruebas con
              reparto:** registrar      uso sin           futura        repartidores y
              entrega, anticipo y saldo mostrador.                      conectividad.
              desde móvil.                                              
  -----------------------------------------------------------------------------------------

### 8.1 Experimentos recomendados

-   P-001: comparar el registro de un adeudo con el método actual frente
    al flujo de VARK.
-   P-002: pedir al comerciante que revise tres tarjetas con montos y
    nombres; observar si detecta errores.
-   P-003: simular dos clientes homónimos y comprobar si la información
    disponible permite elegir sin confusión.
-   P-005: preguntar cuál de tres mensajes enviaría realmente; no medir
    solo cuál "suena mejor".
-   P-009: probar dictado en ambiente silencioso y con ruido de
    mostrador; registrar fallos y correcciones.

------------------------------------------------------------------------

## 9. UX/UI: dirección de diseño consolidada

### 9.1 Principios no negociables

1.  **La tarea primero:** cada pantalla debe ayudar a registrar,
    consultar, cobrar o revisar.
2.  **Conversacional, no chatbot obligatorio:** el usuario puede hablar,
    escribir o usar controles directos.
3.  **Confirmar antes de mutar:** toda acción financiera muestra un
    resumen exacto.
4.  **La base de datos manda:** la IA no calcula ni inventa saldos.
5.  **Estado explícito:** icono, etiqueta y texto; nunca solo color.
6.  **Una mano y móvil primero:** acciones frecuentes en zonas
    alcanzables y áreas táctiles amplias.
7.  **Lenguaje cotidiano mexicano:** "Te deben", "Por cobrar", "Cobro
    pendiente", no jerga de APIs.
8.  **Errores recuperables:** ofrecer editar, reintentar o continuar por
    texto.
9.  **Accesibilidad desde el inicio:** contraste, foco, teclado, lector
    de pantalla y mensajes claros.
10. **Diseño sobrio y propio:** identidad reconocible sin recursos
    decorativos gratuitos.

### 9.2 Evitar la estética genérica de webs generadas por IA

-   Gradientes decorativos morado/azul sin función.
-   Glassmorphism, neón o brillos excesivos.
-   Exceso de tarjetas, badges y contenedores redondeados.
-   Sombras grandes, blur y fondos con formas decorativas.
-   Emojis como sustitutos de iconos de interfaz.
-   Animaciones de entrada o movimiento que no expliquen una acción.
-   Secciones promocionales con frases vacías o textos artificiales.
-   Dashboards saturados de KPIs que el usuario no necesita.
-   Componentes que parezcan botones pero no tengan una acción.
-   Patrones de landing page SaaS copiados sin relación con el trabajo
    del comerciante.

### 9.3 Arquitectura de información propuesta para el MVP

  -----------------------------------------------------------------------
  Sección                 Objetivo                Elementos
  ----------------------- ----------------------- -----------------------
  **Inicio**              Entender la situación   Cobrado hoy, por
                          del negocio             cobrar, cobros en
                          rápidamente.            espera, actividad
                                                  reciente y acceso a
                                                  VARK.

  **Hablar / VARK**       Ejecutar consultas y    Hilo, micrófono, campo
                          preparar operaciones.   de texto, accesos
                                                  rápidos y tarjetas de
                                                  confirmación.

  **Clientes**            Consultar personas y    Búsqueda, alta rápida,
                          sus adeudos.            saldo, historial y
                                                  botón cobrar.

  **Cobros**              Revisar solicitudes y   Pendientes,
                          estados.                confirmados, expirados
                                                  y fallidos; detalle y
                                                  folio del proveedor.

  **Cuenta / Negocio**    Configurar el espacio y Datos del negocio,
                          la conexión.            estado del entorno Pey,
                                                  permisos de micrófono y
                                                  sesión.
  -----------------------------------------------------------------------

Para móvil se puede probar navegación inferior con un máximo de cinco
destinos. En escritorio, navegación lateral compacta. No es necesario
diseñar una aplicación separada para cajero y dueño hasta validar roles
reales; el MVP parte de un usuario dueño/encargado.

### 9.4 Wireframes textuales de baja fidelidad

#### Inicio

``` text
┌────────────────────────────────┐
│ VARK AI             Mi negocio │
│                                │
│ Cobrado hoy                    │
│ $ 0.00                         │
│                                │
│ Por cobrar                     │
│ $ 0.00       0 clientes        │
│                                │
│ Cobros en espera               │
│ 0                              │
│                                │
│ Actividad reciente             │
│ Aún no hay movimientos         │
│                                │
│ [ Hablar con VARK ]            │
│ [ Escribir una instrucción ]   │
└────────────────────────────────┘
```

#### Agente conversacional

``` text
┌────────────────────────────────┐
│ VARK                         ⋯ │
│                                │
│ Tú: Registra $200 a Carlos     │
│ por el pedido de ayer.         │
│                                │
│ VARK: Revisa antes de guardar: │
│ Cliente: Carlos Ruiz           │
│ Concepto: Pedido de ayer       │
│ Monto: $200.00 MXN             │
│                                │
│ [ Confirmar ]   [ Corregir ]   │
│                                │
│ ¿Qué hacemos ahora?            │
│                                │
│ [🎙]  Escribe aquí...   [Enviar]│
└────────────────────────────────┘
```

#### Cliente y adeudos

``` text
┌────────────────────────────────┐
│ Clientes                       │
│ [ Buscar cliente...          ] │
│                                │
│ Carlos Ruiz                    │
│ Debe $200.00 · 1 adeudo        │
│ [ Ver detalle ] [ Cobrar ]     │
│                                │
│ Ana López                      │
│ Al corriente                   │
│ [ Ver historial ]              │
│                                │
│ [+ Agregar cliente]            │
└────────────────────────────────┘
```

#### Detalle de cobro

``` text
┌────────────────────────────────┐
│ Cobro a Carlos Ruiz            │
│                                │
│ $200.00 MXN                    │
│ Pedido de ayer                 │
│                                │
│ Estado: Pendiente              │
│ Esperando confirmación bancaria│
│                                │
│ [ Mostrar QR ]                 │
│ [ Copiar enlace ]              │
│ [ Verificar estado ]           │
│                                │
│ No marques como pagado hasta   │
│ recibir confirmación válida.   │
└────────────────────────────────┘
```

#### Borrador de recordatorio

``` text
┌────────────────────────────────┐
│ Recordatorio para Ana          │
│ Saldo consultado: $150.00      │
│                                │
│ Tono: [Amable] [Claro] [Abono] │
│                                │
│ Hola, Ana. Te recuerdo que     │
│ tienes pendiente un saldo de   │
│ $150.00. Cuando puedas,        │
│ podemos revisarlo.             │
│                                │
│ [ Editar ] [ Copiar ]          │
│ [ Abrir WhatsApp ]             │
└────────────────────────────────┘
```

### 9.5 Design System: decisiones preliminares

  ---------------------------------------------------------------------
  Área                               Regla
  ---------------------------------- ----------------------------------
  Color                              Paleta semántica de fondo, texto,
                                     acción, éxito, pendiente y error.
                                     Azul oscuro y verde menta son
                                     candidatos heredados del brief, no
                                     identidad aprobada.

  Tipografía                         Sans-serif legible; probar Inter o
                                     Plus Jakarta Sans. Montos con
                                     números tabulares.

  Tamaños táctiles                   Mínimo recomendado 48 × 48 px;
                                     acciones primarias pueden ser
                                     mayores.

  Estados                            Texto + icono + color para pagado,
                                     pendiente, expirado y fallido.

  QR                                 Fondo blanco, alto contraste y
                                     zona tranquila suficiente; no
                                     colocar textura ni decoración
                                     detrás.

  Animación                          Solo para indicar escucha, carga,
                                     cambio de estado o confirmación.
                                     Respetar reducción de movimiento.

  Bordes y sombras                   Discretos; separar contenido
                                     mediante jerarquía, espaciado y
                                     líneas antes que tarjetas
                                     repetidas.

  Responsive                         Priorizar móvil; probar tablet y
                                     escritorio para administración.

  Accesibilidad                      Contraste WCAG 2.2 AA como
                                     objetivo, foco visible, navegación
                                     por teclado y etiquetas
                                     accesibles.
  ---------------------------------------------------------------------

**No se fija todavía:** logotipo, paleta final, tipografía definitiva,
modo oscuro como predeterminado ni estilo ilustrativo. Deben validarse
con usuarios y pruebas en exteriores/interiores.

### 9.6 Reglas para Codex y skills de diseño

-   Antes de modificar una interfaz, leer y aplicar las skills
    instaladas de **Humanizer** y **Design UX/UI**.
-   Confirmar sus nombres y rutas reales; no fingir que se ejecutaron si
    no están disponibles.
-   Mantener `AGENTS.md`, `docs/DESIGN_SYSTEM.md` y
    `docs/UX_UI_GUIDELINES.md` como referencia permanente.
-   Aplicar Humanizer a textos visibles y mensajes del agente.
-   No introducir componentes, gradientes, sombras o animaciones solo
    por estética.
-   Justificar cada decisión importante con tarea, evidencia o prueba.
-   No cambiar el alcance funcional del MVP al trabajar el diseño.

------------------------------------------------------------------------

## 10. Flujos críticos y reglas de negocio

### 10.1 Registrar un adeudo

1.  El usuario habla o escribe.
2.  El agente extrae cliente, monto y concepto.
3.  El servidor busca el cliente.
4.  Si hay homónimos, se solicita selección.
5.  La UI presenta resumen y permite corregir.
6.  El usuario confirma.
7.  El servidor valida negocio, permisos, monto y datos.
8.  Se registra el adeudo.

### 10.2 Cobrar un adeudo

1.  El usuario solicita cobrar a un cliente.
2.  El servidor consulta el saldo real.
3.  Se presenta monto, concepto y adeudo(s) incluidos.
4.  El usuario confirma la operación.
5.  El backend crea la solicitud de cobro mediante el adaptador de Pey.
6.  La interfaz muestra el mecanismo devuelto por el proveedor y el
    estado inicial.
7.  El backend recibe y valida la notificación o consulta el estado por
    un canal autenticado.
8.  Se valida referencia, importe, moneda, negocio y unicidad del
    evento.
9.  Se actualiza el pago y se aplica al adeudo dentro de una
    transacción.
10. La UI informa el resultado.

### 10.3 Reglas financieras obligatorias

-   Guardar dinero como enteros en centavos; no usar `float` para
    importes.
-   La IA nunca es la fuente de verdad de saldos ni de estados.
-   No aceptar capturas de pantalla ni mensajes del cliente como prueba
    de pago.
-   No marcar un pago como confirmado antes de validar la evidencia del
    proveedor.
-   Usar identificadores únicos para eventos y solicitudes.
-   Aplicar pagos y actualizar adeudos de forma atómica e idempotente.
-   Impedir sobreasignación y doble aplicación de pagos.
-   Cada acción sensible debe estar ligada a una confirmación exacta y
    expirable.
-   Si se reintenta una solicitud, definir la idempotencia según la
    documentación del proveedor; no reutilizar o cambiar claves a
    ciegas.
-   Registrar la procedencia del estado: proveedor, consulta autenticada
    o registro manual. Un registro manual nunca debe aparecer como
    "verificado por CoDi".

### 10.4 Estados visibles

  ---------------------------------------------------------------------
  Estado                             Significado para el comerciante
  ---------------------------------- ----------------------------------
  Pendiente                          La solicitud existe; todavía no
                                     hay confirmación del pago.

  Verificando                        Se está consultando o procesando
                                     evidencia del proveedor.

  Confirmado                         El proveedor confirmó el pago y el
                                     backend lo aplicó correctamente.

  Expirado                           La solicitud venció sin
                                     confirmación válida.

  Fallido                            El proveedor o el sistema devolvió
                                     un error que requiere revisión o
                                     reintento.

  Registro manual                    El usuario anotó un pago fuera del
                                     flujo verificado; no equivale a
                                     confirmación bancaria.
  ---------------------------------------------------------------------

------------------------------------------------------------------------

## 11. Arquitectura técnica consolidada

La arquitectura base del documento maestro se conserva:

-   **Frontend/backend:** Next.js + TypeScript + App Router.
-   **Estilos:** Tailwind CSS con tokens centralizados.
-   **Datos:** Supabase/PostgreSQL.
-   **Autenticación:** Supabase Auth.
-   **Aislamiento:** políticas RLS por negocio y usuario.
-   **IA:** adaptador desacoplado para poder cambiar de
    proveedor/modelo.
-   **Voz:** Web Speech API como primera prueba, con entrada de texto
    siempre disponible.
-   **Pagos:** adaptador server-side para Pey/CoDi.
-   **Despliegue:** Vercel + Supabase.
-   **Pruebas:** unitarias, integración, autorización, idempotencia y
    flujo completo.

### 11.1 Capas

``` text
Comerciante
  ├─ Voz
  └─ Texto / controles manuales
       ↓
Web Next.js
       ↓
API autenticada
       ↓
Agente IA (interpreta; no decide el saldo)
       ↓
Herramientas de dominio autorizadas
  ├─ Clientes
  ├─ Adeudos
  ├─ Consultas de saldo
  ├─ Confirmaciones
  └─ Solicitudes de cobro
       ↓
PostgreSQL / Supabase (fuente de verdad)
       ↕
Adaptador Pey / CoDi
       ↓
Webhook validado o consulta autenticada
       ↓
Aplicación idempotente del pago
       ↓
UI y conversación actualizadas
```

### 11.2 Modelo de datos mínimo

  Tabla                   Propósito
  ----------------------- ----------------------------------------------
  `businesses`            Espacio aislado de cada negocio.
  `customers`             Clientes y datos mínimos necesarios.
  `receivables`           Adeudos, concepto, importe y estado.
  `payment_requests`      Solicitudes de cobro y estado del proveedor.
  `payment_allocations`   Relación entre pagos confirmados y adeudos.
  `payment_events`        Eventos recibidos y control de duplicados.
  `reminders`             Borradores de recordatorio y estado.

Los campos exactos, restricciones, índices y políticas RLS se definirán
en migraciones. Los secretos de Pey, claves de IA y `service_role` solo
pueden existir en servidor y variables de entorno protegidas.

### 11.3 Pey y CoDi: documentación pública y validaciones pendientes

**[DOCUMENTADO, según la documentación oficial citada en el informe independiente de ChatGPT, consultada el 27 de noviembre de 2026]** Pey publica una API CoDi para crear QR, notificaciones push, links de pago y consultar detalles de links/transacciones. La URL base de producción publicada es `https://api.pey.mx` y la autenticación se realiza con Bearer API key. La documentación recomienda probar en producción con importes pequeños como $0.01 MXN y señala que un entorno de pruebas dedicado estará disponible próximamente.

**[DOCUMENTADO]** Los webhooks de Pey usan Standard Webhooks. La documentación recomienda verificar la firma, usar el cuerpo original sin procesar y utilizar `webhook-id` para deduplicar entregas.

**[DOCUMENTADO]** El evento `codi.qr.payment_received` incluye datos como importe en MXN, `codiQrId`, `numRef`, `transactionId` y `datePaid`. La documentación advierte que un QR puede pagarse más de una vez mientras no haya expirado; cada pago genera su propio `transactionId`.

**Consecuencia de diseño [INFERIDO]:** VARK no debe modelar “un QR = un pago”. Debe permitir múltiples eventos de pago asociados a una solicitud, impedir aplicar dos veces el mismo `transactionId` y definir cómo se distribuyen abonos parciales o pagos superiores al saldo.

Fuentes oficiales citadas:
- [Pey — API CoDi](https://docs.pey.mx/docs/api/codi-api/)
- [Pey — documentación general](https://docs.pey.mx/)
- [Pey — introducción a webhooks](https://docs.pey.mx/docs/webhooks/introduction/)
- [Pey — webhook de pago QR recibido](https://docs.pey.mx/docs/webhooks/codi/qr/)

Antes de integrar:
1. Revisar los términos y permisos de la cuenta concreta.
2. Confirmar acceso al portal, API key, cuenta bancaria vinculada y entorno autorizado.
3. Verificar si la prueba en producción con $0.01 MXN es la vía aprobada para esta cuenta; no asumir que existe sandbox.
4. Confirmar reglas de expiración, QR reutilizable, pagos parciales, referencias y límites.
5. Verificar la firma Standard Webhooks con el cuerpo original y secreto protegido en servidor.
6. Deduplicar entregas con `webhook-id` y pagos con `transactionId`, además de restricciones únicas en la base de datos.
7. Aplicar el pago y actualizar el saldo dentro de una transacción de base de datos.
8. Probar únicamente con credenciales autorizadas y montos aprobados.

La documentación pública reduce la incertidumbre técnica, pero no reemplaza la validación de la cuenta, términos, permisos ni pruebas de extremo a extremo. No implementar endpoints ni formatos a partir de descripciones no verificadas.

## 12. Alcance y roadmap del MVP

### 12.1 P0 --- Imprescindible

1.  Autenticación y negocio aislado.
2.  CRUD de clientes y búsqueda.
3.  Alta de adeudos con concepto e importe.
4.  Agente de texto y voz con fallback manual.
5.  Tarjeta de confirmación para operaciones sensibles.
6.  Solicitud de cobro Pey/CoDi según API real disponible.
7.  Estado pendiente y mecanismo de pago entregado por el proveedor.
8.  Confirmación verificada mediante webhook o consulta autenticada.
9.  Aplicación idempotente del pago al adeudo.
10. Historial básico.
11. Dashboard con cobrado, pendiente y clientes con adeudo, calculado
    desde base de datos.
12. Borrador de recordatorio con revisión y envío manual.
13. Despliegue estable y demo reproducible.

### 12.2 P1 --- Solo después de cerrar el ciclo principal

-   Notificación push CoDi, si está documentada y probada.
-   Link de pago como fallback, si la cuenta lo permite.
-   Abonos parciales, si la API y el modelo de datos los soportan sin
    ambigüedad.
-   Cobro compuesto de venta nueva más adeudo anterior.
-   Respuestas habladas.
-   Exportación CSV.
-   Pruebas con comerciantes y mejoras UX.
-   WhatsApp solo mediante canal real, consentimiento y autorización; de
    lo contrario, abrir/copiar el mensaje manualmente.

### 12.3 P2 --- Fuera del MVP / expansión futura

-   POS completo y catálogo de productos.
-   Inventario, compras y proveedores.
-   Caja, arqueo, corte ciego y control de turnos.
-   CFDI 4.0 y portal de autofacturación.
-   Multi-sucursal y roles avanzados.
-   Offline-first con sincronización de operaciones.
-   Reabasto sugerido, KDS, lealtad y ecommerce.
-   Venta en ruta y aplicaciones para repartidores.

### 12.4 Criterios de aceptación del MVP

El MVP se considera demostrable cuando un evaluador puede:

1.  Iniciar sesión en una cuenta de prueba.
2.  Registrar un cliente y un adeudo.
3.  Corregir o resolver un cliente ambiguo.
4.  Solicitar un cobro por voz o texto.
5.  Ver un QR/enlace si el proveedor lo devuelve.
6.  Observar el estado pendiente.
7.  Recibir o consultar una confirmación auténtica del proveedor.
8.  Ver el saldo actualizado sin duplicados.
9.  Consultar quién debe y cuánto.
10. Preparar un recordatorio sin envío silencioso.

La demo debe distinguir claramente producción, cuenta de pruebas y
simulación. Un mock no sustituye una integración real si el reglamento
exige una.

### 12.5 Calendario base de 16 días

Se conserva el calendario del documento maestro original. La fecha de
entrega objetivo indicada allí es el 11 de diciembre, con el 12 como
margen de contingencia sujeto al horario oficial.

  -----------------------------------------------------------------------
  Día                     Fecha                   Resultado esperado
  ----------------------- ----------------------- -----------------------
  1                       27 nov                  Reglas, documentación
                                                  Pey, acceso, entorno,
                                                  repositorio y prueba
                                                  mínima de voz.

  2                       28 nov                  Next.js, Auth,
                                                  migraciones y RLS.

  3                       29 nov                  CRUD de clientes y
                                                  adeudos.

  4                       30 nov                  Adaptador Pey y primera
                                                  solicitud en entorno
                                                  autorizado.

  5                       1 dic                   UI de cobro y estado
                                                  pendiente.

  6                       2 dic                   Confirmación
                                                  verificada,
                                                  idempotencia y
                                                  aplicación de pagos.

  7                       3 dic                   Agente de texto y
                                                  herramientas de
                                                  consulta.

  8                       4 dic                   Herramientas de
                                                  escritura con
                                                  confirmación.

  9                       5 dic                   Voz, permisos y
                                                  fallback de texto.

  10                      6 dic                   Dashboard e historial.

  11                      7 dic                   Recordatorios y flujo
                                                  de cobranza.

  12                      8 dic                   Pruebas integrales,
                                                  seguridad y
                                                  congelamiento de
                                                  alcance.

  13                      9 dic                   Despliegue, prueba con
                                                  usuarios y
                                                  correcciones.

  14                      10 dic                  Revisar requisitos
                                                  oficiales de entrega y
                                                  preparar demo.

  15                      11 dic                  Grabar video, README,
                                                  enlaces y envío final
                                                  si el portal lo
                                                  permite.

  16                      12 dic                  Contingencia y
                                                  correcciones permitidas
                                                  antes del cierre
                                                  oficial.
  -----------------------------------------------------------------------

Si hay retraso, recortar primero funciones P1/P2. No sacrificar la
verificación de pago, aislamiento de datos, confirmación de operaciones
ni pruebas de seguridad.

------------------------------------------------------------------------

## 13. Investigación primaria y validación con comerciantes

Los informes coinciden en que faltan entrevistas y pruebas reales. No se
ha demostrado demanda, frecuencia ni disposición a pagar.

### 13.1 Muestra inicial viable

**\[PROPUESTO\] 2--3 comerciantes para una primera ronda**, como plantea
el documento maestro. Buscar variedad: una tienda de
abarrotes/miscelánea y uno o dos negocios de servicios o comida. Es una
exploración cualitativa, no una muestra estadística.

### 13.2 Preguntas no sesgadas

1.  ¿Cómo registras hoy las ventas que quedan pendientes de pago?
2.  Cuéntame la última vez que un cliente te pagó una deuda.
3.  ¿Cómo sabes que el dinero ya llegó?
4.  ¿Qué haces cuando dos clientes tienen el mismo nombre?
5.  ¿Qué parte del proceso te quita más tiempo?
6.  ¿Qué haces cuando el cliente no puede pagar con el método que
    propones?
7.  ¿Qué información necesitas ver antes de aceptar que un adeudo quedó
    saldado?
8.  ¿Qué aplicaciones utilizas actualmente para vender, cobrar o llevar
    cuentas?
9.  ¿Qué pasa cuando no tienes internet?
10. ¿Qué no confiarías a un asistente de voz?

Evitar preguntas como "¿te gustaría una IA que cobre por ti?", porque
sugieren la respuesta.

### 13.3 Tareas de usabilidad

-   Registrar un adeudo nuevo con voz.
-   Registrar el mismo adeudo con texto.
-   Corregir un monto mal reconocido.
-   Resolver dos clientes con el mismo nombre.
-   Generar una solicitud de cobro.
-   Explicar qué significa "pendiente" y qué significa "confirmado".
-   Preparar un recordatorio y decidir si lo enviaría.
-   Recuperarse de un error de micrófono o conexión.

### 13.4 Qué medir

-   Tiempo y número de pasos para registrar una deuda.
-   Errores de nombre, concepto e importe.
-   Veces que el usuario corrige el dictado.
-   Comprensión de los estados de pago.
-   Capacidad para identificar un cliente homónimo.
-   Confianza antes de confirmar una operación.
-   Preferencia real entre voz, texto y controles.
-   Comentarios espontáneos y tareas que el usuario intenta hacer sin
    ayuda.

No publicar porcentajes de éxito hasta tener datos observados y tamaño
de muestra declarado.

------------------------------------------------------------------------

## 14. Riesgos y decisiones abiertas

  -------------------------------------------------------------------------
  ID               Riesgo / pregunta Estado           Acción
  ---------------- ----------------- ---------------- ---------------------
  R-001            Cuenta y          Pendiente según  Crear cuenta, revisar
                   credenciales Pey  el estado        requisitos y
                   no disponibles al compartido por   confirmar el entorno.
                   inicio.           el usuario.      

  R-002            Endpoint, payload No verificado.   Validar documentación
                   y respuesta de                     y hacer prueba
                   Pey pueden                         mínima.
                   diferir de lo                      
                   descrito por las                   
                   IA.                                

  R-003            La confirmación   Riesgo crítico.  Firma, validación de
                   de pago podría                     importe/referencia,
                   duplicarse o                       transacción e
                   aplicarse al                       idempotencia.
                   adeudo                             
                   incorrecto.                        

  R-004            La voz puede      No verificado.   Prueba técnica y
                   fallar en                          fallback de texto.
                   navegadores o                      
                   entornos                           
                   ruidosos.                          

  R-005            La IA puede       Riesgo conocido. Confirmación visual y
                   interpretar mal                    validación
                   un nombre o                        server-side.
                   monto.                             

  R-006            CoDi no está      Requiere         Fallback solo si el
                   habilitado en el  verificación por proveedor lo permite;
                   banco del pagador banco/usuario.   no asumir cobertura
                   o hay fricción de                  universal.
                   adopción.                          

  R-007            El uso            No verificado en Revisar términos y
                   multi-comercio de esta             solicitar
                   Pey puede tener   consolidación.   autorización por
                   condiciones                        escrito si aplica.
                   contractuales.                     

  R-008            Datos personales  Requiere         Minimización,
                   y mensajes de     revisión         consentimiento,
                   cobranza implican especializada.   seguridad y asesoría
                   obligaciones de                    legal.
                   privacidad.                        

  R-009            La facturación    Fuera del MVP.   No anunciar hasta
                   CFDI y la                          tener PAC y revisión
                   operación fiscal                   fiscal.
                   pueden ampliar el                  
                   alcance.                           

  R-010            La propuesta de   Riesgo de        Mantener P0 limitado
                   POS completo      alcance.         al flujo de adeudo y
                   puede dispersar                    cobro.
                   el desarrollo.                     

  R-011            La identidad      Abierto.         Probar wireframes y
                   visual aún no                      referencias antes de
                   está validada.                     fijar tokens finales.

  R-012            Falta autoría     Limitación       Pedir que futuras IA
                   clara de algunos  documental.      incluyan modelo,
                   MD y no se                         fecha y nombre de
                   identifican siete                  archivo.
                   informes                           
                   independientes.                    
  -------------------------------------------------------------------------

### 14.1 Preguntas estratégicas sin resolver

-   ¿Qué vertical muestra mayor frecuencia y dolor con adeudos?
-   ¿Los comerciantes registran deudas por cliente, por pedido o por
    fecha?
-   ¿El cliente paga directamente con CoDi o necesita ayuda para abrir
    su app bancaria?
-   ¿Qué bancos utilizan los clientes de los comerciantes entrevistados?
-   ¿El usuario prefiere una conversación continua o comandos cortos con
    botones?
-   ¿Cuánto ruido hay en el contexto de uso?
-   ¿Qué dato mínimo permite distinguir homónimos sin recolectar
    información excesiva?
-   ¿Qué método alternativo puede ofrecer Pey en la cuenta habilitada?
-   ¿Cuál es el modelo de ingresos de VARK? Sigue sin validación.
-   ¿Qué nivel de uso y coste de IA es sostenible? Sigue sin validación.

------------------------------------------------------------------------

## 15. Registro de decisiones

  -----------------------------------------------------------------------
  ID                Decisión          Motivo            Estado
  ----------------- ----------------- ----------------- -----------------
  D-001             VARK empieza como Alineación con    Adoptada para
                    asistente         documento maestro MVP.
                    conversacional de y calendario.     
                    cobranza, no como                   
                    POS completo.                       

  D-002             La voz es un      Riesgo de ruido,  Adoptada.
                    atajo; texto y    compatibilidad y  
                    controles siguen  errores.          
                    disponibles.                        

  D-003             El backend y la   Evitar saldos o   Obligatoria.
                    base de datos son pagos inventados  
                    la fuente de      por IA.           
                    verdad                              
                    financiera.                         

  D-004             Ningún pago se    Seguridad y       Obligatoria.
                    marca confirmado  confianza.        
                    por captura o                       
                    declaración del                     
                    cliente.                            

  D-005             Confirmación      Prevención de     Obligatoria.
                    explícita antes   errores.          
                    de registrar                        
                    adeudos o generar                   
                    cobros.                             

  D-006             Inventario, caja, Alcance y plazo.  Adoptada;
                    CFDI, offline                       reconsiderar con
                    completo y                          evidencia.
                    multi-sucursal                      
                    quedan fuera del                    
                    MVP.                                

  D-007             No se fija        Falta de pruebas  Abierta.
                    identidad visual  con usuarios.     
                    final todavía.                      

  D-008             Codex debe        Consistencia con  Regla de trabajo;
                    aplicar las       la dirección      verificar skills
                    skills Humanizer  UX/UI del         reales en el
                    y Design UX/UI    proyecto.         entorno.
                    instaladas en                       
                    tareas de                           
                    interfaz y                          
                    contenido.                          
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 16. Próximas acciones inmediatas

1.  Crear o terminar la cuenta de Pey y confirmar el acceso de
    desarrollador.
2.  Revisar documentación oficial de QR, notificaciones, links,
    webhooks, consulta de transacciones y términos.
3.  Verificar Node, npm y Git en Windows.
4.  Inicializar Next.js, Supabase y el repositorio.
5.  Crear `AGENTS.md`, `docs/DESIGN_SYSTEM.md` y
    `docs/UX_UI_GUIDELINES.md`.
6.  Preparar wireframes básicos de Inicio, Agente, Clientes y Cobros.
7.  Probar Web Speech API en el navegador previsto.
8.  Ejecutar la primera entrevista breve con un comerciante.
9.  No implementar inventario, caja o facturación antes de cerrar el
    primer ciclo de pago verificado.

------------------------------------------------------------------------

## 17. Registro de fuentes y trazabilidad

### 17.1 Archivos internos consolidados

- `VARK_AI_PROYECTO.md` — documento original de visión, MVP, arquitectura, seguridad y calendario.
- `contexto_benchmark_pos.md` — brief común de investigación, categorías, método y etiquetas.
- `deepseek.md` — informe atribuido a DeepSeek Uncensored.
- `perplox.md` — informe de Perplexity.
- `Qwen.md` — informe atribuido a Qwen.
- `Investigacion Competidores Diseno Vark AI, gemini.md` — informe de Gemini.
- `Benchmark POS México.md` — informe de Muse.
- `investigacion_competidores_pos_vark.md` — informe de Grok.
- `chatgpt_investigacion_competidores_vark.md` — investigación independiente de ChatGPT.
- `Investigacion Competidores Diseno Vark Ai.md` — copia duplicada exacta del informe de Gemini; se conserva por trazabilidad y no se cuenta dos veces.

### 17.2 Fuentes externas mencionadas por los informes

Los archivos incluyen URLs de Clip, Mercado Pago, Loyverse, Shopify,
Square, Eleventa, Odoo, Stripe, Pey, Banxico, Treinta, Pulpos, Abona,
Alegra y otras fuentes secundarias. Esta consolidación **no reabrió cada
URL ni verificó su vigencia**. Las cifras, condiciones, endpoints y
funcionalidades citadas deben comprobarse en la fuente original antes de
usarse en código, pitch, marketing o decisiones comerciales.

### 17.3 Criterio de actualización

Cuando se agregue un nuevo MD de otra IA:

1.  Registrar nombre del modelo, variante, fecha y archivo.
2.  Identificar si usó navegación, fuentes oficiales y capturas.
3.  Comparar afirmaciones por competidor y función, no por conclusión
    general.
4.  Mantener conflictos abiertos hasta encontrar evidencia primaria.
5.  Añadir o modificar decisiones solo cuando exista evidencia o
    aprobación del equipo.
6.  Actualizar versión, fecha y registro de cambios.

------------------------------------------------------------------------

## 18. Historial de cambios

### Versión 3.0 — 27 de noviembre de 2026

- Se corrigió la autoría de los siete informes: DeepSeek Uncensored, Perplexity, Qwen, Gemini, Muse, Grok y ChatGPT.
- Se asignó `Benchmark POS México.md` a Muse y `investigacion_competidores_pos_vark.md` a Grok, según confirmación del usuario.
- Se incorporó formalmente el informe independiente `chatgpt_investigacion_competidores_vark.md`.
- Se identificó y conservó la segunda copia exacta de Gemini en la carpeta de duplicados.
- Se actualizó la sección técnica de Pey/CoDi con los datos de documentación oficial pública citados en el informe independiente de ChatGPT.
- Se explicitó el riesgo de múltiples pagos sobre un mismo QR CoDi mientras siga vigente; cada pago genera un `transactionId` distinto.
- Se mantuvieron como pendientes las validaciones de cuenta, permisos, términos y pruebas de extremo a extremo.

## 19. Conclusión

VARK AI tiene una dirección clara para el MVP: **convertir la libreta de
adeudos en un flujo conversacional que genera solicitudes de cobro y
refleja únicamente pagos verificados**.

Los informes aportan ideas valiosas para un futuro POS mexicano, como
offline-first, corte ciego, inventario, CFDI, modos por giro y reabasto.
No se descartan; se separan del alcance actual para no comprometer el
objetivo principal.

La siguiente prueba decisiva no es diseñar más módulos ni agregar más
IA. Es comprobar que un comerciante puede registrar una deuda, generar
un cobro, entender su estado y ver el saldo correcto sin equivocaciones.

**Principio rector:** la IA facilita la interacción; el sistema valida y
protege el dinero y los datos.
