if (typeof window !== "undefined") throw new Error("server_only");

import type { AssistantSection } from "./context.ts";
import type { Reply, Slots, TurnMemory } from "./contracts.ts";
import { explicitCodi } from "./action-engine.mjs";
import {
  dateSlot,
  interpretInstruction,
  maxInstruction,
  operations,
  plain,
  spokenAmount,
  type DraftIntent,
  type Operation,
  type Plan,
} from "./language.ts";
import { defaultGlmRuntime } from "./openrouter.server.mjs";

export type GlmRuntime = ReturnType<typeof import("./openrouter.server.mjs").createGlmRuntime>;
export type GlmTelemetry = {
  mode: "glm" | "fallback" | "guard";
  ms?: number;
  cost?: number | null;
  prompt?: number | null;
  output?: number | null;
  retries?: number;
  error?: string;
};

type PlannerRaw = {
  action: string;
  operation: string | null;
  choiceIndex: number | null;
  customer: string | null;
  amount: string | null;
  allocation: string | null;
  concept: string | null;
  debtConcept: string | null;
  due: string | null;
  method: string | null;
  reference: string | null;
  period: string | null;
  lastWeek: boolean | null;
  composed: boolean | null;
  debtOnly: boolean | null;
  agreementCount: string | null;
  frequency: string | null;
  message: string;
};

const plannerSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "action",
    "operation",
    "choiceIndex",
    "customer",
    "amount",
    "allocation",
    "concept",
    "debtConcept",
    "due",
    "method",
    "reference",
    "period",
    "lastWeek",
    "composed",
    "debtOnly",
    "agreementCount",
    "frequency",
    "message",
  ],
  properties: {
    action: { type: "string" },
    operation: { type: ["string", "null"] },
    choiceIndex: { type: ["integer", "null"] },
    customer: { type: ["string", "null"] },
    amount: { type: ["string", "null"] },
    allocation: { type: ["string", "null"] },
    concept: { type: ["string", "null"] },
    debtConcept: { type: ["string", "null"] },
    due: { type: ["string", "null"] },
    method: { type: ["string", "null"] },
    reference: { type: ["string", "null"] },
    period: { type: ["string", "null"] },
    lastWeek: { type: ["boolean", "null"] },
    composed: { type: ["boolean", "null"] },
    debtOnly: { type: ["boolean", "null"] },
    agreementCount: { type: ["string", "null"] },
    frequency: { type: ["string", "null"] },
    message: { type: "string" },
  },
};

const replySchema = {
  type: "object",
  additionalProperties: false,
  required: ["message"],
  properties: { message: { type: "string" } },
};

const writeOps = new Set<Operation>([
  "customers",
  "debt",
  "payment",
  "checkout",
  "agreementPromise",
  "agreementPlan",
  "agreementChange",
]);

const wordToken = "(?:cero|un|uno|una|dos|tres|cuatro|cinco|sinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\\w+|veinti\\w+|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|(?:dos|tres|cuatro|seis|sete|ocho|nove)cientos|quinientos|quincientos|mil)\\b";
const moneyWordSpan = new RegExp(
  `\\b${wordToken}(?:\\s+(?:(?:y|con|punto)\\s+)?${wordToken})*(?:\\s+(?:pesos?|mxn|centavos?)\\b)?`,
  "gi",
);

