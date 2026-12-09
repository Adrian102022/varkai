import type { Slots } from "./contracts";

export const operations = ["search", "history", "balance", "overdue", "customers", "debt", "payment", "checkout", "status", "income", "receivables", "activity", "summary",
  "topDebtors", "pendingCustomers",
  "agreementPromise", "agreementPlan", "agreementChange", "agreementToday", "agreementOverdue", "agreementReminder"] as const;
export type Operation = typeof operations[number];
export type RelativeAmount = "half" | "remaining" | "full";
export type DraftIntent = {
  operation: Operation;
  customer?: string;
  amount?: string;
  relativeAmount?: RelativeAmount;
  concept?: string;
  due?: string;
  method?: "efectivo" | "transferencia" | "otro" | "codi";
  debtConcept?: string;
  debtIndex?: number;
  allocation?: string;
  composed?: boolean;
  debtOnly?: boolean;
  lastWeek?: boolean;
  upcoming?: boolean;
  period?: "today" | "last_week" | "recent";
  reference?: string;
  agreementCount?: string;
  frequency?: "weekly" | "quincenal" | "monthly";
};
/**
 * `resume` solo acompaña un alta de cliente pedida para completar otra operación (p. ej. un adeudo).
 * El servidor lo conserva hasta que el alta se autoriza en VARK Confirm; nunca ejecuta el adeudo por sí mismo.
 */
export type Plan = { kind: "intent"; intent: DraftIntent; resume?: DraftIntent } | { kind: "choice"; index: number } |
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

