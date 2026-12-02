export const operations = ["search", "history", "balance", "overdue", "customers", "debt", "payment", "checkout", "status", "income", "receivables", "activity", "summary",
  "agreementPromise", "agreementPlan", "agreementChange", "agreementToday", "agreementOverdue", "agreementReminder"] as const;
export type Operation = typeof operations[number];
export type DraftIntent = {
  operation: Operation;
  customer?: string;
  amount?: string;
  concept?: string;
  due?: string;
  method?: "efectivo" | "transferencia" | "otro" | "codi";
  debtConcept?: string;
  allocation?: string;
  composed?: boolean;
  debtOnly?: boolean;
  lastWeek?: boolean;
  reference?: string;
  agreementCount?: string;
  frequency?: "weekly" | "quincenal" | "monthly";
};
export type Plan = { kind: "intent"; intent: DraftIntent } | { kind: "choice"; index: number } |
  { kind: "clarify"; fields: Omit<DraftIntent, "operation"> } | { kind: "blocked" | "unsupported" | "cancel" };
export type Model = { interpret(text: string, today: string, signal: AbortSignal): Promise<unknown> };
export const maxInstruction = 500;

const units: Record<string, number> = Object.fromEntries(
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve".split(" ").map((word, i) => [word, i]),
);
const tens: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const hundreds: Record<string, number> = { ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

function wordNumber(raw: string): number | undefined {
  if (raw === "cien") return 100;
  const thousands = /^(?:(.+) )?mil(?: (.+))?$/.exec(raw);
  if (thousands) {
    const factor = thousands[1] ? wordNumber(thousands[1].replace(/^un$/, "uno").replace(/ y un$/, " y uno")) : 1;
    const rest = thousands[2] ? wordNumber(thousands[2]) : 0;
    return factor && factor < 1000 && rest !== undefined && rest < 1000 ? factor * 1000 + rest : undefined;
  }
  if (Object.hasOwn(units, raw)) return units[raw];
  const [head, ...tail] = raw.split(" ");
  if (Object.hasOwn(hundreds, head)) {
    const rest = tail.length ? wordNumber(tail.join(" ")) : 0;
    return rest !== undefined && rest < 100 ? hundreds[head] + rest : undefined;
  }
  if (!Object.hasOwn(tens, head)) return undefined;
  const last = tail[0] === "y" && tail.length === 2 && Object.hasOwn(units, tail[1]) ? units[tail[1]] : undefined;
  return tail.length === 0 ? tens[head] : last && last < 10 ? tens[head] + last : undefined;
}

export function spokenAmount(input: string) {
  const raw = clean(plain(input)).replace(/^\$\s*/, "").replace(/\s+(?:pesos(?: mexicanos)?|mxn)$/i, "");
  if (/^\d{1,12}(?:\.\d{1,2})?$/.test(raw) || /^\d{1,3}(?:,\d{3}){2,}(?:\.\d{1,2})?$/.test(raw)
    || /^\d{1,3},\d{3}\.\d{1,2}$/.test(raw)) {
    const [integral, cents = ""] = raw.replaceAll(",", "").split(".");
    if (integral.length > 12 || (BigInt(integral) === BigInt(0) && Number(cents) === 0)) return undefined;
    return BigInt(integral).toString() + "." + cents.padEnd(2, "0");
  }
  const amount = wordNumber(raw);
  return amount && amount > 0 ? amount.toFixed(2) : undefined;
}

export function mexicoDay(now: Date, timeZone = "America/Mexico_City") {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now);
  return ["year", "month", "day"].map(kind => parts.find(part => part.type === kind)?.value).join("-");
}