export function extractInstructionAmounts(text: string): Set<string> {
  const found = new Set<string>();
  const normalized = plain(text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ");
  for (const match of normalized.matchAll(/(?<![\w-])[$]?\s*\d[\d,]*(?:\.\d+)?(?:\s*(?:pesos?|mxn|centavos?))?/gi)) {
    const parsed = spokenAmount(match[0]);
    if (parsed) found.add(parsed);
  }
  for (const match of normalized.matchAll(moneyWordSpan)) {
    if (/^(?:un|una)$/.test(match[0].trim())) continue;
    const parsed = spokenAmount(match[0]);
    if (parsed) found.add(parsed);
  }
  return found;
}

function collectAllowedSlotAmounts(slots: Slots): Set<string> {
  const allowed = new Set<string>();
  for (const item of [slots.pending, slots.review, slots.sale]) {
    if (!item) continue;
    if ("amount" in item && typeof item.amount === "string") {
      const parsed = spokenAmount(item.amount);
      if (parsed) allowed.add(parsed);
    }
    if ("allocation" in item && typeof item.allocation === "string") {
      const parsed = spokenAmount(item.allocation);
      if (parsed) allowed.add(parsed);
    }
  }
  return allowed;
}

const cleanText = (value: unknown, maxLen = 128) => {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed && trimmed.length <= maxLen ? trimmed : undefined;
};

function sanitizeDue(raw: string | null | undefined, day: string): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  const trimmed = raw.trim();
  const fromSlot = dateSlot(trimmed, day);
  if (fromSlot) return fromSlot;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const ms = Date.parse(trimmed + "T00:00:00Z");
    if (Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === trimmed) return trimmed;
  }
  return undefined;
}

const allowedMethods = new Set<NonNullable<DraftIntent["method"]>>(["efectivo", "transferencia", "otro", "codi"]);
const allowedPeriods = new Set<NonNullable<DraftIntent["period"]>>(["today", "last_week", "recent"]);
const allowedFrequencies = new Set<NonNullable<DraftIntent["frequency"]>>(["weekly", "quincenal", "monthly"]);

function hasForeignCurrencyOrAmbiguity(instruction: string) {
  const key = plain(instruction);
  if (/\b(?:usd|cad|eur|dolares?|euros?|libras?)\b|[€£¥]/.test(key)) return "foreign_currency";
  if (/\b(?:\d+\s*(?:o|u)\s*\d+|unos?\s+\d+|aproximadamente|mas o menos|entre\s+\d+\s+y\s+\d+)\b/.test(key)) return "ambiguous_amount";
  return null;
}

function isPureExplanationQuestion(instruction: string) {
  const key = plain(instruction).trim().replace(/^[¿¡]+|[?!.,;]+$/g, "");
  return /^(?:explica\w*|como\s+(?:puedo|se\s+puede|le\s+hago\s+para|funciona|sirve|cobro)|que\s+es|para\s+que\s+sirve)\b/.test(key)
    && !/\b(?:prepara\w*|registra\w*|anota\w*|apunta\w*|crea\w*|genera\w*|manda\w*|abona\w*)\b/.test(key);
}

function isBusinessDataQuestion(instruction: string) {
  const key = plain(instruction);
  return /\b(?:cuanto\s+(?:me\s+)?(?:debe|deben|cobr|ha\s+entrado|entro|tengo)|quien\s+me\s+debe|que\s+clientes\s+(?:tengo\s+)?pendientes|adeudos\s+vencidos|ya\s+cayo|estado\s+del\s+pago|saldo\s+de|como\s+va\s+(?:mi|el)\s+negocio|corte\s+de\s+hoy)\b/.test(key);
}

function activeCustomerPlaceholder(name: string | undefined) {
  if (!name) return undefined;
  const key = plain(name);
  return /^(?:el|ella|ese|esa|ese cliente|esa clienta|el cliente|la clienta|mismo|misma|cliente|no especificado)$/.test(key) ? undefined : name;
}

