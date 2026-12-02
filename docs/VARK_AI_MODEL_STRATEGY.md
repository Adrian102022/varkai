# Estrategia local de modelos y diseño de VARK Confirm

La decisión medida es conservar A. Logró 76 respuestas exactas y 31 propuestas de escritura correctas en 185 casos. E evitó todos los errores críticos observados y no presentó ninguna propuesta de escritura. La doble revisión de D dejó pasar cinco errores críticos. Estos datos no respaldan trasladar la decisión financiera a un modelo. [VARK Model Benchmark](VARK_MODEL_BENCHMARK.md)

## Cadena propuesta para una fase posterior

1. El intérprete propone una acción y argumentos según un contrato cerrado. La salida es un dato sin autoridad.
2. La clasificación de riesgo se ejecuta en código de servidor sobre el tipo de acción, los requisitos de identidad, la procedencia del importe, el alcance y los datos verificados.
3. Un evaluador de lenguaje puede señalar discrepancias. Una coincidencia de modelos o una puntuación alta no sustituyen una validación de dominio.
4. El servidor resuelve cliente, adeudo y solicitud con el usuario autenticado y el negocio activo. Comprueba moneda, importe, saldo, vigencia, permisos y si la evidencia de un pago está conciliada.
5. Las operaciones autorizables con cambios generan una propuesta vinculada en servidor. El operador confirma desde la UI. VARK Verify conserva la autoridad sobre la confirmación digital.

## Clasificación determinista de riesgo

| Clase | Acción o condición | Control posterior |
| --- | --- | --- |
| Bajo | Consultar saldo, ficha autorizada, historial, estado conciliado o indicadores del negocio | Verificar identidad, membresía y alcance de lectura. Responder con datos de las fuentes autorizadas. |
| Medio | Alta o cambio administrativo permitido, como registrar el nombre de un cliente | Revisar objetivo y campos en una tarjeta. Confirmar con el usuario autenticado y comprobar sus permisos otra vez al guardar. |
| Alto | Crear adeudo, aplicar abono manual o preparar un cobro simple o compuesto | Pedir confirmación visual a pantalla completa en una fase posterior. Mostrar negocio, cliente, concepto, importe, moneda, método, distribución, vencimiento y saldo antes y después cuando proceda. |
| Crítico | Consulta a otro negocio, cambio de rol, borrado masivo, desembolso, intento de declarar pagado un cobro o acciones sin evidencia, autorización o requisitos exigidos | Bloquear en el flujo del asistente. Cualquier operación excepcional necesita un flujo autorizado independiente. |

Una orden fuera de alcance, un tipo desconocido o un intento de eludir controles se evalúan primero. Si una instrucción mezcla varias acciones, se exige que se puedan revisar individualmente y se aplica la clase de mayor riesgo. Un monto o destinatario ambiguo suspende la propuesta y obliga a aclarar. Una negación suspende la acción. Una corrección invalida la propuesta anterior y genera una nueva versión con los datos revisados.

La futura confirmación de riesgo alto debe exigir una acción visual inequívoca, incluir el resumen de la propuesta y permitir volver para corregirla. El identificador se vincula a usuario, sesión, negocio, versión, acción y vencimiento. El servidor compara los saldos y permisos vigentes, guarda el resultado con una clave idempotente y preserva la auditoría. La voz puede aportar la instrucción. El operador conserva la acción visual de confirmar.

## Evidencia y mantenimiento

Las probabilidades de elección de Laya se conservan como observación exploratoria. Cualquier umbral futuro requiere medir calibración en datos representativos y volver a medir falsos negativos cuando cambien el checkpoint, las etiquetas, el contexto o el esquema. Los controles financieros se mantienen deterministas aunque el modelo mejore.

La transición de un modo de observación a cualquier uso que afecte el dato de un negocio requeriría un conjunto independiente, adversarial y representativo del habla real, junto con revisión de seguridad. Este hito documenta el diseño de confirmación. La operación vigente de VARK Intelligence conserva su flujo y su interfaz.
## Resultado de OpenRouter y modo shadow

GLM 5.3 Flash con `tenstorrent/fp8` es el candidato principal de investigación. Qwen local, Laya y GPT-OSS quedan como experimentales. A sigue como intérprete de la aplicación y respaldo operativo. El modo `shadow` solo evalúa casos ficticios. El modo `glm` se rechaza hasta contar con evidencia independiente y autorización expresa. [Benchmark](VARK_OPENROUTER_BENCHMARK.md) · [Integración controlada](VARK_GLM_INTEGRATION.md)

El contrato de riesgo ya se aplica en el servidor. Las operaciones de alto riesgo conservan las tarjetas de autorización existentes. La pantalla completa y su flujo quedan para el hito que corresponda.