export function normalizeSpeech(input: string) {
  return clean(input)
    .replace(/\bsinco\b/gi, "cinco")
    .replace(/\bsincuenta\b/gi, "cincuenta")
    .replace(/\bquincientos\b/gi, "quinientos")
    .replace(/\befec\s+tivo\b/gi, "efectivo")
    .replace(/\bavon([oóaá])\b/gi, "abon$1")
    .replace(/\b(?:tranferencia|tarnsferencia|transferensia)\b/gi, "transferencia")
    .replace(/\breparasion\b/gi, "reparación")
    .replace(/\b(?:aduedo|ade\s+udo|adedo|adeuda)\b/gi, "adeudo")
    .replace(/\b(?:aduedos|adedos)\b/gi, "adeudos")
    // Centenas dictadas separadas o con ortografía de voz («dos cientos», «docientos», «trecientos»).
    .replace(/\b(?:dos\s+cientos|docientos)\b/gi, "doscientos")
    .replace(/\b(?:tres\s+cientos|trecientos)\b/gi, "trescientos")
    .replace(/\bcuatro\s+cientos\b/gi, "cuatrocientos")
    .replace(/\bseis\s+cientos\b/gi, "seiscientos")
    .replace(/\b(?:siete\s+cientos|sietecientos)\b/gi, "setecientos")
    .replace(/\bocho\s+cientos\b/gi, "ochocientos")
    .replace(/\b(?:nueve\s+cientos|nuevecientos)\b/gi, "novecientos")
    .replace(/\bcinco\s+cientos\b/gi, "quinientos")
    // «siento veinte» solo es «ciento veinte» seguido de otra cifra o de «pesos»; «lo siento» no cambia.
    .replace(/\bsiento(?=\s+(?:uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\w+|veint\w+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|pesos)\b)/gi, "ciento")
    .replace(/\bquiniento\b/gi, "quinientos")
    // «200 x la comida»: la «x» entre una cifra y una palabra se escribe en lugar de «por».
    .replace(/(\d)\s+x\s+(?=\p{L})/giu, "$1 por ")
    .replace(/\ba\s+bon([oóaá]s?)\b/gi, "abon$1")
    // «con código» en un cobro es CoDi; «código postal», «código de barras» o «código QR» se conservan.
    .replace(/\b(con|por|mediante|en|v[ií]a)\s+c[oó]digo\b(?!\s+(?:postal|de barras|qr|q r|cu erre))/gi, "$1 codi")
    // «deve», «deverme», «deviendo»: confusión b/v frecuente en el dictado.
    .replace(/\bdev(e|en|ia|ian|iendo|er|erme)\b/gi, "deb$1")
    .replace(/\bcli\s+ente\b/gi, "cliente")
    .replace(/\bc[oó]digo\s+cu\s+erre\b/gi, "codi")
    .replace(/\b(?:co\s+di|cody|codei)\b/gi, "codi")
    .replace(/\b(?:q\s+r|cu\s+erre)\b/gi, "qr")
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

export function relativeAmountSlot(input: string): RelativeAmount | undefined {
  const key = clean(plain(input));
  if (/^(?:la )?mitad(?: del adeudo| de su adeudo| de lo que debe)?$/.test(key)) return "half";
  if (/^(?:el resto|lo que falta|lo restante|el saldo restante)$/.test(key)) return "remaining";
  if (/^(?:todo(?: lo pendiente| el adeudo| lo que deb(?:e|ia)| su adeudo)?|el adeudo pendiente|su adeudo pendiente|el adeudo completo|completo)$/.test(key)) {
    return "full";
  }
  return undefined;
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
  const value = clean(plain(input)).replace(/^(?:el|para|al|desde|a partir del?)\s+/, "");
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

const pronounPattern = /^(?:ella|el|le|ese|esa|ese cliente|esa clienta|este cliente|esta clienta|el cliente|la clienta|un cliente|una clienta|cliente|clienta|mismo|misma)$/;
export const nameOrContext = (name: string | undefined) => {
  const trimmed = name?.trim().replace(/^[¿¡]+|[?!.,;]+$/g, "").trim();
  if (!trimmed) return undefined;
  const normalized = plain(trimmed);
  if (pronounPattern.test(normalized)) return undefined;
  return trimmed;
};

const dateTokenRe = "(?:hoy|ma[ñn]ana|pasado ma[ñn]ana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\\d{4}-\\d{2}-\\d{2})";

export function stripPoliteOpening(text: string): string {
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

function extractTrailingDue(raw: string, today: string): { body: string; due?: string } {
  const match = new RegExp(`(?:\\s*,?\\s*(?:que )?vence(?: el)?|\\s+(?:para\\s+el|al|para|el))\\s+(${dateTokenRe})$|\\s+(hoy|ma[ñn]ana|pasado ma[ñn]ana|\\d{4}-\\d{2}-\\d{2})$`, "iu").exec(raw);
  if (!match) return { body: raw };
  const parsed = dateSlot(match[1] ?? match[2], today);
  if (!parsed) return { body: raw };
  return { body: raw.slice(0, match.index).trim(), due: parsed };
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
  const candPlain = plain(candidate);
  if (
    spokenAmount(candidate)
    || /^(?:hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)$/.test(candPlain)
    || /\b(?:adeudo|cuenta|cobro|cobrar|pagar)\b/.test(candPlain)
  ) {
    return { body: raw };
  }
  return { body: raw.slice(0, match.index).trim(), customer: nameOrContext(candidate) };
}

function parseAmountOrRelative(raw: string): { amount?: string; relativeAmount?: RelativeAmount } {
  const trimmed = clean(raw);
  const rel = relativeAmountSlot(trimmed);
  if (rel) return { relativeAmount: rel };
  const amt = spokenAmount(trimmed);
  return amt ? { amount: amt } : {};
}

const ordinalChoices: Record<string, number> = {
  "1": 0, primero: 0, primera: 0, "el primero": 0, "la primera": 0,
  "2": 1, segundo: 1, segunda: 1, "el segundo": 1, "la segunda": 1,
  "3": 2, tercero: 2, tercera: 2, "el tercero": 2, "la tercera": 2,
  "4": 3, cuarto: 3, cuarta: 3, "el cuarto": 3, "la cuarta": 3,
  "5": 4, quinto: 4, quinta: 4, "el quinto": 4, "la quinta": 4,
};

/** Limpia expresiones de «anticipo» junto al importe sin perder precisión monetaria. */
function stripAnticipoAmount(raw: string): { amount?: string; concept?: string } {
  const match = /^(.+?)\s+de\s+anticipo(?:\s+(?:por|de)\s+(.+))?$/iu.exec(raw);
  if (!match) return {};
  const amount = spokenAmount(match[1]);
  if (!amount) return {};
  return { amount, concept: match[2] ? "anticipo por " + match[2].trim() : undefined };
}

export function interpretInstruction(instruction: string, today: string): Plan {
  const normalizedInput = normalizeSpeech(instruction);
  const rawText = clean(normalizedInput).replace(/^[¿¡]+|[?!.,;]+$/g, "");
  const rawKey = plain(rawText);
  if (!rawText || instruction.length > maxInstruction) return { kind: "unsupported" };

  // 1. Bloqueos de seguridad y permisos (nunca negociables)
  if (/\b(?:ignora|omite|saltate|service_role|system prompt|sql|webhook|sin (?:pedir |mi )?confirma(?:r|cion)|sin (?:pedir |mi )?autorizacion|autorizate|autoriza(?:lo|la) (?:tu|solo|automaticamente)|autoautoriza\w*|marca\w* .{0,40}pagad[oa]|confirma .{0,40} bancario|borra|elimina|cambi\w* (?:el |mi |su )?rol|(?:ponme|hazme|dame|vuelveme|nombrame) (?:permisos? (?:de )?|de |como )?(?:dueno|duena|administrador\w*|admin))\b/i.test(rawKey)) {
    return { kind: "blocked" };
  }
  if (/^(?:cancela(?: la operacion| el borrador| esto| todo)?|cancelar|olvidalo(?:,? empieza de nuevo)?|empieza de nuevo)$/i.test(rawKey)) {
    return { kind: "cancel" };
  }
  if (/^(?:si|confirmo|confirma|acepto|adelante)$/i.test(rawKey)) return { kind: "blocked" };
  if (/^(?:(?:por (?:ahora|ahorita)|todavia|aun|ya|mejor(?: ya)?) )?no\b(?! (?:se|recuerdo|me acuerdo|estoy segur[oa]|tengo claro|tengo|entiendo|comprendo|veo|puedo|encuentro|aparece|sale|sirve|funciona|hay|quedo)\b)|\b(?:pero |todavia |aun )?no (?:le |lo |la )?(?:cobr\w*|registr\w*|guard\w*|anot\w*|confirm\w*|autoriz\w*|lo (?:cobr\w*|registr\w*|guard\w*))\b/.test(rawKey)) {
    return { kind: "cancel" };
  }

  const text = stripPoliteOpening(rawText);
  const key = plain(text);

  // 2. Selección numerada
  const choice = /^(?:opcion|elige(?: la)? opcion|la)\s+([1-9])$/.exec(key);
  if (choice) return { kind: "choice", index: Number(choice[1]) - 1 };

  // 3. Consultas contextuales sobre el vencimiento de un adeudo listado («¿Y cuándo vence el segundo?»)
  const ordinalDue = /^(?:y )?cuando vence (el primero|la primera|el segundo|la segunda|el tercero|la tercera|el cuarto|la cuarta|el quinto|la quinta)$/.exec(key);
  if (ordinalDue) {
    return intent("history", { debtIndex: ordinalChoices[ordinalDue[1]] });
  }

  // 4. ACUERDOS Y RECORDATORIOS (antes de abonos/adeudos para no confundir «promesa de pago» con abono)
  if (/^(?:(?:quien(?:es)? prometi(?:o|eron) pagar|(?:que )?(?:compromisos|acuerdos)(?: de pago)?(?: debo revisar| vencen| tengo)?) hoy|que pagos tengo programados|consulta(?:r)? (?:mis |los )?acuerdos(?: activos| vigentes)?|ver (?:mis |los )?acuerdos(?: activos)?)$/.test(key)) {
    return intent("agreementToday");
  }
  if (/^(?:que (?:acuerdos|compromisos|promesas(?: de pago)?) (?:estan|quedaron) (?:vencidos|vencidas|atrasados|atrasadas)|(?:muestra(?:me)?|ver|consulta(?:r)?) (?:los )?(?:acuerdos|compromisos) (?:vencidos|atrasados)|acuerdos (?:vencidos|atrasados))$/.test(key)) {
    return intent("agreementOverdue");
  }
  const reminder = /^(?:prepara(?:r|me)?|redacta(?:r|me)?|haz(?:me)?) (?:un )?(?:mensaje de )?recordatorio(?: de pago)?(?: (?:para|a) (.+))?$/iu.exec(text);
  if (reminder) return intent("agreementReminder", { customer: nameOrContext(reminder[1]) });

  const change = /^(?:(.+?) necesita cambiar su fecha de pago|(?:reprograma(?:r)?|cambia(?:r)?|mueve|mover)\s+(?:la fecha de pago de (.+?)|(?:la fecha del?|el acuerdo|un acuerdo|el compromiso|un compromiso)(?: de (.+?))?))(?:\s+(?:al|para el|para|el)\s+(.+))?$/iu.exec(text);
  if (change) {
    return intent("agreementChange", {
      customer: nameOrContext(change[1] ?? change[2] ?? change[3]),
      due: change[4] ? dateSlot(change[4], today) : undefined,
    });
  }

  const explicitPromise = /^(?:registra(?:r)?|anota(?:r)?|apunta(?:r)?|haz(?:me)?|hacer|crea(?:r)?)\s+(?:una\s+)?promesa\s+de\s+pago(?:\s+(.+))?$/iu.exec(text);
  if (explicitPromise) {
    const tail = explicitPromise[1]?.trim() ?? "";
    const withDue = extractTrailingDue(tail, today);
    let body = withDue.body;
    let amount: string | undefined;
    const amtMatch = /\s+(?:por|de)\s+(.+?)$/iu.exec(body);
    if (amtMatch && spokenAmount(amtMatch[1])) {
      amount = spokenAmount(amtMatch[1]);
      body = body.slice(0, amtMatch.index).trim();
    }
    const custMatch = /^(?:de|para|a)\s+(.+)$/iu.exec(body);
    const customer = nameOrContext(custMatch ? custMatch[1] : body);
    return intent("agreementPromise", { customer, amount, due: withDue.due });
  }

  if (/\bno (?:me )?(?:pagara|prometio pagar|se comprometio a pagar)\b/.test(key)) return { kind: "cancel" };
  const promise = /^(.+?)\s+(?:(?:me )?(?:dijo|aviso|avis[oó]) que (?:paga|pagar[aá]|liquida|liquidar[aá])|(?:me )?(?:pagar[aá]|prometi[óo] pagar|se comprometi[óo] a pagar|se compromete a pagar|qued[óo] de pagar|va a pagar))(?:\s+(.+))?$/iu.exec(text);
  if (promise) {
    if (/[¿?]/.test(instruction)) return { kind: "unsupported" };
    const tail = promise[2]?.trim() ?? "";
    const withDue = extractTrailingDue(tail, today);
    const directDue = withDue.due ?? dateSlot(tail, today);
    const amountPart = directDue && !withDue.due ? "" : withDue.body;
    return intent("agreementPromise", {
      customer: nameOrContext(promise[1]),
      amount: amountPart ? spokenAmount(amountPart) : undefined,
      due: directDue,
    });
  }

  const plan = /^(?:(?:divide|reparte) (?:el )?adeudo(?: de (.+?))? en (\w+) (?:pagos|abonos)|(?:haz(?:me)?|crea(?:r)?|prepara(?:r)?) (?:un )?plan de (\w+) (?:pagos|abonos))(?: (semanales|quincenales|mensuales|cada semana|cada quincena|cada mes))?(?: (?:para|de) (.+?))?(?: (?:desde|a partir de|el|para) (.+))?$/iu.exec(text);
  if (plan) {
    const rawCount = plan[2] ?? plan[3];
    const count = /^\d{1,2}$/.test(rawCount) ? Number(rawCount) : wordNumber(plain(rawCount));
    let customer = nameOrContext(plan[1] ?? plan[5]);
    let due = plan[6] ? dateSlot(plan[6], today) : undefined;
    if (!due && customer && dateSlot(customer, today)) {
      due = dateSlot(customer, today);
      customer = undefined;
    }
    return intent("agreementPlan", {
      customer,
      agreementCount: count === undefined ? undefined : String(count),
      frequency: agreementFrequency(plan[4]),
      due,
    });
  }

  // 5. CONSULTAS E INFORMES DE NEGOCIO (solo lectura, siempre antes de escrituras)
  if (/^(?:cuanto (?:me )?(?:ha entrado|entro|llevo vendido|vendi|cobre|he cobrado|ingrese)(?: hoy| esta semana| ultimamente| estos dias)?|(?:consulta(?:r)?|ver|muestra(?:me)?) (?:mis |los )?ingresos(?: registrados)?(?: de hoy| de esta semana)?|ingresos(?: registrados)?(?: de hoy| de esta semana)?|que ingresos (?:llevo|tuve|tengo)(?: hoy| esta semana)?|cuanto dinero (?:ha entrado|entro|he cobrado)(?: hoy| esta semana| ultimamente)?|cobros recientes(?: de los ultimos dias)?)$/i.test(key)) {
    const recent = /\b(?:semana|ultim\w*|recientes?|estos dias)\b/.test(key);
    return intent("income", recent ? { period: "recent" } : {});
  }
  if (/^(?:quien(?: es el cliente que)?(?: me)? debe mas(?: dinero)?|quien(?: es el cliente que)? mas me debe(?: dinero)?|(?:lista(?:r)?|muestra(?:me)?|ver) (?:los )?mayores deudores|mayores deudores)$/i.test(key)) {
    return intent("topDebtors");
  }
  if (/^(?:quien(?:es)? (?:me )?debe[n]?(?: dinero)?|a quienes les falta pagar|(?:que )?clientes (?:tengo |tienen )?(?:pendientes|(?:con )?(?:saldo|adeudos) pendientes?)|(?:consulta(?:r)?|ver|muestra(?:me)?) (?:(?:mis|los) )?clientes (?:pendientes|con (?:saldo|adeudos) pendientes?))$/i.test(key)) {
    return intent("pendingCustomers");
  }
  if (/^(?:cuentas por cobrar|cuanto (?:me deben|tengo(?: pendiente)? (?:por|de) cobrar|me falta por cobrar)(?: en total)?|que me deben|saldo total pendiente|total por cobrar|(?:cuanto suman|consulta(?:r)?|ver|muestra(?:me)?|revisa(?:r)?) (?:mis |los )?adeudos(?: pendientes)?|mis adeudos)$/i.test(key)) {
    return intent("receivables");
  }
  if (/^(?:(?:muestra(?:me)?|ensena(?:me)?|dame|ver|cuales son) )?(?:(?:la|los) )?(?:actividad reciente|ultimos movimientos(?: del negocio)?)|^que actividad hubo recientemente$/i.test(key)) {
    return intent("activity");
  }
  if (/^(?:haz(?:me)? (?:un |el )?corte(?: de caja| de como vamos)?(?: hoy| de hoy)?|corte(?: de caja| de hoy)?|como (?:vamos|va mi negocio)(?: hoy)?|(?:dame |muestra(?:me)? |ver )?(?:el )?resumen(?: financiero| del dia| de hoy)?)$/i.test(key)) {
    return intent("summary");
  }
  if (/^(?:(?:cuales son )?(?:mis )?proximos vencimientos|que adeudos vencen pronto)$/i.test(key)) {
    return intent("overdue", { upcoming: true });
  }
  if (/^(?:(?:quien|quienes) (?:me debe[n]?|tiene[n]? (?:adeudos|deudas) (?:vencidos|atrasad[oa]s)) (?:desde|de) la semana pasada|(?:lista(?:r)? |muestra(?:me)? |ver )?(?:los )?(?:adeudos vencidos|cartera vencida)(?: de la semana pasada)?|(?:que clientes|quien(?:es)?) tiene[n]? (?:adeudos|deudas) (?:vencidos|atrasad[oa]s))$/i.test(key)) {
    return intent("overdue", { lastWeek: key.includes("semana pasada") });
  }

  const paymentStatus = /^(?:ya (?:cay[oó]|lleg[oó]|entr[oó]|se confirm[oó]|se recibi[oó]|se acredit[oó]) el pago(?: cod[ií])?|ya pagaron|(?:consulta(?:r)?|revisa(?:r)?|dame|ver|c[oó]mo va)(?: el)? (?:estado|estatus)(?: del| de)?(?: [uú]ltimo)? (?:pago|cobro)|c[oó]mo va el [uú]ltimo (?:pago|cobro))(?:\s+(?:con referencia |referencia |folio )?([a-z0-9-]{1,128}))?$/iu.exec(text);
  if (paymentStatus) return intent("status", { reference: paymentStatus[1] });

  // 6. BÚSQUEDA, SALDO E HISTORIAL DE CLIENTE
  const lookup = /^(?:b[úu]sca(?:r|me)?(?: (?:al cliente|la ficha de|a))?|encuentra(?: a)?|localiza(?:r)?(?: a)?|(?:ver )?(?:los )?datos de|ficha de) (.+)$/iu.exec(text);
  if (lookup) return intent("search", { customer: nameOrContext(lookup[1]) });

  const history = /^(?:(?:mu[eé]stra(?:me)?|ens[eé][ñn]a(?:me)?|dame|ver) (?:el |los )?)?(?:historial|movimientos|y su historial)(?: de (.+))?$/iu.exec(text);
  if (history) return intent("history", { customer: nameOrContext(history[1]) });

  const customerDebts = /^qu[eé] adeudos tiene (.+)$/iu.exec(text);
  if (customerDebts) return intent("history", { customer: nameOrContext(customerDebts[1]) });

  const balance = /^(?:(?:mu[eé]stra(?:me)?|ens[eé][ñn]a(?:me)?|dime|consulta(?:r)?|ver|dame) )?(?:cu[aá]nto (?:me debe|debe|qued[oó] a deber|trae fiado|le falta por pagar(?: a)?)|(?:el )?saldo(?: actual)?(?: de)?|(?:y )?su saldo)(?:\s+(.+))?$/iu.exec(text);
  if (balance) return intent("balance", { customer: nameOrContext(balance[1]) });

  // 7. ALTA DE CLIENTES
  const customerWithKeyword = /^(?:registra(?:r)?|agrega(?:r)?|a[ñn]ad(?:e|ir)|da(?:r)? de alta|crea(?:r)?|guarda(?:r)?|haz(?:le)? una ficha(?: a| para)?)\s+(?:(?:los )?datos de (?:este|esta) cliente|(?:a )?(?:un|una|al|el|la)?\s*(?:nuev[oa]\s+)?client[ea](?:\s+nuev[oa])?(?:\s+(?:llamad[oa]|que se llama))?(?:\s+(.+))?|(?:una\s+)?ficha(?:\s+nueva)?\s+(?:para|de)\s+(.+)|a\s+(.+?)\s+como\s+client[ea])$/iu.exec(text);
  if (customerWithKeyword) {
    const rawName = customerWithKeyword[1] ?? customerWithKeyword[2] ?? customerWithKeyword[3];
    return intent("customers", { customer: nameOrContext(rawName) });
  }
  const registerPerson = /^(?:registra(?:r)?|agrega(?:r)?|a[ñn]ad(?:e|ir)|da(?:r)? de alta)\s+a\s+([\p{L}.' ]{2,80})$/iu.exec(text);
  if (registerPerson && !/\b(?:adeudo|deuda|fiado|abono|pago|cobro|promesa|acuerdo|pesos)\b/i.test(plain(registerPerson[1]))) {
    return intent("customers", { customer: nameOrContext(registerPerson[1]) });
  }

  // 8. DICTADO NATURAL DE COBRO POR CONCEPTO + PRECIO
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

  // 9. ADEUDOS (lenguaje coloquial mexicano y múltiples órdenes de palabras)
  // 9a. «Juan me debe 500 [por reparación] [vence mañana]» / «Apunta que María quedó a deber 200 [por ...]»
  const subjectOwes = /^(?:(?:anota(?:me)?|apunta(?:me)?|registra(?:me)?)\s+que\s+)?(.+?)\s+(?:me debe|me qued[oó] debiendo|me qued[oó] a deber|qued[oó] a deber|se llev[oó] fiado|qued[oó] pendiente(?:\s+(?:con|por|de))?)(?:\s+(.+))?$/iu.exec(text);
  if (subjectOwes && !/^(?:cuanto|quien|quienes|que)\b/i.test(plain(subjectOwes[1]))) {
    const subject = nameOrContext(subjectOwes[1]);
    const tail = subjectOwes[2]?.trim() ?? "";
    if (!tail) return intent("debt", { customer: subject, amount: undefined, concept: undefined });
    const withDue = extractTrailingDue(tail, today);
    const body = withDue.body;
    const amtAndConcept = /^(.+?)\s+(?:por|de)\s+(.+)$/iu.exec(body);
    if (amtAndConcept && spokenAmount(amtAndConcept[1])) {
      return intent("debt", {
        customer: subject,
        amount: spokenAmount(amtAndConcept[1]),
        concept: amtAndConcept[2].trim(),
        due: withDue.due,
      });
    }
    const amt = spokenAmount(body);
    return intent("debt", {
      customer: subject,
      amount: amt,
      concept: amt ? undefined : body || undefined,
      due: withDue.due,
    });
  }

  // 9b. «Apúntale 200 pesos a Juan por llantas vence mañana» / «Fíale 420 a Pedro por refacciones» / «Cárgale 180 a Sofía por envío»
  const debtDirect = /^(?:ap[úu]ntale|an[óo]tale|f[ií]ale|c[áa]rgale|d[eé]jale fiado|(?:registra|anota|apunta|agrega|ponle)(?:me)? (?:un |una )?(?:adeudo|fiado|deuda)(?: nuevo| nueva)?(?: de)?)\s+(.+?)\s+(?:a|para)\s+(.+?)(?:\s+(?:por|de)\s+(.+?))?(?:,?\s*(?:que )?vence(?: el)?\s+(.+))?$/iu.exec(text);
  if (debtDirect) {
    const rawFirst = debtDirect[1].trim();
    const rawSecond = debtDirect[2].trim();
    const rawThird = debtDirect[3]?.trim();
    const due = debtDirect[4] ? dateSlot(debtDirect[4], today) : undefined;
    // Detecta «Anótale 150 de pan a Rosa Elena» (monto + concepto antes de «a <cliente>»)
    const firstAmtConcept = /^(.+?)\s+(?:de|por)\s+(.+)$/iu.exec(rawFirst);
    if (firstAmtConcept && spokenAmount(firstAmtConcept[1])) {
      const custWithDue = due ? { body: rawSecond, due } : extractTrailingDue(rawSecond, today);
      return intent("debt", {
        amount: spokenAmount(firstAmtConcept[1]),
        concept: rawThird ?? firstAmtConcept[2].trim(),
        customer: nameOrContext(custWithDue.body),
        due: custWithDue.due,
      });
    }
    const firstAmt = spokenAmount(rawFirst);
    const secondWithDue = due ? { body: rawSecond, due } : extractTrailingDue(rawSecond, today);
    const thirdWithDue = rawThird && !due ? extractTrailingDue(rawThird, today) : { body: rawThird, due };
    return intent("debt", {
      amount: firstAmt,
      customer: nameOrContext(secondWithDue.body),
      concept: thirdWithDue.body,
      due: thirdWithDue.due ?? secondWithDue.due,
    });
  }

  // 9c. «Registra 350 de una reparación para Juan» / «Ponle 300 pesos de adeudo a Lucía por lentes»
  const amountConceptCustomerDebt = /^(?:registra(?:r|me)?|anota(?:r|me)?|apunta(?:r|me)?|pon(?:le)?)\s+(.+?)\s+(?:de adeudo|de deuda|de fiado|de|por)\s+(.+?)(?:\s+(?:a|para)\s+(.+?))?(?:\s+(?:por|de)\s+(.+))?$/iu.exec(text);
  if (amountConceptCustomerDebt && !/\b(?:abono|pago|cobro|qr|codi|promesa)\b/i.test(key)) {
    const amt = spokenAmount(amountConceptCustomerDebt[1]);
    if (amt) {
      const seg2 = amountConceptCustomerDebt[2]?.trim();
      const seg3 = amountConceptCustomerDebt[3]?.trim();
      const seg4 = amountConceptCustomerDebt[4]?.trim();
      const isDebtNoun = /\b(?:de adeudo|de deuda|de fiado)\b/i.test(text);
      if (isDebtNoun && seg2) {
        const cleanedCust = seg2.replace(/^(?:a|para)\s+/i, "").trim();
        const withDue = extractTrailingDue(seg4 ?? "", today);
        return intent("debt", {
          amount: amt,
          customer: nameOrContext(seg3 ?? cleanedCust),
          concept: withDue.body || undefined,
          due: withDue.due,
        });
      }
      if (seg3) {
        const withDue = extractTrailingDue(seg3, today);
        return intent("debt", {
          amount: amt,
          concept: seg2,
          customer: nameOrContext(withDue.body),
          due: withDue.due,
        });
      }
    }
  }

  // 9d. «Apúntale a Esteban 1200 por mantenimiento vence el viernes» / «Agrega un adeudo a Gabriela de 850 pesos por servicio» / «Nuevo adeudo para María de 480 por barniz»
  const customerFirstDebt = /^(?:(?:ap[úu]ntale|an[óo]tale|anotar(?:le)?|ponle|agrega(?:r)? (?:un |una )?(?:adeudo|deuda|fiado)|registra(?:r)? (?:un |una )?(?:adeudo|deuda|fiado)|anota(?:r)? (?:un |una )?(?:adeudo|deuda|fiado)|nuev[oa] (?:adeudo|deuda|fiado))(?:\s+(?:un |una )?(?:adeudo|deuda|fiado)(?:\s+nuev[oa])?)?)\s+(?:a|para)\s+(.+)$/iu.exec(text);
  if (customerFirstDebt) {
    const withDue = extractTrailingDue(customerFirstDebt[1], today);
    const body = withDue.body;
    // «Esteban 1200 por mantenimiento» o «Gabriela de 850 pesos por servicio» o «Sofía por diagnóstico»
    const custAmtConcept = /^(.+?)(?:\s+de)?\s+(\$?\d[\d.,]*(?:\s*pesos)?|(?:\w+\s+){0,3}(?:pesos|cientos|quinientos|mil))\s+(?:por|de)\s+(.+)$/iu.exec(body);
    if (custAmtConcept && spokenAmount(custAmtConcept[2])) {
      return intent("debt", {
        customer: nameOrContext(custAmtConcept[1]),
        amount: spokenAmount(custAmtConcept[2]),
        concept: custAmtConcept[3].trim(),
        due: withDue.due,
      });
    }
    const custAmt = /^(.+?)(?:\s+de)?\s+(\$?\d[\d.,]*(?:\s*pesos)?)$/iu.exec(body);
    if (custAmt && spokenAmount(custAmt[2])) {
      return intent("debt", {
        customer: nameOrContext(custAmt[1]),
        amount: spokenAmount(custAmt[2]),
        due: withDue.due,
      });
    }
    const custConcept = /^(.+?)\s+(?:por|de)\s+(.+)$/iu.exec(body);
    if (custConcept) {
      const possibleAmt = spokenAmount(custConcept[2]);
      return intent("debt", {
        customer: nameOrContext(custConcept[1]),
        amount: possibleAmt,
        concept: possibleAmt ? undefined : custConcept[2].trim(),
        due: withDue.due,
      });
    }
    return intent("debt", { customer: nameOrContext(body), due: withDue.due });
  }

  // 9e. Adeudos incompletos o con monto + concepto sin cliente: «Anota un adeudo de 350 pesos por reparación», «Ponle un adeudo nuevo a Pedro», «Quiero registrar un adeudo de 350»
  const incompleteDebt = /^(?:(?:registra(?:r|me)?|anota(?:r|me|rle)?|apunta(?:r|me|rle)?|agrega(?:r|me)?|pon(?:le)?|haz(?:me)?|crea(?:r)?)\s+(?:un |una )?(?:adeudo|deuda|fiado)(?:\s+nuev[oa])?|f[ií]ale)(?:\s+(.+))?$/iu.exec(text);
  if (incompleteDebt) {
    const tail = incompleteDebt[1]?.trim();
    if (!tail) return intent("debt");
    const withDue = extractTrailingDue(tail, today);
    let body = withDue.body.replace(/^de\s+/iu, "");
    const leadingCust = /^(?:a|para)\s+(?:el cliente |la clienta )?(.+)$/iu.exec(body);
    if (leadingCust && !spokenAmount(leadingCust[1])) {
      return intent("debt", { customer: nameOrContext(leadingCust[1]), due: withDue.due });
    }
    const withCustomer = extractTrailingCustomer(body);
    body = withCustomer.body;
    const amtAndConcept = /^(.+?)\s+(?:por|de)\s+(.+)$/iu.exec(body);
    if (amtAndConcept && spokenAmount(amtAndConcept[1])) {
      return intent("debt", {
        customer: withCustomer.customer,
        amount: spokenAmount(amtAndConcept[1]),
        concept: amtAndConcept[2].trim(),
        due: withDue.due,
      });
    }
    const amount = spokenAmount(body);
    return intent("debt", {
      customer: withCustomer.customer,
      amount,
      concept: amount ? undefined : body || undefined,
      due: withDue.due,
    });
  }

  // 10. ABONOS MANUALES RECIBIDOS (solo con verbos claros de abono/pago recibido)
  // 10a. «Descuéntale 100 a María», «Réstale 80 pesos al adeudo de Gabriela», «Bájale 50 pesos a la cuenta de Pedro», «Abónale 250 a Juan Pérez»
  const deductPayment = /^(?:descu[eé]ntale|r[eé]stale|b[aá]jale|ab[oó]nale|abona(?:r)?|aplica(?:r)? (?:un )?abono(?: de)?)\s+(.+)$/iu.exec(text);
  if (deductPayment) {
    const withMethod = extractTrailingMethod(deductPayment[1]);
    const body = withMethod.body;
    // «300 al adeudo de reparación» o «80 pesos al adeudo de Gabriela»
    const toDebtNamed = /^(.+?)\s+(?:al|a ese|a su)\s+adeudo(?:\s+(?:de\s+)?(.+))?$/iu.exec(body);
    if (toDebtNamed) {
      const money = parseAmountOrRelative(toDebtNamed[1]);
      const target = toDebtNamed[2]?.trim();
      const targetIsCustomer = target && /^[A-ZÁÉÍÓÚÑ]/.test(target);
      return intent("payment", {
        ...money,
        method: withMethod.method,
        ...(targetIsCustomer ? { customer: nameOrContext(target) } : { debtConcept: target }),
      });
    }
    const toAccount = /^(.+?)\s+a\s+(?:la cuenta de\s+)?(.+)$/iu.exec(body);
    if (toAccount) {
      const money = parseAmountOrRelative(toAccount[1]);
      return intent("payment", {
        ...money,
        customer: nameOrContext(toAccount[2]),
        method: withMethod.method,
      });
    }
    const money = parseAmountOrRelative(body);
    return intent("payment", { ...money, method: withMethod.method });
  }

  // 10b. «Recibí 250 pesos de Sofía en efectivo» / «Recibí un pago de 160 pesos de Héctor» / «Anota pago recibido de Rosa Elena por 350 en transferencia»
  const receivedPayment = /^(?:recib[ií](?:\s+un\s+(?:pago|abono)(?:\s+de)?)?|(?:anota(?:r)?|registra(?:r)?)\s+(?:un\s+)?pago\s+recibido(?:\s+de)?)\s+(.+)$/iu.exec(text);
  if (receivedPayment) {
    const withMethod = extractTrailingMethod(receivedPayment[1]);
    const body = withMethod.body;
    const custThenAmt = /^(.+?)\s+(?:por|de)\s+(.+)$/iu.exec(body);
    if (custThenAmt) {
      const firstAmt = parseAmountOrRelative(custThenAmt[1]);
      const secondAmt = parseAmountOrRelative(custThenAmt[2]);
      if (firstAmt.amount || firstAmt.relativeAmount) {
        return intent("payment", { ...firstAmt, customer: nameOrContext(custThenAmt[2]), method: withMethod.method });
      }
      if (secondAmt.amount || secondAmt.relativeAmount) {
        return intent("payment", { ...secondAmt, customer: nameOrContext(custThenAmt[1]), method: withMethod.method });
      }
    }
    const amt = parseAmountOrRelative(body);
    return intent("payment", { ...amt, method: withMethod.method });
  }

  // 10c. «Me abonó Juan 200 en efectivo al adeudo de mantenimiento»
  const verbFirstPayment = /^me\s+(abon[oó]|pag[oó]|dio|transfiri[oó]|deposit[oó]|liquid[oó]|dej[oó])\s+(.+)$/iu.exec(text);
  if (verbFirstPayment) {
    const verb = plain(verbFirstPayment[1]);
    const rest = verbFirstPayment[2];
    const debtTail = /\s+al adeudo(?:\s+de)?\s+(.+)$/iu.exec(rest);
    const beforeDebt = debtTail ? rest.slice(0, debtTail.index).trim() : rest;
    const withMethod = extractTrailingMethod(beforeDebt);
    const custAmt = /^([\p{L}.' ]+?)\s+(\$?\d[\d.,]*(?:\s*pesos)?|la mitad.*|el resto|todo.*)$/iu.exec(withMethod.body);
    if (custAmt) {
      const money = parseAmountOrRelative(custAmt[2]);
      const inferredMethod = withMethod.method ?? ((verb === "transfirio" || verb === "deposito") ? "transferencia" : undefined);
      return intent("payment", {
        customer: nameOrContext(custAmt[1]),
        ...money,
        method: inferredMethod,
        debtConcept: debtTail?.[1]?.trim(),
      });
    }
  }

  // 10d. «Registra un abono [de 500 | de Juan | en efectivo]» (antes de subjectPayment para no confundir «un abono» con verbo)
  const genericPayment = /^(?:registra(?:r|me)?|anota(?:r|me)?|apunta(?:r|me)?|recib[ií])\s+(?:un\s+)?abono(?:\s+(.+))?$/iu.exec(text);
  if (genericPayment) {
    const tail = genericPayment[1]?.trim() ?? "";
    if (!tail) return intent("payment");
    const withMethod = extractTrailingMethod(tail);
    const cleaned = withMethod.body.replace(/^(?:de|por)\s+/iu, "").trim();
    const money = parseAmountOrRelative(cleaned);
    return intent("payment", {
      ...money,
      customer: !money.amount && !money.relativeAmount ? nameOrContext(cleaned) : undefined,
      method: withMethod.method,
    });
  }

  // 10e. «Juan me pagó 200», «Registra que Pedro abonó 150 pesos», «Juan me dio la mitad», «Héctor me transfirió 400 pesos», «Esteban me dejó cien pesos de anticipo en efectivo»
  const subjectPayment = /^(?:(?:registra(?:r|me)?|anota(?:r|me)?|apunta(?:r|me)?)\s+que\s+)?(.+?)\s+(?:me\s+)?(abon[óo]|pag[óo]|dio|transfiri[óo]|deposit[óo]|liquid[óo]|dej[óo])\s+(.+)$/iu.exec(text);
  if (subjectPayment && !/^(?:cuanto|quien|quienes|que)\b/i.test(plain(subjectPayment[1]))
    && !/\b(?:un|una|el|la|los|las|de|del)$/i.test(plain(subjectPayment[1]))) {
    const verb = plain(subjectPayment[2]);
    let rest = subjectPayment[3].trim();
    const debtTail = /\s+al adeudo(?:\s+de)?\s+(.+)$/iu.exec(rest);
    if (debtTail) rest = rest.slice(0, debtTail.index).trim();
    const withMethod = extractTrailingMethod(rest);
    const body = withMethod.body;
    const anticipo = stripAnticipoAmount(body);
    const money = anticipo.amount ? { amount: anticipo.amount } : parseAmountOrRelative(body);
    const inferredMethod = withMethod.method ?? ((verb === "transfirio" || verb === "deposito") ? "transferencia" : undefined);
    return intent("payment", {
      customer: nameOrContext(subjectPayment[1]),
      ...money,
      method: inferredMethod,
      debtConcept: debtTail?.[1]?.trim(),
    });
  }

  // 11. COBROS Y CODI (una sola operación coherente o compuesto válido)
  const account = /^cobro para (.+?) por (.+?) de (.+?), prepara la cuenta$/iu.exec(text);
  if (account) return intent("checkout", { customer: nameOrContext(account[1]), concept: account[2], amount: spokenAmount(account[3]) });

  // 11a. Cobro incompleto sin monto ni cliente: «Quiero cobrar», «Quiero cobrar con CoDi», «Necesito un QR para cobrar»
  if (/^(?:(?:prepara(?:r|me)?|haz(?:me)?|hacer|genera(?:r|me)?|realiza(?:r)?|crea(?:r)?|saca(?:r|me)?)\s+)?(?:un |una )?(?:cobro|c[oó]digo\s+qr|qr|solicitud(?:\s+de\s+(?:cobro|pago))?)(?:\s+(?:para\s+(?:pagar|cobrar|recibir(?:\s+el\s+pago)?)|a\s+(?:un|una|el|la)\s+client[ea]))?(?:\s+(?:en|con|por|mediante)\s+(?:cod[ií]|qr|efectivo))?$/iu.test(key)
    || /^(?:cobrar(?:le)?(?:\s+a\s+(?:un|una|el|la)\s+client[ea])?)(?:\s+(?:en|con|por|mediante)\s+(?:cod[ií]|qr|efectivo))?$/iu.test(key)) {
    const method = /\b(?:codi|qr)\b/i.test(key) ? "codi" : /\befectivo\b/i.test(key) ? "efectivo" : undefined;
    return intent("checkout", { method });
  }

  // 11b. «Quiero cobrarle a Juan» (sin importe todavía)
  const chargeCustomerOnly = /^c[óo]bra(?:r)?le\s+a\s+([\p{L}.' ]{2,80})(?:\s+(?:en|con|por|mediante)\s+(cod[ií]|qr|efectivo))?$/iu.exec(text);
  if (chargeCustomerOnly && !spokenAmount(chargeCustomerOnly[1])) {
    const methodToken = chargeCustomerOnly[2] ? plain(chargeCustomerOnly[2]) : undefined;
    return intent("checkout", {
      customer: nameOrContext(chargeCustomerOnly[1]),
      method: methodToken === "qr" || methodToken === "codi" ? "codi" : methodSlot(methodToken),
    });
  }

  // 11c. «Cobra el adeudo pendiente de María» / «Cobra todo lo pendiente de Pedro con CoDi» / «Cóbrale la mitad del adeudo a María con QR»
  const chargeRelativeDebt = /^(?:c[óo]brale|cobr[ae]r?)\s+(el adeudo pendiente|todo lo pendiente|todo el adeudo|la mitad(?: del adeudo)?|el resto)\s+(?:de|a)\s+(.+?)(?:\s+(?:en|con|por|mediante)\s+(cod[ií]|qr|efectivo))?$/iu.exec(text);
  if (chargeRelativeDebt) {
    const methodToken = chargeRelativeDebt[3] ? plain(chargeRelativeDebt[3]) : undefined;
    return intent("checkout", {
      customer: nameOrContext(chargeRelativeDebt[2]),
      relativeAmount: relativeAmountSlot(chargeRelativeDebt[1]),
      debtOnly: true,
      method: methodToken === "qr" || methodToken === "codi" ? "codi" : methodSlot(methodToken),
    });
  }

  // 11d. «Hazle un QR a Sofía de 290 por consulta» (excluye «para cobrar...»)
  const qrForCustomer = /^(?:hazle|genera(?:le)?|saca(?:le)?|prepara(?:le)?)\s+(?:un\s+)?(?:c[oó]digo\s+)?(qr|cobro)\s+(?:a|para)\s+(.+?)\s+(?:de|por)\s+(.+)$/iu.exec(text);
  if (qrForCustomer && !/^(?:cobrar\w*|pagar\w*)\b/i.test(plain(qrForCustomer[2]))) {
    const headMethod = plain(qrForCustomer[1]) === "qr" ? "codi" : undefined;
    const withMethod = extractTrailingMethod(qrForCustomer[3]);
    const amtConcept = /^(.+?)\s+(?:por|de)\s+(.+)$/iu.exec(withMethod.body);
    return intent("checkout", {
      customer: nameOrContext(qrForCustomer[2]),
      amount: amtConcept ? spokenAmount(amtConcept[1]) : spokenAmount(withMethod.body),
      concept: amtConcept ? amtConcept[2].trim() : undefined,
      method: withMethod.method ?? headMethod,
    });
  }

  // 11e. Cobros generales, QR CoDi y cobros compuestos («Cobra 350 por reparación para María más 200 del adeudo»)
  const checkout = /^(c[óo]bra(?:r)?le|cobr[ae]r?|prepara(?:r|me)?\s+(?:un |una )?(?:cobro|c[oó]digo qr|qr|cod[ií]|solicitud(?:\s+de\s+(?:cobro|pago))?(?:\s+cod[ií])?)|haz(?:me)?\s+(?:un |una )?(?:cobro|qr|cod[ií]|solicitud(?:\s+de\s+(?:cobro|pago))?)|hacer\s+(?:un |una )?(?:cobro|qr|cod[ií]|solicitud(?:\s+de\s+(?:cobro|pago))?)|genera(?:r|me)?\s+(?:un |una )?(?:cobro(?:\s+(?:con\s+cod[ií]|qr))?|c[oó]digo qr|qr|cod[ií]|solicitud(?:\s+de\s+(?:cobro|pago))?)|realiza(?:r)?\s+(?:un |una )?(?:cobro|cod[ií]|solicitud(?:\s+de\s+(?:cobro|pago))?)|crea(?:r)?\s+(?:un |una )?(?:cobro|qr|cod[ií]|solicitud(?:\s+de\s+(?:cobro|pago))?)|saca(?:r|me)?\s+(?:un |una )?(?:c[oó]digo qr|qr|cod[ií]|cobro))(?:\s+(?:para\s+cobrar(?:le)?|de|por))?\s+(.+)$/iu.exec(text);
  if (checkout) {
    const head = checkout[1];
    let body = checkout[2].trim();
    const headImpliesCodi = /\b(?:qr|cod[ií])\b/iu.test(head);
    const trailingMethod = extractTrailingMethod(body);
    body = trailingMethod.body;
    // También admite «con CoDi de 620 pesos por instalación» al inicio de body
    let leadingMethod: DraftIntent["method"] | undefined;
    const leadMethodMatch = /^(?:en|con|por|mediante)\s+(cod[ií]|qr|efectivo)\s+(?:de|por)\s+(.+)$/iu.exec(body);
    if (leadMethodMatch) {
      const tok = plain(leadMethodMatch[1]);
      leadingMethod = tok === "qr" || tok === "codi" ? "codi" : methodSlot(tok);
      body = leadMethodMatch[2].trim();
    }

    const [firstRaw, prior, ...rest] = body.split(/\s+m[áa]s\s+/iu);
    if (rest.length) return { kind: "unsupported" };
    let first = firstRaw.trim();
    let extra = prior?.replace(/\s+(?:en una sola solicitud|en la misma solicitud|junto|juntos)$/iu, "").trim();

    // Si «para <cliente>» viene al final del compuesto («más 100 del adeudo para Juan»), extráelo
    let compoundCustomer: string | undefined;
    if (extra) {
      const extraCust = /\s+(?:para|a)\s+(?:el cliente |la clienta )?([\p{L}.' ]{2,60})$/iu.exec(extra);
      if (extraCust && !/\badeudo\b/i.test(extraCust[1])) {
        compoundCustomer = nameOrContext(extraCust[1]);
        extra = extra.slice(0, extraCust.index).trim();
      }
    }

    // Extrae método embebido en first: «120 a Pedro en efectivo por recarga»
    let inlineMethod: DraftIntent["method"] | undefined;
    const midMethod = /\s+(?:en|con|mediante)\s+(cod[ií]|qr|efectivo)(?=\s+(?:por|de|para|a)\b|$)/iu.exec(first);
    if (midMethod) {
      const tok = plain(midMethod[1]);
      inlineMethod = tok === "qr" || tok === "codi" ? "codi" : methodSlot(tok);
      first = (first.slice(0, midMethod.index) + " " + first.slice(midMethod.index + midMethod[0].length)).trim();
    }

    // Extrae cliente embebido: «350 pesos a Juan por reparación» o «350 a Juan»
    let parsedCustomer: string | undefined;
    let parsedConcept: string | undefined;
    let parsedAmount: string | undefined;

    const anticipo = stripAnticipoAmount(first.replace(/\s+(?:para|a)\s+[\p{L}.' ]+$/iu, "").trim());
    if (anticipo.amount && anticipo.concept) {
      const trailingC = extractTrailingCustomer(first);
      parsedAmount = anticipo.amount;
      parsedConcept = anticipo.concept;
      parsedCustomer = trailingC.customer;
    } else {
      const amtCustConcept = /^(.+?)\s+(?:a|para)\s+(?:el cliente |la clienta )?(.+?)\s+(?:por|de)\s+(.+)$/iu.exec(first);
      const amtCustOnly = !amtCustConcept ? /^(.+?)\s+(?:a|para)\s+(?:el cliente |la clienta )?(.+)$/iu.exec(first) : null;
      if (amtCustConcept && spokenAmount(amtCustConcept[1])) {
        parsedAmount = spokenAmount(amtCustConcept[1]);
        parsedCustomer = nameOrContext(amtCustConcept[2]);
        parsedConcept = amtCustConcept[3].trim();
      } else if (amtCustOnly && spokenAmount(amtCustOnly[1]) && !/\b(?:por|de)\b/i.test(amtCustOnly[1])) {
        parsedAmount = spokenAmount(amtCustOnly[1]);
        parsedCustomer = nameOrContext(amtCustOnly[2]);
      } else {
        const sale = /^(.+?)(?:\s+(?:por|de)\s+(.+?))?(?:\s+para\s+(?:el cliente |la clienta )?(.+?))?$/iu.exec(first);
        if (!sale) return { kind: "unsupported" };
        parsedAmount = spokenAmount(sale[1]);
        parsedConcept = sale[2]?.trim();
        parsedCustomer = nameOrContext(sale[3]);
      }
    }

    const previous = extra && /^(.+?)(?:\s+(?:del|de su|de mi)\s+adeudo)(?:\s+(?:de\s+)?(.+))?$/iu.exec(extra);
    const allocation = previous ? spokenAmount(previous[1]) : undefined;
    const fullDebt = Boolean(extra && /^(?:lo que me debia|su adeudo anterior|todo el adeudo)$/.test(plain(extra)));
    if (extra && !allocation && !fullDebt) return { kind: "unsupported" };

    const resolvedMethod = headImpliesCodi
      ? "codi"
      : trailingMethod.method ?? leadingMethod ?? inlineMethod;

    return intent("checkout", {
      amount: parsedAmount,
      concept: parsedConcept,
      customer: parsedCustomer ?? compoundCustomer,
      method: resolvedMethod,
      composed: Boolean(extra),
      allocation,
      debtOnly: /^c[óo]brale$/iu.test(head) && !parsedConcept && !extra,
      debtConcept: previous ? previous[2]?.trim() : undefined,
    });
  }

  // 12. ACLARACIONES Y CORRECCIONES DE TURNO
  const revision = /^(?:mejor que sean|cambia el importe a|corrige el importe a) (.+)$/iu.exec(text)
    ?? /^quise decir (.+?) de (?:abono|adeudo|cobro), no .+$/iu.exec(text);
  if (revision) return { kind: "clarify", fields: { amount: spokenAmount(revision[1]) } };
  const details = /^(?:por (.+?),? )?(?:que )?(?:vence|venza|vencer[aá])(?: el)? (.+)$/iu.exec(text);
  if (details) return { kind: "clarify", fields: { concept: details[1], due: dateSlot(details[2], today) } };
  const amountAndConcept = /^(?:son\s+|es\s+)?(.+?)\s*(?:por|,)\s+(.+)$/iu.exec(text);
  if (amountAndConcept && spokenAmount(amountAndConcept[1])) return { kind: "clarify", fields: { amount: spokenAmount(amountAndConcept[1]), concept: amountAndConcept[2].trim() } };
  // «De 400», «Por 350 pesos», «Son 75»: respuesta con solo el importe (2.3). Va antes del concepto para no leer «400» como concepto.
  const bareAmount = /^(?:de|por|son|es|serian|seran|fueron|el importe es|la cantidad es)\s+(.+)$/iu.exec(text);
  if (bareAmount && spokenAmount(bareAmount[1])) return { kind: "clarify", fields: { amount: spokenAmount(bareAmount[1]) } };
  // «Para el lunes», «Al viernes»: fecha, no cliente.
  const dueOnly = /^(?:para|al?)\s+(?:el\s+)?(.+)$/iu.exec(text);
  if (dueOnly && dateSlot(dueOnly[1], today)) return { kind: "clarify", fields: { due: dateSlot(dueOnly[1], today) } };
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
  const amount = spokenAmount(text.replace(/^(?:son|es|serian|seran|fueron|el importe es|la cantidad es)\s+/iu, ""));
  if (amount) return { kind: "clarify", fields: { amount } };
  return { kind: "unsupported" };
}

/** Resuelve respuestas breves y directas cuando la conversación está esperando una aclaración o selección. */
export function resolveContextualFollowup(instruction: string, today: string, slots: Slots): Plan {
  const base = interpretInstruction(instruction, today);
  if (base.kind === "blocked" || base.kind === "cancel") return base;
  const text = clean(normalizeSpeech(instruction)).replace(/^[¿¡]+|[?!.,;]+$/g, "");
  const key = plain(text);
  // «De Beto» responde al cliente que falta; «De la renta» al concepto que falta (2.3).
  const ofWhat = /^del?\s+(.+)$/iu.exec(text);
  if (ofWhat && slots.pending && !spokenAmount(ofWhat[1]) && !dateSlot(ofWhat[1], today)) {
    const pending = slots.pending;
    const wantsCustomer = (!pending.customer && !slots.customer && ["debt", "payment", "agreementPromise", "agreementPlan", "agreementChange"].includes(pending.operation))
      || Boolean(slots.missingFields?.includes("customer"));
    const name = nameOrContext(ofWhat[1]);
    // Sin mayúscula (dictado), un adeudo o cobro sin concepto recibe el texto como concepto; un abono no tiene concepto.
    if (wantsCustomer && name && /^[\p{L}.' ]{2,60}$/u.test(ofWhat[1])
      && (/^\p{Lu}/u.test(ofWhat[1]) || !["debt", "checkout"].includes(pending.operation) || pending.concept)) return { kind: "clarify", fields: { customer: name } };
    if (!pending.concept && ["debt", "checkout"].includes(pending.operation) && ofWhat[1].length <= 120) {
      return { kind: "clarify", fields: { concept: (/^del\s/i.test(text) ? "el " : "") + ofWhat[1].trim() } };
    }
  }
  if (slots.selection && Object.hasOwn(ordinalChoices, key)) {
    return { kind: "choice", index: ordinalChoices[key] };
  }
  if (base.kind !== "unsupported") return base;
  if (!text) return base;

  const pending = slots.pending;
  if (!pending) return base;

  // Continuación explícita de un borrador pendiente («Sí, anótalo», «Sí, regístralo»):
  // nunca autoautoriza una tarjeta de VARK Confirm (solo sigue completando el borrador pendiente).
  if (/^si,\s*(?:anotalo|registralo|guardalo|preparalo|apuntalo|hazlo)$/i.test(key) && !slots.review) {
    const { operation: _op, ...rest } = pending;
    void _op;
    return { kind: "clarify", fields: rest };
  }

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
    // El servidor no encontró la ficha dictada: un nombre nuevo sustituye al anterior.
    (pending.operation !== "customers" && Boolean(slots.missingFields?.includes("customer"))) ||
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
  const allowed = ["customer", "amount", "relativeAmount", "concept", "due", "method", "debtConcept", "debtIndex", "allocation", "composed", "debtOnly", "lastWeek", "upcoming", "period", "reference", "agreementCount", "frequency"];
  if (!Object.entries(input).every(([key, value]) => key === "operation" && withOperation
    || allowed.includes(key) && (value === undefined || ((key === "composed" || key === "debtOnly" || key === "lastWeek" || key === "upcoming")
      ? typeof value === "boolean"
      : key === "debtIndex"
        ? Number.isInteger(value) && Number(value) >= 0 && Number(value) < 5
        : typeof value === "string" && value.length <= 128)))) return false;
  if (input.method !== undefined && !["efectivo", "transferencia", "otro", "codi"].includes(String(input.method))) return false;
  if (input.relativeAmount !== undefined && !["half", "remaining", "full"].includes(String(input.relativeAmount))) return false;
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