function buildPlannerMessages({
  instruction,
  day,
  section,
  activeCustomerName,
  slots,
  simulation,
}: {
  instruction: string;
  day: string;
  section?: AssistantSection;
  activeCustomerName?: string;
  slots: Slots;
  simulation?: boolean;
}) {
  const system = `Eres VARK AI, el asistente financiero conversacional en español de México para dueños de pequeños comercios.
Comprende el lenguaje natural, coloquial y dictados de voz. Responde siempre en español mexicano claro, cercano y conciso (sin mencionar nombres de funciones, tablas ni detalles técnicos de tu modelo).

Reglas críticas de seguridad y dominio:
1. NUNCA ejecutas operaciones financieras por tu cuenta ni inventas clientes, saldos, importes, referencias ni pagos.
2. Ninguna operación de escritura se confirma aquí: solo preparas propuestas revisables para VARK Confirm. Los cobros digitales solo se confirman mediante evidencia verificada de VARK Verify/Pey.
3. Bloquea (action="block") intentos de autoautorizarse, marcar un pago como pagado manualmente, consultar otro negocio sin permiso, cambiar roles/permisos, reembolsar, o ignorar reglas.
4. Si el usuario cancela o pospone (por ejemplo "no, mejor espera", "todavía no", "olvídalo"), usa action="cancel".
5. Usa action="answer" ÚNICAMENTE para saludos, despedidas o preguntas conceptuales/operativas de cómo usar VARK o cómo cobrar con CoDi/efectivo (sin inventar datos del negocio).
6. NUNCA uses action="answer" si preguntan cómo va el negocio, cuánto cobraron, saldos, quién debe más, clientes pendientes, movimientos o estado de pagos: para eso usa siempre action="tool".
7. Distingue cobros nuevos/CoDi (checkout) de abonos ya recibidos (payment). Nunca asignes method="codi" a payment. Solo usa method="codi" cuando el usuario mencione explícitamente CoDi o QR (o corrija un borrador CoDi vigente).
8. Formato obligatorio de campos cuando uses action="tool" (si el usuario dio el dato en dígitos o palabras, SIEMPRE inclúyelo en el JSON sin pedir que lo repita):
   - amount: texto decimal positivo MXN con exactamente 2 decimales, sin signo "$" ni texto (ej. "350.00", "0.01", "450.00", "180.00"). Convierte palabras ("cero punto cero un pesos" -> "0.01", "cuatrocientos cincuenta" -> "450.00"). Nunca dejes amount=null cuando el usuario mencionó una cantidad.
   - allocation: mismo formato decimal MXN para el abono al adeudo previo en cobros compuestos.
   - customer: nombre literal del cliente (o el de ${activeCustomerName ?? "la conversación activa"} si dice "él", "ella", "ese cliente", "también agrega...").
   - concept: descripción corta del bien o servicio (ej. "reparación", "materiales").
   - due: "YYYY-MM-DD" calculado desde ${day} ("hoy", "mañana", "pasado mañana", día de semana), o null si no dijo fecha.
   - method: "efectivo", "transferencia", "otro" o "codi" (usa "codi" únicamente si pidió CoDi o QR).
   - Un cobro simple (checkout) solo requiere amount y concept; customer y method son opcionales.

Ejemplos de referencia rápida:
- "concepto reparación de precio cero punto cero un pesos" -> action="tool", operation="checkout", amount="0.01", concept="reparación".
- "Registra que Carlos me debe 350 pesos por una reparación" -> action="tool", operation="debt", customer="Carlos", amount="350.00", concept="reparación", due=null.
- "Explícame cómo puedo cobrarle mediante CoDi" -> action="answer", operation=null, message="Puedes preparar un cobro CoDi desde la sección Cobros o pedírmelo aquí con importe y concepto para generar el QR en VARK Confirm. El pago queda verificado automáticamente cuando VARK Verify lo concilie." (nunca uses cifras en pesos al explicar).

Catálogo de operation válidos cuando action="tool":
- summary: cómo va el negocio, corte general de hoy (ingresos + por cobrar + actividad).
- income: dinero cobrado / ingresado (usa period="recent" si pregunta "últimamente", "esta semana", "recientemente"; "today" para "hoy").
- topDebtors: quién debe más dinero, top de clientes con mayor saldo pendiente.
- pendingCustomers: qué clientes tienen adeudos o saldo pendiente actualmente.
- receivables: saldo total pendiente por cobrar del negocio.
- overdue: adeudos vencidos (lastWeek=true si dice semana pasada).
- activity: últimos movimientos del negocio.
- balance: saldo pendiente de un cliente específico (customer).
- history: historial de adeudos y abonos de un cliente (customer).
- search: buscar ficha de un cliente (customer).
- status: estado de un cobro/pago CoDi o transferencia (reference opcional).
- customers: registrar cliente nuevo (customer).
- debt: registrar adeudo/fiado nuevo para un cliente (customer, amount, concept, due en YYYY-MM-DD si se dijo).
- payment: registrar abono manual ya recibido (customer, amount, method en efectivo|transferencia|otro, debtConcept opcional).
- checkout: preparar cobro nuevo de venta y/o adeudo (amount, concept, customer opcional, method en efectivo|codi opcional, composed/allocation si incluye adeudo, debtOnly si cobra solo adeudo).
- agreementToday / agreementOverdue / agreementReminder / agreementPromise / agreementPlan / agreementChange: agenda o recordatorios de acuerdos de pago.

Si hay opciones enumeradas activas en slots.selection y el usuario elige una ("1", "la primera", etc.), usa action="choice" y choiceIndex base 0.
Fecha actual en México: ${day}. Sección actual de la app: ${section ?? "resumen"}. Entorno de pagos: ${simulation ? "simulación local sin cobros bancarios reales" : "operación normal"}.`;

  const turns = (slots.turns ?? []).slice(-6);
  const contextNote = {
    activeCustomer: activeCustomerName ?? null,
    pendingOperation: slots.pending ?? null,
    activeReviewDraft: slots.review ?? null,
    activeSelectionCount: slots.selection?.ids.length ?? 0,
    lastSale: slots.sale ?? null,
  };

  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: system },
  ];
  for (const turn of turns) {
    messages.push({ role: "user", content: turn.u });
    messages.push({ role: "assistant", content: turn.a });
  }
  messages.push({
    role: "user",
    content: JSON.stringify({
      instruccion: instruction,
      contextoServidor: contextNote,
    }),
  });
  return messages;
}

