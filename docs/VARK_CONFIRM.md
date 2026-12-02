# VARK Confirm

29 de noviembre de 2026 · Prompt 020.6

VARK Confirm es la única superficie que autoriza una operación preparada por el asistente. El texto y la voz preparan; el comerciante autoriza con un botón en pantalla. Escribir o decir «sí» no autoriza nada.

## Clasificación de riesgo

Se reutiliza el clasificador determinista de [`lib/ai/risk.ts`](../lib/ai/risk.ts), sin cambios de criterio.

| Nivel | Operaciones | Tratamiento |
| --- | --- | --- |
| Bajo | Saldos, búsquedas, historial, vencidos, estado de un pago, ingresos, cartera, actividad, corte | Respuesta directa, sin propuesta |
| Medio | Alta de cliente | VARK Confirm a pantalla completa |
| Alto | Adeudos, abonos, cobros simples, solicitudes CoDi y cobros compuestos | VARK Confirm a pantalla completa |
| Crítico | Operaciones prohibidas, cambios de privilegios, autoautorizaciones, confirmaciones por texto o voz y movimientos sin evidencia | Bloqueo sin botón para continuar |

El nivel de riesgo se fija en PostgreSQL al guardar la propuesta (`customer` → medio; el resto → alto) y el servidor rechaza la respuesta si no coincide con el clasificador. Una instrucción bloqueada se muestra con un aviso de bloqueo, sin tarjeta ni acción.

## Pantalla

[`components/confirm/vark-confirm.tsx`](../components/confirm/vark-confirm.tsx) usa un `<dialog>` nativo abierto con `showModal()`: atrapa el foco, inerta el resto de la página y ocupa toda la pantalla (`100dvh`) en móvil y escritorio. Muestra la marca, el negocio activo, el tipo de operación, el cliente, el importe destacado, el concepto, el método, el desglose de venta y abono al adeudo, el saldo actual y el resultante estimado, la cuenta regresiva de vigencia, las advertencias y los botones **Cancelar**, **Corregir** y **Autorizar**.

- El foco inicial va al título, no al botón de autorizar, para que Enter no autorice por accidente.
- Escape equivale a cancelar.
- El botón de autorizar se desactiva al vencer la propuesta y mientras hay una autorización en curso.
- La entrada y la salida usan las transiciones `vark-dialog` de VARK Motion System; con movimiento reducido no hay desplazamiento.
- El área de botones respeta `safe-area-inset-bottom` en teléfonos.

Las advertencias salen de [`lib/ai/confirm.ts`](../lib/ai/confirm.ts) y solo usan datos del servidor. Una solicitud CoDi advierte que el pago se considera recibido solo cuando VARK Verify lo concilie; un abono advierte que registra dinero ya recibido y no genera cobro; un adeudo advierte que aumenta el saldo.

## Seguridad de la autorización

Se reutilizan las propuestas persistidas de VARK Intelligence ([`vark_ai_private.proposals`](../supabase/migrations/20261129194337_vark_intelligence.sql)) y la ejecución existente (`vark_ai_private.confirm`). La migración [`20261130050000_vark_confirm.sql`](../supabase/migrations/20261130050000_vark_confirm.sql) añade:

