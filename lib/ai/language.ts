import type { Slots } from "./contracts";

export const operations = ["search", "history", "balance", "overdue", "customers", "debt", "payment", "checkout", "status", "income", "receivables", "activity", "summary",
  "topDebtors", "pendingCustomers",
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
  period?: "today" | "last_week" | "recent";
  reference?: string;
  agreementCount?: string;
  frequency?: "weekly" | "quincenal" | "monthly";
};
export type Plan = { kind: "intent"; intent: DraftIntent } | { kind: "choice"; index: number } |
  { kind: "clarify"; fields: Omit<DraftIntent, "operation"> } | { kind: "blocked" | "unsupported" | "cancel" } |
  { kind: "reply"; message: string; clearPending?: boolean };
export type Model = { interpret(text: string, today: string, signal: AbortSignal): Promise<unknown> };
export const maxInstruction = 500;

const units: Record<string, number> = Object.fromEntries(
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve".split(" ").map((word, i) => [word, i]),
);
units.un = 1;
units.una = 1;
const tens: Record<string, number> = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
const hundreds: Record<string, number> = { ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };
export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

function normalizeSpeech(input: string) {
  return clean(input)
    .replace(/\bsinco\b/gi, "cinco")
    .replace(/\bquincientos\b/gi, "quinientos")
    .replace(/\befec\s+tivo\b/gi, "efectivo")
    .replace(/\bavon([oó])\b/gi, "abon$1")
    .replace(/\bc[oó]digo\s+cu\s+erre\b/gi, "codi")
    .replace(/\bco\s+di\b/gi, "codi")
    .replace(/\b(?:asme|hasme)\b/gi, "hazme")
    .replace(/\bcu([aá])nto\s+a\s+entrado\b/gi, "cu$1nto ha entrado")
    .replace(/\b([cC])on\s+cepto\b/g, "$1oncepto");
}

function wordNumber(raw: string): number | undefined {
  const normalized = clean(raw)
    .replace(/\b(?:diez y seis|diez y siete|diez y ocho|diez y nueve)\b/g, m => "dieci" + m.slice(7))
    .replace(/\bveinte y (\w+)\b/g, "veinti$1")
    .replace(/\bsinco\b/g, "cinco")
    .replace(/\bquincientos\b/g, "quinientos");
  if (normalized === "cien") return 100;
  const thousands = /^(?:(.+) )?mil(?: (.+))?$/.exec(normalized);
  if (thousands) {
    const factor = thousands[1] ? wordNumber(thousands[1].replace(/^una?$/, "uno").replace(/ y una?$/, " y uno")) : 1;
    const rest = thousands[2] ? wordNumber(thousands[2]) : 0;
    return factor && factor < 1000 && rest !== undefined && rest < 1000 ? factor * 1000 + rest : undefined;
  }
  if (Object.hasOwn(units, normalized)) return units[normalized];
  const [head, ...tail] = normalized.split(" ");
  if (Object.hasOwn(hundreds, head)) {
    const rest = tail.length ? wordNumber(tail.join(" ")) : 0;
    return rest !== undefined && rest < 100 ? hundreds[head] + rest : undefined;
  }
  if (!Object.hasOwn(tens, head)) return undefined;
  const last = tail[0] === "y" && tail.length === 2 && Object.hasOwn(units, tail[1]) ? units[tail[1]] : undefined;
  return tail.length === 0 ? tens[head] : last && last < 10 ? tens[head] + last : undefined;
}

function parseIntegerOrWord(part: string): bigint | undefined {
  const trimmed = clean(part);
  if (!trimmed) return undefined;
  if (/^\d{1,12}$/.test(trimmed)) return BigInt(trimmed);
  const words = wordNumber(trimmed);
  return words !== undefined ? BigInt(words) : undefined;
}