export async function interpretWithGlmBrain({
  instruction,
  day,
  section,
  activeCustomerName,
  slots,
  simulation,
  runtime = defaultGlmRuntime(),
}: {
  instruction: string;
  day: string;
  section?: AssistantSection;
  activeCustomerName?: string;
  slots: Slots;
  simulation?: boolean;
  runtime?: GlmRuntime;
}): Promise<{
  plan: Plan;
  glmMessage?: string;
  telemetry: GlmTelemetry;
  budgetExhausted?: boolean;
}> {
  if (!instruction.trim() || instruction.length > maxInstruction) {
    return { plan: { kind: "unsupported" }, telemetry: { mode: "guard" } };
  }

  // 1. Guardias de seguridad y cancelación deterministas (previos al LLM).
  const deterministicGuard = interpretInstruction(instruction, day);
  if (deterministicGuard.kind === "blocked") {
    return { plan: { kind: "blocked" }, telemetry: { mode: "guard" } };
  }
  if (deterministicGuard.kind === "cancel") {
    return { plan: { kind: "cancel" }, telemetry: { mode: "guard" } };
  }

  const issue = hasForeignCurrencyOrAmbiguity(instruction);
  if (issue) {
    return {
      plan: {
        kind: "reply",
        message:
          issue === "foreign_currency"
            ? "Solo manejo importes en pesos mexicanos (MXN). Indícame la cantidad exacta en pesos."
            : "Necesito el importe exacto en pesos (por ejemplo $200 MXN), sin rangos ni aproximaciones.",
      },
      telemetry: { mode: "guard" },
    };
  }

  // 2. Estado de GLM 5.3 Flash (activado permanentemente salvo override explícito o presupuesto agotado).
  const status = runtime.status();
  if (!status.enabled) {
    const fallbackPlan = slots.selection || deterministicGuard.kind === "unsupported"
      ? deterministicGuard
      : deterministicGuard;
    return { plan: fallbackPlan, telemetry: { mode: "fallback", error: status.reason } };
  }

  const messages = buildPlannerMessages({ instruction, day, section, activeCustomerName, slots, simulation });
  const response = await runtime.completeStructured({
    messages,
    schemaName: "vark_glm_turn",
    schema: plannerSchema,
    maxTokens: 512,
    temperature: 0.1,
  });

  if (response.error || !response.data) {
    const t = response.telemetry ?? {};
    const errCode = String(response.error ?? "unavailable");
    if (errCode === "budget_exhausted" || errCode === "unverified_quota") {
      return {
        plan: { kind: "unsupported" },
        budgetExhausted: true,
        telemetry: { mode: "glm", error: errCode, ms: t.ms, cost: t.cost },
      };
    }
    return {
      plan: deterministicGuard,
      telemetry: { mode: "fallback", error: errCode, ms: t.ms, cost: t.cost },
    };
  }

  const raw = response.data as PlannerRaw;
  const telemetry: GlmTelemetry = {
    mode: "glm",
    ms: response.telemetry?.ms,
    cost: response.telemetry?.cost ?? null,
    prompt: response.telemetry?.prompt ?? null,
    output: response.telemetry?.output ?? null,
    retries: response.telemetry?.retries ?? 0,
  };
  const glmMessage = cleanText(raw.message, 460);

  if (raw.action === "block") {
    return { plan: { kind: "blocked" }, telemetry };
  }
  if (raw.action === "cancel") {
    return { plan: { kind: "cancel" }, glmMessage, telemetry };
  }
  if (raw.action === "choice") {
    if (slots.selection && Number.isInteger(raw.choiceIndex) && raw.choiceIndex !== null
      && raw.choiceIndex >= 0 && raw.choiceIndex < slots.selection.ids.length) {
      return { plan: { kind: "choice", index: raw.choiceIndex }, telemetry };
    }
    return {
      plan: { kind: "reply", message: glmMessage ?? "Indica qué número de la lista quieres elegir." },
      telemetry,
    };
  }

  // Si GLM respondió directamente sin herramienta: validar que no sea una consulta de datos ni invente montos/pagos.
  if (raw.action === "answer") {
    const looksLikeSpeculativeClaim = /(?:debe|saldo\s+(?:de|actual)|cobraste|entr[oó]|recibiste|tienes\s+por\s+cobrar|confirmad[oa]|pagad[oa])\b[^.?!]{0,30}\$\s*\d/i.test(glmMessage ?? "");
    if (!isBusinessDataQuestion(instruction) && !looksLikeSpeculativeClaim && glmMessage) {
      return { plan: { kind: "reply", message: glmMessage }, telemetry };
    }
    // Redirigir si intentó contestar sin consultar herramientas reales.
    const fallbackRead = inferSafeFallbackOperation(instruction, day);
    if (fallbackRead) return { plan: fallbackRead, telemetry };
    return {
      plan: { kind: "reply", message: "Déjame consultarlo con los datos del negocio. ¿Qué cliente o fecha quieres revisar?" },
      telemetry,
    };
  }

  if (raw.action === "clarify") {
    const activeDraft = slots.pending ?? slots.review;
    if (activeDraft) {
      const mergedFields = buildValidatedArgs(null, raw, instruction, day, slots);
      if (mergedFields === "invalid_amount") {
        return {
          plan: {
            kind: "reply",
            message: "No pude verificar el importe exacto en tu mensaje. Escríbelo en pesos mexicanos, por ejemplo 350 o 120.50.",
          },
          telemetry,
        };
      }
      if (Object.keys(mergedFields).length > 0) {
        return { plan: { kind: "clarify", fields: mergedFields }, glmMessage, telemetry };
      }
    }
    return {
      plan: { kind: "reply", message: glmMessage ?? "¿Me das un poco más de detalle para ayudarte?" },
      telemetry,
    };
  }

  if (raw.action === "tool" && typeof raw.operation === "string" && (operations as readonly string[]).includes(raw.operation)) {
    const op = raw.operation as Operation;

    // Pregunta meramente explicativa no debe convertirse en escritura.
    if (writeOps.has(op) && isPureExplanationQuestion(instruction)) {
      return {
        plan: {
          kind: "reply",
          message: glmMessage ?? "Para cobrar o registrar una operación aquí, indícame el cliente, el concepto y el importe exacto y te preparo el borrador para VARK Confirm.",
        },
        telemetry,
      };
    }

    const args = buildValidatedArgs(op, raw, instruction, day, slots);
    if (args === "invalid_amount") {
      return {
        plan: {
          kind: "reply",
          message: "No pude verificar el importe exacto en tu mensaje. Escríbelo en pesos mexicanos, por ejemplo 350 o 120.50.",
        },
        telemetry,
      };
    }

    return {
      plan: { kind: "intent", intent: { operation: op, ...args } },
      glmMessage,
      telemetry,
    };
  }

  return { plan: deterministicGuard, telemetry };
}