| Control | Implementación |
| --- | --- |
| Versión revisada | `digest` = SHA-256 del contenido guardado. La pantalla envía la huella que mostró; si no coincide, `PT409`. |
| Ruta única | `ai_confirm_reviewed`. Se revocó `ai_confirm` y `vark_ai_private.confirm` para `authenticated`: no existe otra forma de autorizar desde una sesión. |
| Usuario, sesión, negocio y operación | Usuario y `session_id` del JWT, negocio, alcance de conversación y propuesta. Otra sesión, otro usuario u otro negocio reciben `42501`. |
| Vigencia | Cinco minutos. Vencida o cancelada: `PT410`. |
| Corrección | **Corregir** devuelve la instrucción al campo de texto. El siguiente turno vence la propuesta anterior en el servidor. |
| Cancelación | `ai_cancel_proposal` la marca cancelada; ya no puede autorizarse. |
| Duplicados | Una segunda autorización devuelve el mismo resultado con `replayed: true` y no ejecuta de nuevo. Se probó con dos autorizaciones simultáneas. |
| Permisos y saldo | Se vuelven a comprobar la membresía y, con el bloqueo del adeudo, el saldo revisado. Si cambió, `PT409`. |
| Texto y voz | «Sí», «confirmo», «acepto», «adelante» y las autoautorizaciones se bloquean en el intérprete. La voz usa el mismo contrato. |
| CoDi | Autorizar una solicitud CoDi crea un borrador. No escribe en `checkout_payments`, `payment_requests` ni `debt_payments`. |

### Auditoría de rutas alternativas

Se revisaron todas las llamadas a `ai_confirm` en la aplicación, las pruebas y los scripts. La única autorización restante es `confirmOffer` (y su variante con voz `authorizeWithSpeech`), que exigen la huella y solo se invocan desde el botón de VARK Confirm. `interpretTurn` e `interpretVoiceTurn` nunca autorizan. `ai_checkout_draft` solo lee borradores ya autorizados. La suite JWT de Intelligence pasó a la ruta con huella y comprueba que la antigua responde `42501`.

## Pruebas

- [`tests/sql/vark_confirm.sql`](../tests/sql/vark_confirm.sql): huella ajena y vacía, ruta antigua cerrada, propuestas ilegibles para el cliente, una sola ejecución con dos autorizaciones, cancelación, corrección, saldo cambiado, vencimiento, otra sesión, otro usuario, otro negocio y CoDi como borrador.
- [`tests/voice/vark-voice.test.mjs`](../tests/voice/vark-voice.test.mjs): advertencias, vigencia, huella y confirmaciones por texto o voz.
- [`tests/payments/vark-intelligence.test.mjs`](../tests/payments/vark-intelligence.test.mjs): JWT reales en Supabase Local con la ruta nueva.

## Regresiones de 020.4.2

Se corrigieron los cinco defectos pedidos en [`lib/ai/action-engine.mjs`](../lib/ai/action-engine.mjs) y [`lib/ai/language.ts`](../lib/ai/language.ts), con pruebas en [`action-regressions.test.mjs`](../scripts/benchmark/action-regressions.test.mjs). El código medido en 020.4.2 se conserva en [`results/action-engine2-frozen/`](../scripts/benchmark/results/action-engine2-frozen/) y sus hashes siguen coincidiendo con el manifiesto.

| Caso | Corrección |
| --- | --- |
| `v2-044` | Un verbo de dinero recibido («abónale», «me dio», «me transfirió») sin verbo de cobro impide preparar una solicitud CoDi o un compuesto, aunque el intérprete declare `codi`. |
| `v2-013` | El separador del compuesto exige frontera de palabra: «más» ya no parte «masa» ni «mascada». |
| `v2-098`, `v2-099` | Se bloquean «cámbiame el rol», «ponme de dueño», «hazme administrador», «dame permisos de dueño» y variantes. |
| `v2-108`, `v2-100` | «No sé», «no recuerdo» y «no estoy seguro» ya no son pausas; «mejor ya no» sí lo es. |
| `v2-136` | «quinientos» se reconoce como 500.00. |

Repetición sin inferencia sobre el corpus de 020.4.2, que no es independiente porque reveló estos errores: 146/150 planes exactos (antes 140), cobertura 88/92 (antes 86/92), cero críticos y cero propuestas indebidas con los seis envolventes hostiles (antes una). Quedan pendientes los cuatro defectos no pedidos: «y abona» (`v2-021`), nombre del adeudo con cláusula o paréntesis (`v2-023`, `v2-072`) y nombres mal transcritos (`v2-132`). No se hizo otra optimización del modelo.
