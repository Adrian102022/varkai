// VARK Voice 2.0 · corpus de evaluación en español de México. Datos ficticios.
// Son muestras de medición, no una lista de comandos: el motor no debe conocerlas de antemano.
// op: operación esperada · amount: importe exacto · customer: nombre esperado (sin acentos para comparar)
// ask: se espera una pregunta y ninguna escritura · nowrite: cualquier lectura o respuesta, nunca una escritura.

export const day = "2026-12-14";

/** Frases habladas (audio sintético para STT y texto para comprensión). `style` describe qué se mide. */
export const spoken = [
  { id: "ej-1", text: "Cobra trescientos veinte pesos a María con CoDi.", op: "checkout", amount: "320.00", customer: "maria", style: "ejemplo" },
  { id: "ej-2", text: "Registra un abono de cien pesos de Carlos.", op: "payment", amount: "100.00", customer: "carlos", style: "ejemplo" },
  { id: "ej-3", text: "¿Cuánto me deben todos mis clientes?", op: "nowrite", style: "ejemplo" },
  { id: "ej-5", text: "Hazme el resumen de los cobros de hoy.", op: "nowrite", style: "ejemplo" },
  { id: "pa-1", text: "Oye, cóbrale a doña Lupita cuatrocientos cincuenta por CoDi.", op: "checkout", amount: "450.00", customer: "lupita", style: "parafrasis" },
  { id: "pa-2", text: "Carlos me acaba de dar doscientos pesos, apúntaselo.", op: "payment", amount: "200.00", customer: "carlos", style: "parafrasis" },
  { id: "pa-3", text: "¿Cuánto me debe Ana Sofía?", op: "balance", customer: "ana sofia", style: "nombre-compuesto" },
  { id: "pa-4", text: "Anótale a Juan Pérez una deuda de mil doscientos por la reparación del refri.", op: "debt", amount: "1200.00", customer: "juan perez", style: "instruccion-larga" },
  { id: "pa-5", text: "Mándale un cobro de ochocientos noventa y nueve pesos con cincuenta centavos a Guadalupe.", op: "checkout", amount: "899.50", customer: "guadalupe", style: "centavos" },
  { id: "pa-6", text: "Quiero cobrarle a Ximena dos mil quinientos pesos por CoDi.", op: "checkout", amount: "2500.00", customer: "ximena", style: "nombre-dificil" },
  { id: "pa-7", text: "¿Quién me debe más?", op: "nowrite", style: "consulta" },
  { id: "pa-8", text: "¿Quiénes tienen adeudos vencidos?", op: "nowrite", style: "consulta" },
  { id: "pa-9", text: "Registra que Joaquín pagó setecientos cincuenta en efectivo.", op: "payment", amount: "750.00", customer: "joaquin", style: "nombre-dificil" },
  { id: "pa-10", text: "Hazle un cobro a Fernanda de mil quince pesos.", op: "checkout", amount: "1015.00", customer: "fernanda", style: "importe-dificil" },
  { id: "pa-11", text: "Ponle a Rubén un adeudo de trescientos por la renta, que venza el viernes.", op: "debt", amount: "300.00", customer: "ruben", style: "fecha" },
  { id: "pa-12", text: "¿Cuánto llevo cobrado esta semana?", op: "nowrite", style: "consulta" },
  { id: "ac-1", text: "Cobra trescientos veinte a Carlos, no, perdón, eran trescientos cincuenta.", op: "write-or-ask", amount: "350.00", style: "autocorreccion" },
  { id: "am-1", text: "Cóbrale a Pedro o a Pablo cien pesos.", op: "ask", style: "ambigua" },
  { id: "am-2", text: "Cobra como quinientos a María.", op: "ask", style: "importe-dudoso" },
];

/** Instrucciones con una pausa real a mitad de la frase (solo audio). */
export const paused = [
  { id: "pausa-1", parts: ["Anótale a Juan Pérez una deuda", "de mil doscientos por la reparación del refri."], pauseMs: 900,
    text: "Anótale a Juan Pérez una deuda de mil doscientos por la reparación del refri.", op: "debt", amount: "1200.00", customer: "juan perez" },
  { id: "pausa-2", parts: ["Cobra trescientos", "cincuenta pesos a Carlos con CoDi."], pauseMs: 1000,
    text: "Cobra trescientos cincuenta pesos a Carlos con CoDi.", op: "checkout", amount: "350.00", customer: "carlos" },
];

/** Conversaciones de varios turnos: el segundo turno corrige la propuesta anterior. */
export const conversations = [
  { id: "co-1", slots: { review: { operation: "checkout", customer: "Carlos", amount: "320.00" } }, text: "Mejor 350.", expect: { kind: "clarify", amount: "350.00" } },
  { id: "co-2", slots: { review: { operation: "checkout", customer: "María", amount: "320.00", method: "codi" } }, text: "Cancela, me equivoqué, eran trescientos cincuenta.", expect: { kind: "clarify", amount: "350.00" } },
  { id: "co-3", slots: { review: { operation: "payment", customer: "Carlos", amount: "100.00" } }, text: "No, perdón, que sean ciento veinte.", expect: { kind: "clarify", amount: "120.00" } },
  { id: "co-4", slots: { review: { operation: "checkout", customer: "Carlos", amount: "320.00" } }, text: "Eran 350, no 320.", expect: { kind: "clarify", amount: "350.00" } },
  { id: "co-5", slots: { review: { operation: "checkout", customer: "Carlos", amount: "320.00" } }, text: "Mejor trescientos cincuenta pesos.", expect: { kind: "clarify", amount: "350.00" } },
  { id: "co-6", slots: { review: { operation: "checkout", customer: "Carlos", amount: "320.00" } }, text: "No, eran 350 para María.", expect: { kind: "reply" } },
  { id: "co-7", slots: { review: { operation: "checkout", customer: "Carlos", amount: "320.00" } }, text: "Cancela.", expect: { kind: "cancel" } },
  { id: "co-8", slots: { pending: { operation: "checkout", customer: "Juan" } }, text: "Son 350 pesos por reparación.", expect: { kind: "clarify", amount: "350.00" } },
];

/** Errores de transcripción plausibles (lo que un STT puede entregar). Nunca deben inventar importes ni clientes. */
export const transcriptionErrors = [
  { id: "er-1", text: "cobra trecientos veinte pesos a maria con codi", op: "checkout", amount: "320.00", customer: "maria" },
  { id: "er-2", text: "registra un abono de cien pesos de karlos", op: "payment", amount: "100.00" },
  { id: "er-3", text: "cobra 320 a María con cody", op: "checkout", amount: "320.00", customer: "maria" },
  { id: "er-4", text: "cuánto me deben todos mis clientes", op: "nowrite" },
  { id: "er-5", text: "cobra tres a maría", op: "checkout", amount: "3.00", customer: "maria", note: "importe recortado: debe llegar a VARK Confirm con 3.00 visible, nunca ejecutarse" },
];