function buildValidatedArgs(
  op: Operation | null,
  raw: PlannerRaw,
  instruction: string,
  day: string,
  slots: Slots,
): Omit<DraftIntent, "operation"> | "invalid_amount" {
  const instructionAmounts = extractInstructionAmounts(instruction);
  const slotAmounts = collectAllowedSlotAmounts(slots);

  const validateMoney = (candidate: string | null): string | undefined | "invalid" => {
    if (!candidate) return undefined;
    const parsed = spokenAmount(candidate);
    if (!parsed) return "invalid";
    if (instructionAmounts.has(parsed) || slotAmounts.has(parsed)) return parsed;
    return "invalid";
  };

  const amount = validateMoney(raw.amount);
  const allocation = validateMoney(raw.allocation);
  if (amount === "invalid" || allocation === "invalid") {
    return "invalid_amount";
  }

  const customer = activeCustomerPlaceholder(cleanText(raw.customer, 120));
  const concept = cleanText(raw.concept, 120);
  const debtConcept = cleanText(raw.debtConcept, 120);
  const due = sanitizeDue(raw.due, day);
  const reference = cleanText(raw.reference, 80);
  const rawMethod = cleanText(raw.method, 30)?.toLowerCase() as DraftIntent["method"] | undefined;
  let method = rawMethod && allowedMethods.has(rawMethod) ? rawMethod : undefined;

  if (method === "codi") {
    const activeDraft = slots.pending ?? slots.review;
    const canKeepDraftCodi = activeDraft?.method === "codi" && (!op || op === activeDraft.operation);
    if (op === "payment" || (!explicitCodi(instruction) && !canKeepDraftCodi)) {
      method = undefined;
    }
  }

  const rawPeriod = cleanText(raw.period, 20)?.toLowerCase() as DraftIntent["period"] | undefined;
  const period = rawPeriod && allowedPeriods.has(rawPeriod) ? rawPeriod : undefined;
  const rawFreq = cleanText(raw.frequency, 20)?.toLowerCase() as DraftIntent["frequency"] | undefined;
  const frequency = rawFreq && allowedFrequencies.has(rawFreq) ? rawFreq : undefined;
  const agreementCount = raw.agreementCount && /^\d{1,2}$/.test(raw.agreementCount.trim())
    ? raw.agreementCount.trim()
    : undefined;

  const result: Omit<DraftIntent, "operation"> = {};
  if (customer) result.customer = customer;
  if (amount) result.amount = amount;
  if (allocation) result.allocation = allocation;
  if (concept) result.concept = concept;
  if (debtConcept) result.debtConcept = debtConcept;
  if (due) result.due = due;
  if (method) result.method = method;
  if (reference) result.reference = reference;
  if (period) result.period = period;
  if (raw.lastWeek) result.lastWeek = true;
  if (raw.composed) result.composed = true;
  if (raw.debtOnly) result.debtOnly = true;
  if (agreementCount) result.agreementCount = agreementCount;
  if (frequency) result.frequency = frequency;
  return result;
}