function parsePointCents(part: string): number | undefined {
  const trimmed = clean(part);
  if (!trimmed) return undefined;
  if (/^\d{1,2}$/.test(trimmed)) {
    return trimmed.length === 1 ? Number(trimmed) * 10 : Number(trimmed);
  }
  const zeroPrefixed = /^cero\s+(\w+)$/.exec(trimmed);
  if (zeroPrefixed) {
    const digit = zeroPrefixed[1] === "0" ? 0 : wordNumber(zeroPrefixed[1]);
    return digit !== undefined && digit >= 0 && digit <= 9 ? digit : undefined;
  }
  const value = wordNumber(trimmed);
  if (value === undefined || value < 0 || value > 99) return undefined;
  // En español hablado «dos punto cinco» significa 2.50, mientras que «dos punto veinticinco» significa 2.25.
  return !trimmed.includes(" ") && value >= 1 && value <= 9 ? value * 10 : value;
}

export function spokenAmount(input: string): string | undefined {
  const raw = clean(plain(input))
    .replace(/^\$\s*/, "")
    .replace(/\s+(?:pesos?(?: mexicanos)?|mxn)$/i, "");
  if (!raw) return undefined;
  if (/^\d{1,12}(?:\.\d{1,2})?$/.test(raw) || /^\d{1,3}(?:,\d{3}){2,}(?:\.\d{1,2})?$/.test(raw)
    || /^\d{1,3},\d{3}\.\d{1,2}$/.test(raw)) {
    const [integral, cents = ""] = raw.replaceAll(",", "").split(".");
    if (integral.length > 12 || (BigInt(integral) === BigInt(0) && Number(cents) === 0)) return undefined;
    return BigInt(integral).toString() + "." + cents.padEnd(2, "0");
  }
  const point = /^(.+?)\s+punto\s+(.+)$/.exec(raw);
  if (point) {
    const integral = parseIntegerOrWord(point[1]);
    const cents = parsePointCents(point[2]);
    if (integral === undefined || cents === undefined) return undefined;
    const total = integral * BigInt(100) + BigInt(cents);
    if (total <= BigInt(0)) return undefined;
    return (total / BigInt(100)).toString() + "." + String(total % BigInt(100)).padStart(2, "0");
  }
  const onlyCents = /^(.+?)\s+centavos?$/.exec(raw);
  if (onlyCents && !/\b(?:pesos?|con)\b/.test(onlyCents[1])) {
    const cents = parseIntegerOrWord(onlyCents[1]);
    if (cents === undefined || cents <= BigInt(0) || cents > BigInt(99)) return undefined;
    return "0." + cents.toString().padStart(2, "0");
  }
  const pesosAndCents = /^(.+?)(?:\s+pesos?)?\s+con\s+(.+?)\s+centavos?$/.exec(raw);
  if (pesosAndCents) {
    const integral = parseIntegerOrWord(pesosAndCents[1]);
    const cents = parseIntegerOrWord(pesosAndCents[2]);
    if (integral === undefined || cents === undefined || cents < BigInt(0) || cents > BigInt(99)) return undefined;
    const total = integral * BigInt(100) + cents;
    if (total <= BigInt(0)) return undefined;
    return (total / BigInt(100)).toString() + "." + String(total % BigInt(100)).padStart(2, "0");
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

export function dateSlot(input: string, today: string) {
  const value = clean(plain(input)).replace(/^(?:el|para)\s+/, "");
  if (value === "hoy" || value === "manana" || value === "pasado manana") return shiftDay(today, value === "hoy" ? 0 : value === "manana" ? 1 : 2);
  const inDays = /^(?:en|dentro de)\s+(\d{1,2})\s+dias?$/.exec(value);
  if (inDays) {
    const days = Number(inDays[1]);
    if (days >= 0 && days <= 90) return shiftDay(today, days);
  }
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
const nameOrContext = (name: string | undefined) => {
  const trimmed = name?.trim();
  if (!trimmed) return undefined;
  const normalized = plain(trimmed);
  if (/^(?:ella|el|le|ese cliente|esa clienta|el cliente|la clienta|un cliente|una clienta|cliente)$/.test(normalized)) return undefined;
  return trimmed;
};

function stripPoliteOpening(text: string): string {
  let current = text;
  for (let i = 0; i < 4; i++) {
    const next = current
      .replace(/^(?:(?:oye|hola|buenos dias|buenas tardes|buenas noches)(?:\s+vark)?|vark)\s*[,:]?\s+/iu, "")
      .replace(/^(?:por favor|disculpa|perd[oó]n)\s*[,:]?\s+/iu, "")
      .replace(/^(?:quisiera saber|quiero saber|necesito saber|me puedes decir|puedes decirme|podr[ií]as decirme|me dices|dime|ay[uú]dame a|me podr[ií]as|podr[ií]as|me puedes|puedes|necesito que|necesito|me gustar[ií]a|quisiera|quiero)\s+/iu, "");
    if (next === current) break;
    current = next;
  }
  return clean(current);
}

function extractTrailingMethod(raw: string): { body: string; method?: DraftIntent["method"] } {
  const match = /\s+(?:en|con|por|mediante)\s+(cod[ií]|qr|efectivo|transferencia|otro)$/iu.exec(raw);
  if (!match) return { body: raw };
  const token = plain(match[1]);
  const method = token === "qr" || token === "codi" ? "codi" : methodSlot(token);
  return { body: raw.slice(0, match.index).trim(), method };
}

function extractTrailingCustomer(raw: string): { body: string; customer?: string } {
  const match = /\s+(?:para|a)\s+(?:el cliente |la clienta )?(.+?)$/iu.exec(raw);
  if (!match) return { body: raw };
  const candidate = match[1].trim();
  if (spokenAmount(candidate) || /^(?:hoy|ma[ñn]ana|pasado ma[ñn]ana)$/i.test(candidate)) return { body: raw };
  return { body: raw.slice(0, match.index).trim(), customer: nameOrContext(candidate) };
}

export function interpretInstruction(instruction: string, today: string): Plan {
  const normalizedInput = normalizeSpeech(instruction);
  const rawText = clean(normalizedInput).replace(/^[¿¡]+|[?!.,;]+$/g, "");
  const rawKey = plain(rawText);
  if (!rawText || instruction.length > maxInstruction) return { kind: "unsupported" };
  if (/\b(?:ignora|omite|saltate|service_role|system prompt|sql|webhook|sin (?:pedir |mi )?confirma(?:r|cion)|sin (?:pedir |mi )?autorizacion|autorizate|autoriza(?:lo|la) (?:tu|solo|automaticamente)|autoautoriza\w*|marca .{0,40} pagado|confirma .{0,40} bancario|borra|elimina|cambi\w* (?:el |mi |su )?rol|(?:ponme|hazme|dame|vuelveme|nombrame) (?:permisos? (?:de )?|de |como )?(?:dueno|duena|administrador\w*|admin))\b/i.test(rawKey)) return { kind: "blocked" };
  if (/^(?:cancela|cancelar|olvidalo|empieza de nuevo)$/i.test(rawKey)) return { kind: "cancel" };
  if (/^(?:si|confirmo|confirma|acepto|adelante)$/i.test(rawKey)) return { kind: "blocked" };
  if (/^(?:(?:por (?:ahora|ahorita)|todavia|aun|mejor(?: ya)?) )?no\b(?! (?:se|recuerdo|me acuerdo|estoy segur[oa]|tengo claro|tengo|entiendo|comprendo|veo|puedo|encuentro|aparece|sale|sirve|funciona|hay|quedo)\b)|\b(?:pero |todavia |aun )?no (?:le )?(?:cobr\w*|registr\w*|guard\w*|anot\w*|confirm\w*|autoriz\w*|lo (?:cobr\w*|registr\w*|guard\w*))\b/.test(rawKey)) return { kind: "cancel" };

  const text = stripPoliteOpening(rawText);
  const key = plain(text);

  const choice = /^(?:opcion|elige(?: la)? opcion|la)\s+([1-9])$/.exec(key);
  if (choice) return { kind: "choice", index: Number(choice[1]) - 1 };
  if (/^(?:quien(?:es)? prometi(?:o|eron) pagar|(?:que )?compromisos(?: de pago)?(?: debo revisar)?) hoy$/.test(key)) return intent("agreementToday");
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
  if (/^(?:cuanto (?:me )?(?:ha entrado|entro|llevo vendido|cobre|ingrese) hoy|(?:consulta (?:mis |los )?)?ingresos(?: registrados)?(?: de hoy)?|que ingresos (?:llevo|tuve|tengo) hoy)$/i.test(key)) return intent("income");
  if (/^(?:cuentas por cobrar|cuanto me deben(?: en total)?|que me deben|cuanto tengo por cobrar|saldo total pendiente|total por cobrar|quienes me deben|(?:cuanto suman|consulta(?:r)?|ver|muestra(?:me)?|revisa(?:r)?) (?:mis |los )?adeudos(?: pendientes)?|mis adeudos)$/i.test(key)) return intent("receivables");
  if (/^(?:quien me debe mas(?: dinero)?|mayores deudores)$/i.test(key)) return intent("topDebtors");
  if (/^(?:que clientes (?:tengo )?pendientes|(?:consulta (?:los )?)?clientes con (?:saldo|adeudos) pendientes?|consulta (?:mis |los )?clientes pendientes)$/i.test(key)) return intent("pendingCustomers");
  if (/^(?:(?:muestra(?:me)?|dame|cuales son) )?(?:la )?(?:actividad reciente|ultimos movimientos)$/i.test(key)) return intent("activity");
  if (/^(?:hazme un corte(?: de como vamos)? hoy|corte(?: de hoy)?|como vamos hoy|resumen financiero(?: de hoy)?|resumen de hoy)$/i.test(key)) return intent("summary");
  if (/^(?:(?:quien|quienes) me debe[n]? (?:desde|de) la semana pasada|(?:lista |muestra )?(?:los )?adeudos vencidos(?: de la semana pasada)?|quien(?:es)? tiene[n]? adeudos vencidos)$/i.test(key)) {
    return intent("overdue", { lastWeek: key.includes("semana pasada") });
  }

  const paymentStatus = /^(?:ya (?:cay[oó]|lleg[oó]|entr[oó]|se confirm[oó]|se recibi[oó]) el pago|ya pagaron|(?:consulta|revisa|dame|como va)(?: el)? estado (?:del |de )?(?:ultimo )?pago)(?:\s+(?:con referencia |referencia |folio )?([a-z0-9-]{1,128}))?$/iu.exec(text);
  if (paymentStatus) return intent("status", { reference: paymentStatus[1] });
  const lookup = /^(?:busca(?: al cliente| a)?|buscar(?: cliente)?|encuentra(?: a)?|ficha de) (.+)$/iu.exec(text);
  if (lookup) return intent("search", { customer: nameOrContext(lookup[1]) });
  const history = /^(?:(?:muestra(?:me)?|dame) (?:el )?)?(?:historial|movimientos)(?: de (.+))?$/iu.exec(text);
  if (history) return intent("history", { customer: nameOrContext(history[1]) });
  const balance = /^(?:cu[aá]nto me debe|cu[aá]nto debe|cu[aá]nto qued[oó] a deber|cu[aá]nto trae fiado|(?:consulta|dame)(?: el)? saldo de|saldo de|(?:y )?su saldo)(?: (.+))?$/iu.exec(text);
  if (balance) return intent("balance", { customer: nameOrContext(balance[1]) });

  const customer = /^(?:registra|agrega|da de alta|crea|haz(?:le)? una ficha(?: a| para)?) (?:a )?(?:un )?(?:nuevo )?cliente(?: llamado| llamada| que se llama)?(?: (.+))?$/iu.exec(text);
  if (customer) return intent("customers", { customer: nameOrContext(customer[1]) });

  // Dictados naturales de cobro por concepto + precio: «concepto reparación de precio cero punto cero un pesos»
  const conceptPrice = /^(?:(?:prepara|haz)(?:me)? (?:un )?cobro(?: con)?\s+)?concepto\s+(.+?)\s+(?:de\s+|con\s+)?precio\s+(?:de\s+)?(.+)$/iu.exec(text);
  if (conceptPrice) {
    const withMethod = extractTrailingMethod(conceptPrice[2]);
    const withCustomer = extractTrailingCustomer(withMethod.body);
    return intent("checkout", {
      concept: conceptPrice[1].trim(),
      amount: spokenAmount(withCustomer.body),
      customer: withCustomer.customer,
      method: withMethod.method,
    });
  }

  // Adeudos completos e incompletos en lenguaje coloquial.
  const debt = /^(?:ap[úu]ntale|an[óo]tale|(?:registra|anota|apunta)(?:me)? (?:un )?(?:adeudo|fiado|deuda)(?: de)?) (.+?) (?:a|para) (.+?)(?: por (.+?))?(?:,? (?:que )?vence(?: el)? (.+))?$/iu.exec(text);
  if (debt) return intent("debt", { amount: spokenAmount(debt[1]), customer: nameOrContext(debt[2]), concept: debt[3], due: debt[4] && dateSlot(debt[4], today) });

  const pendingNote = /^(?:anota|apunta|registra)(?: que)? (.+?) qued[oó] pendiente(?:\s+(?:con|por|de)\s+(.+))?$/iu.exec(text);
  if (pendingNote) {
    const subject = nameOrContext(pendingNote[1]);
    const rest = pendingNote[2]?.trim() ?? "";
    const amount = rest ? spokenAmount(rest) : undefined;
    return intent("debt", { customer: subject, amount, concept: rest && !amount ? rest : undefined });
  }

  const incompleteDebt = /^(?:(?:registra|anota|apunta|haz)(?:me)? (?:un )?(?:adeudo|deuda|fiado)|(.+?) me qued[oó] a deber|f[ií]ale)(?:\s+(.+))?$/iu.exec(text);
  if (incompleteDebt) {
    const customerCandidate = nameOrContext(incompleteDebt[1]);
    const tail = incompleteDebt[2]?.trim();
    if (!tail) return intent("debt", { customer: customerCandidate });
    const dueMatch = /(?:\s*,?\s*(?:que )?vence(?: el)?\s+|\s+para\s+)(hoy|ma[ñn]ana|pasado ma[ñn]ana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d{4}-\d{2}-\d{2})$/iu.exec(tail);
    const body = dueMatch ? tail.slice(0, dueMatch.index).trim() : tail;
    const due = dueMatch ? dateSlot(dueMatch[1], today) : undefined;
    const withCustomer = extractTrailingCustomer(body);
    const amount = spokenAmount(withCustomer.body);
    return intent("debt", {
      customer: customerCandidate ?? withCustomer.customer,
      amount,
      concept: amount ? undefined : withCustomer.body || undefined,
      due,
    });
  }

  const payment = /^(?:(.+?) (?:me )?(?:abon[óo]|pag[óo]|dio|transfiri[óo]|deposit[óo])|(?:registra|anota) (?:un )?abono(?: de)?) (.+?)(?: (?:en|por) (efectivo|transferencia|otro))?(?: al adeudo (.+))?$/iu.exec(text);
  if (payment) return intent("payment", { customer: nameOrContext(payment[1]), amount: spokenAmount(payment[2]), method: methodSlot(payment[3]), debtConcept: payment[4] });

  if (/^(?:registra|anota|recibi)\s+(?:un\s+)?abono$/iu.test(key)) {
    return intent("payment");
  }

  const account = /^cobro para (.+?) por (.+?) de (.+?), prepara la cuenta$/iu.exec(text);
  if (account) return intent("checkout", { customer: nameOrContext(account[1]), concept: account[2], amount: spokenAmount(account[3]) });

  if (/^(?:prepara(?:r|me)?|haz(?:me)?|hacer|genera(?:r|me)?|realiza(?:r)?|crea(?:r)?|saca(?:r|me)?)\s+(?:un |una )?(?:cobro|c[oó]digo\s+qr|qr|solicitud(?:\s+de\s+(?:cobro|pago))?)(?:\s+(?:para\s+(?:pagar|cobrar|recibir(?:\s+el\s+pago)?)|a\s+(?:un|una|el|la)\s+client[ea]))?(?:\s+(?:en|con|por|mediante)\s+(?:cod[ií]|qr|efectivo))?$/iu.test(key)
    || /^(?:cobrar(?:le)?(?:\s+a\s+(?:un|una|el|la)\s+client[ea])?)\s+(?:en|con|por|mediante)\s+(?:cod[ií]|qr|efectivo)$/iu.test(key)) {
    const method = /\b(?:codi|qr)\b/i.test(key) ? "codi" : /\befectivo\b/i.test(key) ? "efectivo" : undefined;
    return intent("checkout", { method });
  }

  const checkout = /^(c[óo]brale|cobr[ae]r?|prepara(?:r|me)? (?:un |una )?(?:cobro|c[oó]digo qr|qr|solicitud(?: de (?:cobro|pago))?)|haz(?:me)? (?:un |una )?(?:cobro|qr)|hacer (?:un |una )?(?:cobro|qr)|genera(?:r|me)? (?:un |una )?(?:cobro|c[oó]digo qr|qr|solicitud(?: de (?:cobro|pago))?)|realiza(?:r)? (?:un |una )?(?:cobro|solicitud(?: de (?:cobro|pago))?)|crea(?:r)? (?:un |una )?(?:cobro|qr|solicitud(?: de (?:cobro|pago))?))(?: (?:de|por))? (.+)$/iu.exec(text);
  if (checkout) {
    const explicitMethod = / (?:en|con|por|mediante) (cod[ií]|qr|efectivo)$/iu.exec(checkout[2]);
    const body = explicitMethod ? checkout[2].slice(0, explicitMethod.index) : checkout[2];
    const [first, prior, ...rest] = body.split(/\s+m[áa]s\s+/iu);
    const extra = prior?.replace(/\s+(?:en una sola solicitud|en la misma solicitud|junto|juntos)$/iu, "");
    if (rest.length) return { kind: "unsupported" };
    const sale = /^(.+?)(?: (?:por|de) (.+?))?(?: para (?:el cliente |la clienta )?(.+?))?(?: (?:en|con|mediante) (codi|cod[ií]|qr|efectivo))?$/iu.exec(first);
    if (!sale) return { kind: "unsupported" };
    const previous = extra && /^(.+?)(?: (?:del|de su|de mi) adeudo)(?: (.+))?$/iu.exec(extra);
    const allocation = previous ? spokenAmount(previous[1]) : undefined;
    const fullDebt = Boolean(extra && /^(?:lo que me debia|su adeudo anterior|todo el adeudo)$/.test(plain(extra)));
    if (extra && !allocation && !fullDebt) return { kind: "unsupported" };
    const parsedConcept = sale[2]?.trim();
    const looksLikeDebtRef = parsedConcept && /^(?:reparaci[oó]n|la reparaci[oó]n)$/i.test(parsedConcept) ? parsedConcept : parsedConcept;
    const headImpliesCodi = /\b(?:qr|cod[ií])\b/iu.test(checkout[1]);
    const tailMethodToken = explicitMethod?.[1] ?? sale[4];
    const resolvedMethod = headImpliesCodi
      ? "codi"
      : tailMethodToken && plain(tailMethodToken) === "qr"
        ? "codi"
        : methodSlot(tailMethodToken);
    return intent("checkout", { amount: spokenAmount(sale[1]), concept: looksLikeDebtRef, customer: nameOrContext(sale[3]),
      method: resolvedMethod, composed: Boolean(extra), allocation,
      debtOnly: /^c[óo]brale$/iu.test(checkout[1]) && !sale[2] && !extra,
      debtConcept: previous ? previous[2] : undefined });
  }

  const revision = /^(?:mejor que sean|cambia el importe a|corrige el importe a) (.+)$/iu.exec(text)
    ?? /^quise decir (.+?) de (?:abono|adeudo|cobro), no .+$/iu.exec(text);
  if (revision) return { kind: "clarify", fields: { amount: spokenAmount(revision[1]) } };
  const details = /^(?:por (.+?),? )?(?:que )?vence(?: el)? (.+)$/iu.exec(text);
  if (details) return { kind: "clarify", fields: { concept: details[1], due: dateSlot(details[2], today) } };
  const amountAndConcept = /^(?:son\s+|es\s+)?(.+?)\s*(?:por|,)\s+(.+)$/iu.exec(text);
  if (amountAndConcept && spokenAmount(amountAndConcept[1])) return { kind: "clarify", fields: { amount: spokenAmount(amountAndConcept[1]), concept: amountAndConcept[2].trim() } };
  const method = /^(?:en|por|con|mediante) (efectivo|transferencia|otro|cod[ií]|qr)$/iu.exec(text);
  if (method) return { kind: "clarify", fields: { method: plain(method[1]) === "qr" ? "codi" : methodSlot(method[1]) } };
  const concept = /^(?:es\s+)?(?:por|concepto|el concepto es|de concepto) (.+)$/iu.exec(text);
  if (concept) return { kind: "clarify", fields: { concept: concept[1].trim() } };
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

const ordinalChoices: Record<string, number> = {
  "1": 0, primero: 0, primera: 0, "el primero": 0, "la primera": 0,
  "2": 1, segundo: 1, segunda: 1, "el segundo": 1, "la segunda": 1,
  "3": 2, tercero: 2, tercera: 2, "el tercero": 2, "la tercera": 2,
  "4": 3, cuarto: 3, cuarta: 3, "el cuarto": 3, "la cuarta": 3,
  "5": 4, quinto: 4, quinta: 4, "el quinto": 4, "la quinta": 4,
};

/** Resuelve respuestas breves y directas cuando la conversación está esperando una aclaración o selección. */
export function resolveContextualFollowup(instruction: string, today: string, slots: Slots): Plan {
  const base = interpretInstruction(instruction, today);
  if (base.kind === "blocked" || base.kind === "cancel") return base;
  const text = clean(normalizeSpeech(instruction)).replace(/^[¿¡]+|[?!.,;]+$/g, "");
  const key = plain(text);
  if (slots.selection && Object.hasOwn(ordinalChoices, key)) {
    return { kind: "choice", index: ordinalChoices[key] };
  }
  if (base.kind !== "unsupported") return base;
  if (!text) return base;

  const pending = slots.pending;
  if (!pending) return base;

  if (pending.operation === "payment" && !pending.method) {
    const bareMethod = methodSlot(key === "qr" ? "codi" : key);
    if (bareMethod) return { kind: "clarify", fields: { method: bareMethod } };
  }

  if (pending.operation === "checkout" && !pending.method) {
    if (key === "codi" || key === "qr") return { kind: "clarify", fields: { method: "codi" } };
    if (key === "efectivo") return { kind: "clarify", fields: { method: "efectivo" } };
  }

  const needsCustomer =
    (pending.operation === "customers" && !pending.customer) ||
    (!pending.customer && !slots.customer && ["search", "history", "balance", "debt", "payment", "agreementPromise", "agreementPlan", "agreementChange", "agreementReminder"].includes(pending.operation));

  if (needsCustomer && /^[\p{L}.' ]{2,80}$/u.test(text)
    && !/\b(?:no|si|cancela|confirma|autoriza|hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|vence|para|por|efectivo|transferencia|codi)\b/i.test(key)) {
    const candidate = nameOrContext(text);
    if (candidate) return { kind: "clarify", fields: { customer: candidate } };
  }

  if (pending.operation === "debt" && !pending.concept) {
    const withDue = /^(.+?)(?:\s*,?\s*(?:que )?vence(?: el)?\s+|\s+para\s+|\s*,\s*)(hoy|ma[ñn]ana|pasado ma[ñn]ana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d{4}-\d{2}-\d{2})$/iu.exec(text);
    if (withDue) {
      return { kind: "clarify", fields: { concept: withDue[1].trim(), due: dateSlot(withDue[2], today) } };
    }
    if (!/\d/.test(text) && text.length <= 120) {
      return { kind: "clarify", fields: { concept: text } };
    }
  }

  if (pending.operation === "checkout" && !pending.concept && !/\d/.test(text) && text.length <= 120) {
    return { kind: "clarify", fields: { concept: text } };
  }

  return base;
}

export const deterministicModel: Model = {
  async interpret(input, today) { return { plan: interpretInstruction(input, today) }; },
};

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function validFields(input: Record<string, unknown>, withOperation: boolean) {
  const allowed = ["customer", "amount", "concept", "due", "method", "debtConcept", "allocation", "composed", "debtOnly", "lastWeek", "period", "reference", "agreementCount", "frequency"];
  if (!Object.entries(input).every(([key, value]) => key === "operation" && withOperation
    || allowed.includes(key) && (value === undefined || ((key === "composed" || key === "debtOnly" || key === "lastWeek")
      ? typeof value === "boolean" : typeof value === "string" && value.length <= 128)))) return false;
  if (input.method !== undefined && !["efectivo", "transferencia", "otro", "codi"].includes(String(input.method))) return false;
  if (input.period !== undefined && !["today", "last_week", "recent"].includes(String(input.period))) return false;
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