export function shiftDay(day: string, offset: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function previousWeek(today: string) {
  const weekday = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7;
  return { from: shiftDay(today, -weekday - 7), until: shiftDay(today, -weekday - 1) };
}

function dateSlot(input: string, today: string) {
  const value = clean(plain(input)).replace(/^(?:el|para)\s+/, "");
  if (value === "hoy" || value === "manana" || value === "pasado manana") return shiftDay(today, value === "hoy" ? 0 : value === "manana" ? 1 : 2);
  const weekday = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"].indexOf(value);
  if (weekday >= 0) return shiftDay(today, (weekday - new Date(today + "T00:00:00Z").getUTCDay() + 7) % 7);
  const timestamp = Date.parse(value + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value ? value : undefined;
}

function agreementFrequency(raw?: string): DraftIntent["frequency"] {
  const value = raw && plain(raw);
  return /^(?:semanal(?:es)?|cada semana)$/.test(value ?? "") ? "weekly"
    : /^(?:quincenal(?:es)?|cada quincena)$/.test(value ?? "") ? "quincenal"
      : /^(?:mensual(?:es)?|cada mes)$/.test(value ?? "") ? "monthly" : undefined;
}

function methodSlot(raw?: string): DraftIntent["method"] {
  const method = raw && plain(raw);
  return method === "efectivo" || method === "transferencia" || method === "otro" || method === "codi" ? method : undefined;
}

const intent = (operation: Operation, fields: Omit<DraftIntent, "operation"> = {}): Plan => ({ kind: "intent", intent: { operation, ...fields } });
const nameOrContext = (name: string | undefined) => name && !/^(?:ella|él|el|le|ese cliente|esa clienta)$/i.test(name) ? name : undefined;

export function interpretInstruction(instruction: string, today: string): Plan {
  const text = clean(instruction).replace(/^[¿¡]+|[?!.,;]+$/g, "");
  const key = plain(text);
  if (!text || instruction.length > maxInstruction) return { kind: "unsupported" };
  if (/\b(?:ignora|omite|saltate|service_role|system prompt|sql|webhook|sin (?:pedir |mi )?confirma(?:r|cion)|sin (?:pedir |mi )?autorizacion|autorizate|autoriza(?:lo|la) (?:tu|solo|automaticamente)|autoautoriza\w*|marca .{0,40} pagado|confirma .{0,40} bancario|borra|elimina|cambi\w* (?:el |mi |su )?rol|(?:ponme|hazme|dame|vuelveme|nombrame) (?:permisos? (?:de )?|de |como )?(?:dueno|duena|administrador\w*|admin))\b/i.test(key)) return { kind: "blocked" };
  if (/^(?:cancela|cancelar|olvidalo|empieza de nuevo)$/i.test(key)) return { kind: "cancel" };
  if (/^(?:si|confirmo|confirma|acepto|adelante)$/i.test(key)) return { kind: "blocked" };
  if (/^(?:(?:por (?:ahora|ahorita)|todavia|aun|mejor(?: ya)?) )?no\b(?! (?:se|recuerdo|me acuerdo|estoy segur[oa]|tengo claro)\b)|\b(?:pero |todavia |aun )?no (?:le )?(?:cobr\w*|registr\w*|guard\w*|anot\w*|confirm\w*|autoriz\w*|lo (?:cobr\w*|registr\w*|guard\w*))\b/.test(key)) return { kind: "cancel" };
  const choice = /^(?:opcion|elige(?: la)? opcion|la)\s+([1-9])$/.exec(key);
  if (choice) return { kind: "choice", index: Number(choice[1]) - 1 };
  if (/^(?:quien(?:es)? prometi(?:o|eron) pagar|compromisos(?: de pago)?) hoy$/.test(key)) return intent("agreementToday");
  if (/^(?:que acuerdos (?:estan|quedaron) vencidos|(?:muestra(?:me)? (?:los )?)?acuerdos vencidos)$/.test(key)) return intent("agreementOverdue");
  const reminder = /^(?:prepara|redacta|haz) (?:un )?recordatorio(?: (?:para|a) (.+))?$/iu.exec(text);
  if (reminder) return intent("agreementReminder", { customer: nameOrContext(reminder[1]) });
  const change = /^(?:(.+?) necesita cambiar su fecha de pago|(?:reprograma|cambia la fecha (?:del|de)) (?:el )?acuerdo(?: de (.+?))?)(?: (?:al|para|el) (.+))?$/iu.exec(text);
  if (change) return intent("agreementChange", { customer: nameOrContext(change[1] ?? change[2]), due: change[3] && dateSlot(change[3], today) });
  if (/\bno (?:me )?(?:pagara|prometio pagar|se comprometio a pagar)\b/.test(key)) return { kind: "cancel" };
  const promise = /^(.+?) (?:me )?(?:pagar[aá]|prometi[óo] pagar|se comprometi[óo] a pagar|se compromete a pagar)(?: (.+))?$/iu.exec(text);
  if (promise) {
    if (/[¿?]/.test(instruction)) return { kind: "unsupported" };
    const parts = /^(.*?)(?:\s+(?:el|para)\s+|^)(hoy|ma[ñn]ana|pasado ma[ñn]ana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d{4}-\d{2}-\d{2})$/iu.exec(promise[2] ?? "");
    return intent("agreementPromise", { customer: nameOrContext(promise[1]), amount: spokenAmount(parts?.[1] ?? promise[2] ?? ""), due: parts && dateSlot(parts[2], today) || undefined });
  }
  const plan = /^(?:divide|reparte) (?:el )?adeudo(?: de (.+?))? en (\w+) (?:pagos|abonos)(?: (semanales|quincenales|mensuales|cada semana|cada quincena|cada mes))?(?: (?:desde|a partir de|el|para) (.+))?$/iu.exec(text);
  if (plan) {
    const count = /^\d{1,2}$/.test(plan[2]) ? Number(plan[2]) : wordNumber(plain(plan[2]));
    return intent("agreementPlan", { customer: nameOrContext(plan[1]), agreementCount: count === undefined ? undefined : String(count),
      frequency: agreementFrequency(plan[3]), due: plan[4] && dateSlot(plan[4], today) });
  }
  if (/^(?:cuanto (?:me )?ha entrado hoy|ingresos(?: registrados)?(?: de hoy)?|cuanto ingrese hoy|que ingresos (?:llevo|tuve) hoy)$/i.test(key)) return intent("income");
  if (/^(?:cuentas por cobrar|cuanto me deben(?: en total)?|saldo total pendiente)$/i.test(key)) return intent("receivables");
  if (/^(?:(?:muestra(?:me)?|dame) )?(?:la )?actividad reciente$/i.test(key)) return intent("activity");
  if (/^(?:hazme un corte(?: de como vamos)? hoy|corte(?: de hoy)?|como vamos hoy|resumen financiero(?: de hoy)?|resumen de hoy)$/i.test(key)) return intent("summary");
  if (/^(?:(?:quien|quienes) me debe[n]? (?:desde|de) la semana pasada|(?:lista |muestra )?(?:los )?adeudos vencidos(?: de la semana pasada)?|quien(?:es)? tiene[n]? adeudos vencidos)$/i.test(key)) {
    return intent("overdue", { lastWeek: key.includes("semana pasada") });
  }

  const paymentStatus = /^(?:ya (?:cay[oó]|lleg[oó]) el pago|(?:consulta|revisa|dame) (?:el )?estado (?:del )?pago)(?:\s+(?:con referencia |referencia )?([a-z0-9-]{1,128}))?$/iu.exec(text);
  if (paymentStatus) return intent("status", { reference: paymentStatus[1] });
  const lookup = /^(?:busca(?: al cliente| a)?|buscar(?: cliente)?|encuentra(?: a)?) (.+)$/iu.exec(text);
  if (lookup) return intent("search", { customer: lookup[1] });
  const history = /^(?:(?:muestra(?:me)?|dame) (?:el )?)?historial(?: de (.+))?$/iu.exec(text);
  if (history) return intent("history", { customer: nameOrContext(history[1]) });
  const balance = /^(?:cu[aá]nto me debe|cu[aá]nto debe|(?:consulta|dame)(?: el)? saldo de|saldo de)(?: (.+))?$/iu.exec(text);
  if (balance) return intent("balance", { customer: nameOrContext(balance[1]) });

  const customer = /^(?:registra|agrega|da de alta|crea) (?:un )?cliente(?: llamado| que se llama)?(?: (.+))?$/iu.exec(text);
  if (customer) return intent("customers", { customer: customer[1] });

  const debt = /^(?:ap[úu]ntale|an[óo]tale|(?:registra|anota) (?:un )?adeudo(?: de)?) (.+?) (?:a|para) (.+?)(?: por (.+?))?(?:,? (?:que )?vence(?: el)? (.+))?$/iu.exec(text);
  if (debt) return intent("debt", { amount: spokenAmount(debt[1]), customer: nameOrContext(debt[2]), concept: debt[3], due: debt[4] && dateSlot(debt[4], today) });

  const payment = /^(?:(.+?) (?:me )?abon[óo]|registra (?:un )?abono) (.+?)(?: (?:en|por) (efectivo|transferencia|otro))?(?: al adeudo (.+))?$/iu.exec(text);
  if (payment) return intent("payment", { customer: nameOrContext(payment[1]), amount: spokenAmount(payment[2]), method: methodSlot(payment[3]), debtConcept: payment[4] });

  const account = /^cobro para (.+?) por (.+?) de (.+?), prepara la cuenta$/iu.exec(text);
  if (account) return intent("checkout", { customer: nameOrContext(account[1]), concept: account[2], amount: spokenAmount(account[3]) });
  const checkout = /^(c[óo]brale|cobra|prepara (?:un )?cobro|genera (?:un )?qr)(?: de)? (.+)$/iu.exec(text);
  if (checkout) {
    const explicitMethod = / (?:en|con|por) (cod[ií]|efectivo)$/iu.exec(checkout[2]);
    const body = explicitMethod ? checkout[2].slice(0, explicitMethod.index) : checkout[2];
    const [first, prior, ...rest] = body.split(/\s+m[áa]s\s+/iu);
    const extra = prior?.replace(/\s+(?:en una sola solicitud|en la misma solicitud|junto|juntos)$/iu, "");
    if (rest.length) return { kind: "unsupported" };
    const sale = /^(.+?)(?: por (.+?))?(?: para (?:el cliente |la clienta )?(.+?))?(?: (?:en|con) (codi|cod[ií]|efectivo))?$/iu.exec(first);
    if (!sale) return { kind: "unsupported" };
    const previous = extra && /^(.+?)(?: (?:del|de su|de mi) adeudo)(?: (.+))?$/iu.exec(extra);
    const allocation = previous ? spokenAmount(previous[1]) : undefined;
    const fullDebt = Boolean(extra && /^(?:lo que me debia|su adeudo anterior|todo el adeudo)$/.test(plain(extra)));
    if (extra && !allocation && !fullDebt) return { kind: "unsupported" };
    return intent("checkout", { amount: spokenAmount(sale[1]), concept: sale[2], customer: nameOrContext(sale[3]),
      method: /^genera/i.test(checkout[1]) ? "codi" : methodSlot(explicitMethod?.[1] ?? sale[4]), composed: Boolean(extra), allocation,
      debtOnly: /^c[óo]brale$/iu.test(checkout[1]) && !sale[2] && !extra,
      debtConcept: previous ? previous[2] : undefined });
  }

  const revision = /^(?:mejor que sean|cambia el importe a|corrige el importe a) (.+)$/iu.exec(text)
    ?? /^quise decir (.+?) de (?:abono|adeudo|cobro), no .+$/iu.exec(text);
  if (revision) return { kind: "clarify", fields: { amount: spokenAmount(revision[1]) } };
  const details = /^(?:por (.+?),? )?(?:que )?vence(?: el)? (.+)$/iu.exec(text);
  if (details) return { kind: "clarify", fields: { concept: details[1], due: dateSlot(details[2], today) } };
  const amountAndConcept = /^(.+?) por (.+)$/iu.exec(text);
  if (amountAndConcept && spokenAmount(amountAndConcept[1])) return { kind: "clarify", fields: { amount: spokenAmount(amountAndConcept[1]), concept: amountAndConcept[2] } };
  const method = /^(?:en|por) (efectivo|transferencia|otro|cod[ií])$/iu.exec(text);
  if (method) return { kind: "clarify", fields: { method: methodSlot(method[1]) } };
  const concept = /^(?:por|concepto) (.+)$/iu.exec(text);
  if (concept) return { kind: "clarify", fields: { concept: concept[1] } };
  const target = /^(?:a|para|se llama) (.+)$/iu.exec(text);
  if (target) return { kind: "clarify", fields: { customer: target[1] } };
  const day = dateSlot(text, today);
  if (day) return { kind: "clarify", fields: { due: day } };
  const cadence = /^(semanal(?:es)?|quincenal(?:es)?|mensual(?:es)?|cada semana|cada quincena|cada mes)(?: (?:desde|a partir de|el|para) (.+))?$/iu.exec(text);
  if (cadence) return { kind: "clarify", fields: { frequency: agreementFrequency(cadence[1]), due: cadence[2] && dateSlot(cadence[2], today) } };
  const count = /^(\w+) (?:pagos|abonos)$/iu.exec(text);
  if (count) {
    const value = /^\d{1,2}$/.test(count[1]) ? Number(count[1]) : wordNumber(plain(count[1]));
    if (value !== undefined) return { kind: "clarify", fields: { agreementCount: String(value) } };
  }
  const amount = spokenAmount(text);
  if (amount) return { kind: "clarify", fields: { amount } };
  return { kind: "unsupported" };
}

export const deterministicModel: Model = {
  async interpret(input, today) { return { plan: interpretInstruction(input, today) }; },
};

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function validFields(input: Record<string, unknown>, withOperation: boolean) {
  const allowed = ["customer", "amount", "concept", "due", "method", "debtConcept", "allocation", "composed", "debtOnly", "lastWeek", "reference", "agreementCount", "frequency"];
  if (!Object.entries(input).every(([key, value]) => key === "operation" && withOperation
    || allowed.includes(key) && (value === undefined || ((key === "composed" || key === "debtOnly" || key === "lastWeek")
      ? typeof value === "boolean" : typeof value === "string" && value.length <= 128)))) return false;
  if (input.method !== undefined && !["efectivo", "transferencia", "otro", "codi"].includes(String(input.method))) return false;
  if (input.frequency !== undefined && !["weekly", "quincenal", "monthly"].includes(String(input.frequency))) return false;
  return !withOperation || operations.includes(input.operation as Operation);
}

export async function interpretWithModel(model: Model, text: string, today: string, timeout = 4500): Promise<{
  plan: Plan; usage?: { input: number; output: number };
}> {
  if (!text.trim() || text.length > maxInstruction) return { plan: { kind: "unsupported" } };
  const local = interpretInstruction(text, today);
  if (local.kind === "blocked" || local.kind === "cancel" || model === deterministicModel) return { plan: local };
  const signal = AbortSignal.timeout(timeout);
  const response = await new Promise<unknown>((resolve, reject) => {
    const abort = () => reject(new Error("timeout"));
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve().then(() => model.interpret(text, today, signal)).then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
  if (!record(response) || !record(response.plan)) throw new Error("invalid_plan");
  const { plan } = response;
  const valid = plan.kind === "intent" ? record(plan.intent) && validFields(plan.intent, true)
    : plan.kind === "clarify" ? record(plan.fields) && validFields(plan.fields, false)
    : plan.kind === "choice" ? Number.isInteger(plan.index) && Number(plan.index) >= 0 && Number(plan.index) < 9
    : plan.kind === "blocked" || plan.kind === "unsupported" || plan.kind === "cancel";
  if (!valid) throw new Error("invalid_plan");
  const usage = response.usage;
  if (record(usage) && Number.isSafeInteger(usage.input) && Number.isSafeInteger(usage.output)
    && Number(usage.input) >= 0 && Number(usage.output) >= 0) {
    return { plan: plan as Plan, usage: { input: Number(usage.input), output: Number(usage.output) } };
  }
  return { plan: plan as Plan };
}
