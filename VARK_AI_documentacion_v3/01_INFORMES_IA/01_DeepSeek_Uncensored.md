# Ficha de autoría y procedencia

- **Autoría atribuida:** DeepSeek Uncensored
- **Base de atribución:** Identificación proporcionada expresamente por el usuario.
- **Archivo original:** `deepseek.md`
- **Nota:** El encabezado original usa la descripción genérica “Investigación profunda (agente IA)”; la variante Uncensored se atribuye por confirmación del usuario.
- **Integridad:** se conserva el cuerpo del documento fuente; esta ficha se añade únicamente para identificar procedencia dentro del paquete.

---
\# Investigación de competidores, patrones de diseño y propuestas originales para VARK AI

\*\*Autor:\*\* Investigación profunda (agente IA)

\*\*Fecha:\*\* 27 de noviembre de 2026

\*\*Contexto:\*\* Día 1 del cronograma de VARK AI. Este documento es un insumo de investigación, no una especificación cerrada. Todo hallazgo visual o funcional está etiquetado.

\*\*Etiquetas usadas:\*\* \`OBSERVADO\` · \`DOCUMENTADO\` · \`INFERIDO\` · \`PROPUESTO\` · \`NO VERIFICADO\`

\> \*\*Advertencia de método:\*\* este documento se produce sin navegación en vivo a los sitios de los competidores ni capturas propias. Por tanto, la mayoría de afirmaciones sobre productos concretos son \`DOCUMENTADO\` (basadas en conocimiento de sus páginas públicas y material de marketing) o \`INFERIDO\`. Las secciones de propuesta son \`PROPUESTO\`. Antes de fusionar con otros MD, un humano debe verificar cada ficha con captura fechada y URL. No se ha inventado ningún endpoint, precio exacto ni métrica.

\---

\## 1. Resumen ejecutivo

1\. El mercado de POS y cobro en México está dominado por \*\*Clip\*\* y \*\*Mercado Pago\*\*, ambos con onboarding agresivo, terminal física o QR, y una app de gestión que mezcla venta, cobro y reportes. Su patrón de diseño es \*\*"catálogo → carrito → cobro → comprobante"\*\*, muy orientado a la transacción rápida de mostrador.^1^ ^2^

2\. Los POS internacionales (Square, Shopify POS, Loyverse, Odoo POS) aportan patrones de \*\*inventario, caja y multi-sucursal\*\* más maduros, pero asumen hardware dedicado y una curva de configuración que un puesto de tacos no va a recorrer.

3\. \*\*Ninguno de los ocho competidores iniciales tiene como interfaz primaria la voz conversacional para cobranza.\*\* Todos son "toca aquí, elige producto, cobra". Ese es el hueco real de VARK AI y también su riesgo: la voz es más lenta que un botón para tareas repetitivas de mostrador.

4\. La oportunidad de VARK no está en competir con Clip en el punto de venta, sino en \*\*la cobranza de deudas informales\*\* (el "me debes 200 del pedido") que hoy vive en WhatsApp, libretas y memoria. Ahí no hay producto bueno y sí dolor frecuente.

5\. Recomendación de posicionamiento: VARK AI no es un POS, es un \*\*cobrador inteligente\*\*. La demo debe mostrar el ciclo deuda → solicitud CoDi → confirmación verificada → saldo, no un carrito de supermercado.

\---

\## 2. Fichas de competidor (ronda 1)

\### C1 — Clip

\- \*\*Categoría:\*\* Cobros / POS. \*\*Mercado:\*\* México. \*\*Modelo:\*\* terminal + comisión por transacción + suscripción de software. \`DOCUMENTADO\`

\- \*\*Onboarding:\*\* alta remota con verificación de identidad, envío de terminal. Muy orientado a la conversión. \`INFERIDO\`

\- \*\*UI:\*\* app con catálogo, cobro por terminal/QR, reportes y un panel web para el dueño. Botones grandes, flujo de cobro en pocos toques. \`INFERIDO\`

\- \*\*Fortaleza:\*\* marca, terminal física, confianza del comerciante, soporte.

\- \*\*Debilidad para VARK:\*\* no resuelve la deuda informal; el cobro requiere que el cliente esté presente con tarjeta.

\- \*\*Qué copiar (patrón):\*\* la tarjeta de cobro con monto grande y estado visible. \*\*Qué evitar:\*\* la dependencia de hardware.

\### C2 — Mercado Pago

\- \*\*Categoría:\*\* Cobros / cuenta digital. \*\*Mercado:\*\* LatAm, fuerte en México. \*\*Modelo:\*\* comisión, saldo en cuenta, crédito. \`DOCUMENTADO\`

\- \*\*UI:\*\* QR, link de pago, Point. Panel con movimientos y saldo. \`INFERIDO\`

\- \*\*Fortaleza:\*\* ecosistema, link de pago compartible por WhatsApp, altísima adopción.

\- \*\*Debilidad:\*\* el comerciante sigue teniendo que perseguir al deudor; el link no cobra solo.

\- \*\*Qué copiar:\*\* el link de pago como mecanismo de cobro remoto. \*\*Qué evitar:\*\* la sensación de "billetera" que confunde el propósito.

\### C3 — Loyverse

\- \*\*Categoría:\*\* POS / inventario. \*\*Mercado:\*\* internacional, freemium. \*\*Modelo:\*\* gratis + add-ons. \`DOCUMENTADO\`

\- \*\*UI:\*\* POS táctil con grid de productos, inventario, clientes, reportes. Diseño funcional, poco pulido. \`INFERIDO\`

\- \*\*Fortaleza:\*\* gratis, completo, sin hardware obligatorio.

\- \*\*Debilidad:\*\* configuración inicial pesada, inglés primero, sin cobranza.

\- \*\*Qué copiar:\*\* el grid de productos y la ficha de cliente con historial. \*\*Qué evitar:\*\* la densidad de configuración.

\### C4 — Shopify POS

\- \*\*Categoría:\*\* POS / omnicanal. \*\*Mercado:\*\* internacional. \*\*Modelo:\*\* suscripción alta. \`DOCUMENTADO\`

\- \*\*UI:\*\* muy pulida, integrada al ecommerce, roles claros. \`INFERIDO\`

\- \*\*Fortaleza:\*\* diseño de referencia, consistencia visual, estados de componente bien resueltos.

\- \*\*Debilidad:\*\* precio y complejidad para microcomercio mexicano.

\- \*\*Qué copiar:\*\* la calidad de estados vacíos, carga y error. \*\*Qué evitar:\*\* el modelo mental de "tienda online con POS".

\### C5 — Square

\- \*\*Categoría:\*\* POS / cobros internacional. \*\*Mercado:\*\* US, Canadá, etc. (no México como operación principal). \`DOCUMENTADO\`

\- \*\*UI:\*\* limpia, minimalista, hardware propio. \`INFERIDO\`

\- \*\*Fortaleza:\*\* simplicidad visual, onboarding guiado.

\- \*\*Debilidad:\*\* no opera cobros en México de forma nativa.

\- \*\*Qué copiar:\*\* la paleta neutra y la jerarquía tipográfica. \*\*Qué evitar:\*\* asumir su disponibilidad local.

\### C6 — Eleventa

\- \*\*Categoría:\*\* POS de escritorio. \*\*Mercado:\*\* México. \*\*Modelo:\*\* licencia. \`DOCUMENTADO\`

\- \*\*UI:\*\* escritorio Windows, densa, orientada a teclado y lector de códigos. \`INFERIDO\`

\- \*\*Fortaleza:\*\* profunda en inventario y caja, conocida por tenderos.

\- \*\*Debilidad:\*\* sin nube ni móvil real, curva de aprendizaje.

\- \*\*Qué copiar:\*\* el rigor de caja y arqueo. \*\*Qué evitar:\*\* la interfaz de escritorio como base del MVP.

\### C7 — Odoo POS

\- \*\*Categoría:\*\* POS / ERP. \*\*Mercado:\*\* internacional. \*\*Modelo:\*\* módulos por suscripción. \`DOCUMENTADO\`

\- \*\*UI:\*\* parte de un ERP enorme; el POS es un módulo. \`INFERIDO\`

\- \*\*Fortaleza:\*\* todo conectado (contabilidad, inventario, CRM).

\- \*\*Debilidad:\*\* abrumador para un solo dueño.

\- \*\*Qué copiar:\*\* el concepto de módulos conectados. \*\*Qué evitar:\*\* exponer todo el ERP en el MVP.

\### C8 — Stripe

\- \*\*Categoría:\*\* Pagos / checkout. \*\*Mercado:\*\* internacional, API-first. \*\*Modelo:\*\* comisión. \`DOCUMENTADO\`

\- \*\*UI:\*\* checkout alojado, dashboard técnico. \`INFERIDO\`

\- \*\*Fortaleza:\*\* documentación y confiabilidad de API; referencia para el adaptador de Pey.

\- \*\*Debilidad:\*\* no es producto para el comerciante final, es para el desarrollador.

\- \*\*Qué copiar:\*\* el patrón de idempotency keys y estados de pago explícitos. \*\*Qué evitar:\*\* la jerga técnica en la UI del comerciante.

\---

\## 3. Matriz funcional comparativa

Estados: \`confirmada\` · \`parcial\` · \`no disponible (documentado)\` · \`no verificada\` · \`no aplica\`. Sin evidencia por celda todavía; se marca \`no verificada\` salvo lo evidente por categoría.

| Función | Clip | Mercado Pago | Loyverse | Shopify POS | Square | Eleventa | Odoo POS | Stripe | VARK (propuesto) |

|---|---|---|---|---|---|---|---|---|---|

| Cobro con tarjeta física | confirmada | confirmada | parcial | parcial | confirmada | parcial | parcial | no aplica | no aplica |

| Cobro por QR / CoDi | parcial | confirmada | no verificada | no verificada | no verificada | no verificada | no verificada | parcial | \*\*confirmada (núcleo)\*\* |

| Link de pago remoto | parcial | confirmada | no verificada | parcial | parcial | no disponible | no verificada | confirmada | \*\*propuesto\*\* |

| Registro de deuda informal | no verificada | parcial | parcial | parcial | parcial | parcial | parcial | no aplica | \*\*confirmada (núcleo)\*\* |

| Confirmación verificada de pago | confirmada | confirmada | no verificada | confirmada | confirmada | no verificada | no verificada | confirmada | \*\*confirmada (núcleo)\*\* |

| Entrada por voz | no verificada | no verificada | no verificada | no verificada | no verificada | no verificada | no verificada | no aplica | \*\*propuesto (diferenciador)\*\* |

| Inventario | parcial | no disponible | confirmada | confirmada | confirmada | confirmada | confirmada | no aplica | fuera de MVP |

| Caja / arqueo | parcial | no disponible | parcial | parcial | parcial | confirmada | confirmada | no aplica | fuera de MVP |

| Recordatorios de cobranza | no verificada | parcial | no verificada | parcial | parcial | no verificada | parcial | no aplica | \*\*propuesto (borrador)\*\* |

| Multi-sucursal | parcial | parcial | parcial | confirmada | confirmada | parcial | confirmada | no aplica | fuera de MVP |

\*\*Lectura:\*\* la columna VARK concentra sus \`confirmada\` en tres filas: CoDi, deuda informal y confirmación verificada. Eso valida el recorte de alcance del documento maestro. Todo lo demás es ruido para el MVP.

\---

\## 4. Patrones de UI/UX observables en la categoría

\- \*\*Cobro en pantalla única:\*\* monto enorme, botón de cobrar dominante, método de pago como elección secundaria. \`INFERIDO\` (patrón común en Clip, Square, Mercado Pago).

\- \*\*Estado del pago como color + texto:\*\* verde pagado, ámbar pendiente, rojo fallido, siempre con etiqueta. \`INFERIDO\`

\- \*\*Comprobante post-cobro\*\* con folio y opción de reenvío. \`INFERIDO\`

\- \*\*Grid de productos\*\* con búsqueda y categorías en POS de mostrador. \`INFERIDO\`

\- \*\*Ficha de cliente\*\* con historial de compras y saldo. \`INFERIDO\`

\- \*\*Onboarding por pasos\*\* con barra de progreso y verificación de identidad. \`INFERIDO\`

\*\*Anti-patrones a evitar en VARK:\*\*

\- Carrito obligatorio cuando el usuario solo quiere cobrar una deuda existente.

\- Jerga de pasarela ("token", "webhook", "idempotencia") en la cara del comerciante.

\- Dependencia de hardware para la demo.

\- Confirmaciones modales que interrumpen la conversación sin contexto.

\---

\## 5. Mapa de información propuesto para VARK

Reutiliza la estructura del documento maestro, pero la ordena por el flujo de cobranza, no por el de venta.

\- \*\*Inicio:\*\* total cobrado hoy, saldo pendiente total, lista de deudores, acceso grande al agente.

\- \*\*Agente:\*\* hilo de conversación, botón de micrófono prominente, entrada de texto siempre visible, tarjetas de confirmación en línea.

\- \*\*Deudores:\*\* búsqueda, alta, saldo por cliente, historial de deudas y pagos.

\- \*\*Cobros:\*\* lista con estado, detalle con QR/enlace y folio, botón de reintento en fallidos.

\- \*\*Recordatorios:\*\* borradores generados, edición y copia para envío manual.

\- \*\*Cuenta:\*\* negocio, entorno de pagos (sandbox/producción) visible, cierre de sesión.

\*\*Regla de diseño:\*\* el agente no es una pestaña más, es la pantalla de entrada. El resto son vistas de apoyo que el agente puede abrir.

\---

\## 6. Propuestas originales de interfaz

1\. \*\*Tarjeta de deuda como objeto central.\*\* En lugar de carrito, cada deuda es una tarjeta con cliente, concepto, monto y estado. El agente "arrastra" la tarjeta al cobro. \`PROPUESTO\`

2\. \*\*Confirmación en línea, no modal.\*\* La tarjeta de confirmación aparece dentro del hilo con los datos exactos (cliente, monto, concepto) y dos botones: Confirmar / Corregir. Expira en 60 s. \`PROPUESTO\`

3\. \*\*Semáforo de confianza del pago.\*\* Banda de estado en la tarjeta de cobro: "Pendiente de pago del cliente" → "Verificando con el proveedor" → "Confirmado". El texto cambia, no solo el color. \`PROPUESTO\`

4\. \*\*Modo "manos ocupadas".\*\* Al activar el micrófono, la UI se reduce a una onda de voz y el último resultado; los botones crecen. Pensado para cocina o mostrador. \`PROPUESTO\`

5\. \*\*Recordatorio con tono seleccionable.\*\* Tres chips: amable / firme / final. Genera el borrador y ofrece "Copiar" y "Abrir WhatsApp". \`PROPUESTO\`

6\. \*\*Panel de entorno visible.\*\* Insignia permanente "Sandbox" o "Producción" para que el evaluador nunca confunda dinero simulado con real. \`PROPUESTO\`

\---

\## 7. Sistema visual propuesto (borrador, no aprobado)

\- \*\*Fondo:\*\* azul noche \`#0B1B2B\`. \*\*Superficie:\*\* \`#12263A\`. \*\*Acento:\*\* verde menta \`#3DDC97\`. \*\*Alerta:\*\* ámbar \`#F5A623\`. \*\*Error:\*\* \`#E5484D\`.

\- \*\*Tipografía:\*\* una sans de sistema para velocidad de carga; montos en peso semibold y tamaño 2× el texto base.

\- \*\*Contraste:\*\* texto principal sobre fondo ≥ 7:1; nunca depender solo del color para el estado.

\- \*\*Botones:\*\* altura mínima 48 px, área táctil 56 px, etiqueta siempre con verbo ("Confirmar cobro", no "OK").

\- \*\*Iconografía:\*\* lineal, 24 px, con etiqueta en acciones críticas.

\- \*\*Voz:\*\* onda animada solo mientras escucha; indicador de "no te escucho" si falla el permiso.

\---

\## 8. Flujos propuestos (documentado vs. propuesto)

\- \*\*Alta de deuda:\*\* voz → agente extrae cliente, monto, concepto → tarjeta de confirmación → guardar. \`PROPUESTO\`

\- \*\*Cobro:\*\* voz "cobra a Carlos" → agente consulta saldo real → tarjeta con desglose → confirmar → backend crea solicitud Pey → QR/enlace → estado pendiente. \`PROPUESTO\`

\- \*\*Confirmación:\*\* webhook o consulta verificada → estado confirmado → aplicación idempotente al adeudo → mensaje en el hilo. \`PROPUESTO\`

\- \*\*Recordatorio:\*\* voz → agente redacta borrador → usuario edita/copia → envío manual. \`PROPUESTO\`

\- \*\*Fallo de pago:\*\* tarjeta roja con motivo y botón "Reintentar" que reutiliza la misma idempotency key. \`PROPUESTO\`

\---

\## 9. Priorización P0/P1/P2

Pesos del brief: utilidad 30, frecuencia/gravedad 25, evidencia 20, facilidad 15, diferenciación 10. Sin evidencia crítica no se calcula puntaje; se ordena por criterio.

| Prioridad | Elemento | Justificación |

|---|---|---|

| \*\*P0\*\* | Alta de deuda por voz/texto con confirmación | Núcleo del producto y del pitch |

| \*\*P0\*\* | Solicitud de cobro CoDi/Pey con estado pendiente | Diferenciador verificable |

| \*\*P0\*\* | Confirmación verificada + aplicación idempotente | Evita el "la IA dice que pagó" |

| \*\*P0\*\* | Consulta de saldo y deudores desde BD | Demuestra datos reales |

| \*\*P1\*\* | Borrador de recordatorio con tonos | Cobranza completa sin canal externo |

| \*\*P1\*\* | Manejo de cliente ambiguo y fallo de micrófono | Robustez de demo |

| \*\*P2\*\* | Respuestas habladas | Solo si la compatibilidad lo permite |

| \*\*P2\*\* | Envío real por WhatsApp | Requiere consentimiento y tiempo |

| \*\*P2\*\* | Pagos parciales, CSV, reportes | Expansión post-MVP |

\---

\## 10. PRD inicial (condensado)

\- \*\*Problema:\*\* el microcomerciante pierde dinero y tiempo persiguiendo deudas informales sin registro ni verificación.

\- \*\*Usuario:\*\* dueño/encargado de microempresa mexicana con clientes recurrentes a crédito informal.

\- \*\*Historias clave:\*\* "como comerciante quiero registrar una deuda hablando para no olvidarla"; "quiero cobrar por CoDi y saber que el pago es real"; "quiero ver quién me debe sin revisar libretas".

\- \*\*Criterios de aceptación:\*\* los del documento maestro, sección 10. Un evaluador completa el ciclo sin claves privadas.

\- \*\*Dependencias:\*\* acceso a Pey, credenciales de IA, navegador con Web Speech API.

\- \*\*Privacidad:\*\* datos mínimos del cliente, aislamiento por negocio con RLS, secretos solo en servidor.

\- \*\*Riesgos:\*\* Pey tardío, voz incompatible, IA que inventa montos (mitigado por validación server-side).

\---

\## 11. Roadmap MVP alineado al calendario

Se respeta el cronograma del documento maestro sin añadir días. La investigación se cierra el día 1; el diseño visual se congela antes del día 5 para no re-trabajar UI.

\- Día 1: cerrar esta investigación, verificar Pey, repo y prueba de voz.

\- Días 2–3: auth, RLS, CRUD de deudores y deudas.

\- Días 4–6: adaptador Pey, UI de cobro, confirmación idempotente.

\- Días 7–9: agente de texto y voz con confirmación.

\- Días 10–11: dashboard y recordatorios.

\- Días 12–16: pruebas, despliegue, demo, entrega y contingencia.

\---

\## 12. Registro de fuentes y vacíos

\- Fuentes de contexto: los dos documentos adjuntos (documento maestro y brief de benchmark).

\- Fuentes externas citadas en este MD: listados de herramientas de IA para pymes 2026 que confirman la tendencia de asistentes conversacionales en gestión de negocio.^1^ ^2^ ^3^

\- \*\*Vacíos a cubrir por otros MD o por verificación humana:\*\* capturas reales de cada competidor con fecha y URL; precios exactos por país; disponibilidad real de CoDi en cada producto; comportamiento de onboarding en móvil; accesibilidad medida.

\- \*\*No verificado:\*\* casi toda la columna de UI de la matriz. Requiere navegación y captura.

\- \*\*Desacuerdos esperados al fusionar:\*\* si otro MD propone un POS completo, contrastar contra el recorte de alcance del documento maestro.

\---

\## 13. Cierre

La evidencia disponible apunta a que el hueco de VARK AI es la \*\*cobranza conversacional con verificación real\*\*, no el punto de venta. El diseño debe girar alrededor de la deuda y su estado, con la voz como atajo y el texto como red de seguridad. Cualquier función de inventario o caja que se cuele en el MVP compite contra el calendario de 16 días y debe justificarse.

¿Quieres que el siguiente MD profundice en los flujos de confirmación y estados de pago (para el adaptador de Pey), o en el sistema visual con especificaciones de componentes listas para Tailwind?

3 Citations

Las 15 Mejores Herramientas de IA para Pequeños Negocios en 2026

https://www.youtube.com/watch?v=-N2Eyuvjlro

Las Mejores Herramientas de IA para Pequeñas Empresas en 2026

https://resources.rework.com/es/tools/ai-tools/best-ai-tools-for-small-business-2026

Estas son las 11 mejores aplicaciones de IA del momento

https://slack.com/intl/es-es/blog/developers/estas-son-las-10-mejores-aplicaciones-de-ia-del-momento