# Control de costos de VARK Intelligence

El laboratorio requiere `VARK_AI_MONTHLY_BUDGET_USD` positivo y de hasta USD 1. Antes de inferir consulta saldo, uso mensual y límite aplicado por OpenRouter. Acepta un límite mensual o uno acumulado sin reinicio que sea igual o menor al configurado. La clave verificada tiene un límite acumulado de USD 1. [Metadatos de la clave](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key) · [Saldo](https://openrouter.ai/docs/api/api-reference/credits/get-remaining-credits)

El proceso toma el menor importe entre USD 0.10, el saldo de la cuenta, la cuota restante de la clave y el presupuesto mensual restante. Antes de cada llamada reserva una estimación conservadora basada en los bytes del mensaje y del esquema, 512 tokens de salida, las tarifas máximas y un margen. Se permite una llamada en curso por ejecución. La reserva se ajusta al costo reportado cuando se verifica la facturación. Una falla con costo desconocido conserva la reserva. Las fallas HTTP, los timeouts y las sustituciones detienen el lote. El comando abre un registro exclusivo y se detiene si ya existe. El límite externo controla el gasto acumulado entre procesos.

Las tarifas máximas verificadas y fijadas en la solicitud son USD 0.075 por millón de tokens de entrada y USD 0.250 por millón de salida. Una discrepancia de precio, cuota no verificable o señal de BYOK invalida la comprobación. Para abrir tráfico real con múltiples instancias quedan pendientes las reservas compartidas y una clave dedicada con límite de proveedor y conciliación periódica.

| Medición de la corrida shadow | Resultado |
| --- | ---: |
| Solicitudes | 10 |
| Entrada / salida | 5 649 / 791 tokens |
| Razonamiento incluido en salida | 275 tokens |
| P50 / P95 | 1.57 / 4.09 s |
| Costo reportado y reconciliado | USD 0.000621425 |
| Saldo inicial de la cuenta | USD 4.988076978 |

El costo coincide con el descenso de saldo y el aumento del uso mensual de la clave. Las consultas de verificación de cuenta no generaron inferencias. [Resultados por solicitud](../scripts/benchmark/results/glm-shadow.jsonl)