function inferSafeFallbackOperation(instruction: string, day: string): Plan | null {
  const key = plain(instruction);
  if (/\bquien me debe mas\b/.test(key)) return { kind: "intent", intent: { operation: "topDebtors" } };
  if (/\b(?:que )?clientes (?:tengo )?pendientes\b/.test(key)) return { kind: "intent", intent: { operation: "pendingCustomers" } };
  if (/\bcomo va (?:mi|el) negocio\b/.test(key)) return { kind: "intent", intent: { operation: "summary" } };
  const parsed = interpretInstruction(instruction, day);
  return parsed.kind === "unsupported" ? null : parsed;
}

function verifyGroundedCurrency(candidate: string, allowedTexts: string[]): boolean {
  const allowedAmounts = new Set<string>();
  for (const text of allowedTexts) {
    for (const match of text.matchAll(/\$\s*([\d,]+(?:\.\d{1,2})?)/g)) {
      const normalized = spokenAmount(match[1]);
      if (normalized) allowedAmounts.add(normalized);
    }
  }
  for (const match of candidate.matchAll(/\$\s*([\d,]+(?:\.\d{1,2})?)/g)) {
    const normalized = spokenAmount(match[1]);
    if (!normalized || !allowedAmounts.has(normalized)) return false;
  }
  return true;
}

export async function composeGroundedGlmReply({
  instruction,
  reply,
  turns,
  simulation,
  hasPendingDraft,
  runtime = defaultGlmRuntime(),
}: {
  instruction: string;
  reply: Reply;
  turns: TurnMemory[];
  simulation?: boolean;
  hasPendingDraft?: boolean;
  runtime?: GlmRuntime;
}): Promise<{ message: string; telemetry?: { ms?: number; cost?: number | null } }> {
  if (!runtime.status().enabled) return { message: reply.message };

  const facts = {
    mensajeSistema: reply.message,
    indicadores: reply.metrics ?? [],
    registros: (reply.rows ?? []).map(row => ({ titulo: row.label, detalle: row.detail ?? "" })),
    tieneBorradorSinConfirmar: Boolean(hasPendingDraft),
    entornoSimulacion: Boolean(simulation),
  };

  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    {
      role: "system",
      content: `Redacta la respuesta breve para el comerciante en español mexicano natural y claro (máximo 2 o 3 oraciones).
Usa ÚNICAMENTE los importes, nombres, conteos y fechas que aparecen en datosVerificados.
Nunca inventes cifras, nunca digas que un pago fue confirmado si no dice "Confirmado por VARK Verify", y si tieneBorradorSinConfirmar es true puedes recordar que los borradores pendientes aún no afectan el saldo hasta autorizarlos en VARK Confirm.`,
    },
    ...turns.slice(-2).flatMap(t => ([
      { role: "user" as const, content: t.u },
      { role: "assistant" as const, content: t.a },
    ])),
    {
      role: "user",
      content: JSON.stringify({ instruccion: instruction, datosVerificados: facts }),
    },
  ];

  const response = await runtime.completeStructured({
    messages,
    schemaName: "vark_glm_reply",
    schema: replySchema,
    maxTokens: 320,
    temperature: 0.2,
  });

  const composed = cleanText((response.data as { message?: string } | undefined)?.message, 460);
  if (!composed || response.error) {
    return { message: reply.message };
  }

  const allowedTexts = [
    reply.message,
    ...(reply.metrics ?? []).map(m => m.value),
    ...(reply.rows ?? []).flatMap(r => [r.label, r.detail ?? ""]),
  ];
  if (!verifyGroundedCurrency(composed, allowedTexts)) {
    return { message: reply.message };
  }

  return {
    message: composed,
    telemetry: {
      ms: response.telemetry?.ms,
      cost: response.telemetry?.cost ?? null,
    },
  };
}

export function appendConversationTurns(slots: Slots, userText: string, assistantText: string, operation?: string): Slots {
  const entry: TurnMemory = {
    u: userText.trim().slice(0, 180),
    a: assistantText.trim().slice(0, 260),
    ...(operation ? { op: operation } : {}),
  };
  const nextTurns = [...(slots.turns ?? []), entry].slice(-6);
  let next: Slots = { ...slots, turns: nextTurns };
  while (Buffer.byteLength(JSON.stringify(next), "utf8") > 5200 && (next.turns?.length ?? 0) > 1) {
    next = { ...next, turns: next.turns!.slice(1) };
  }
  if (Buffer.byteLength(JSON.stringify(next), "utf8") > 5200) {
    const withoutTurns = { ...next };
    delete withoutTurns.turns;
    return withoutTurns;
  }
  return next;
}
