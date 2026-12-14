// VARK Intelligence 2.2 · Marco semántico de la instrucción.
//
// El intérprete de `language.ts` reconoce plantillas de oración completa. Cuando ninguna plantilla coincide,
// este módulo analiza la oración por partes: tipo de acto (consulta o escritura), objeto comercial
// (adeudo, cliente, abono, cobro) y entidades (cliente, importe, concepto, vencimiento).
// Solo propone intenciones con datos presentes en la instrucción actual. Nunca ejecuta nada:
// las escrituras siguen pasando por las herramientas del servidor y por VARK Confirm.

import {
  dateSlot,
  nameOrContext,
  normalizeSpeech,
  plain,
  spokenAmount,
  stripPoliteOpening,
  type DraftIntent,
  type Plan,
} from "./language.ts";

export type SpeechAct = "read" | "write" | "statement" | "none";
export type CommercialObject = "debt" | "customer" | "payment" | "checkout" | "agreement" | "report";

export type Frame = {
  act: SpeechAct;
  question: boolean;
  objects: CommercialObject[];
  /** Verbo de escritura que encabeza la instrucción (sin acentos), si existe. */
  verb?: string;
  customer?: string;
  amount?: string;
  /** Hay más de un importe distinto, o un importe con formato ambiguo («1,500» sin decimales). */
  amountIssue?: "multiple" | "format";
  concept?: string;
  due?: string;
  /** La instrucción pide modificar un registro existente. */
  update?: boolean;
  /** Se mencionan clientes alternativos («a Gerardo o a Luis»): nunca se elige uno. */
  customerIssue?: "alternatives";
  /** Referencia a otra operación del mismo tipo («también», «otro», «ahora»). */
  additional?: boolean;
  /** Método explícito: «con CoDi», «un QR», «en efectivo», «por transferencia». */
  method?: DraftIntent["method"];
  /** Importe relativo de un abono: «la mitad», «el resto», «ya pagó», «liquidó». */
  relative?: DraftIntent["relativeAmount"];
  /** «Juan no me debe nada»: la oración niega la deuda o el pago. */
  negated?: boolean;
};

const dayToken = "(?:hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\\d{4}-\\d{2}-\\d{2}|en \\d{1,2} dias|dentro de \\d{1,2} dias)";

const s = "(?:r|rle|rlo|rla|le|lo|la|me|melo|s)?";
const writeVerb = new RegExp(
  `^(?:(?:tambien|ahora|ademas|y|otra vez|de nuevo)\\s+)*(registra${s}|anota${s}|apunta${s}|agrega${s}|guarda${s}|crea${s}|anad(?:e|ir|ele)|carga${s}|fia${s}|pon(?:le|me|er|erle|las|los)?|echa${s}|mete${s}|sube${s}|suma${s}|abona${s}|descuenta${s}|actualiza${s}|modifica${s}|cambia${s}|(?:da|dar|dale|darle|darlo|darla|dame|damela|damelo)\\s+de\\s+alta|cobra${s}|genera${s}|haz(?:me|le)?|hace(?:r|rme|rle)|realiza${s}|prepara${s}|saca${s}|solicita${s}|manda(?:me)?\\s+(?:un|el)\\s+(?:cobro|qr))\\b`,
);
/** Verbos que, junto a un cobro o QR, piden preparar una solicitud de pago. */
const checkoutVerb = /^(?:cobra|genera|haz|hace|realiza|prepara|saca|solicita|crea|manda)/;
const readVerb =
  /^(?:(?:y|tambien|ahora)\s+)*(?:muestra(?:me)?|ensena(?:me)?|consulta(?:r|me)?|revisa(?:r|me)?|busca(?:r|me)?|encuentra(?:me)?|localiza(?:me)?|pasame|tienes|ver|veo|dame|dime|lista(?:r|me)?|cuales|cual|cuanto|cuantos|cuanta|quien|quienes|que|como|cuando|donde|tengo|hay)\b/;

// «a la cuenta de Pedro» es el fiado del comercio: cargar un importe a lo que debe el cliente.
const debtNoun = /\b(?:adeudos?|deudas?|fiad[oa]s?|fie|credito|lo que (?:me )?debe|debe|deben|debia|debiendo|deber|deberme|quedo a deber|quedo pendiente|pendiente de pago|(?:a|en) (?:la|su) cuenta|a cuenta de)\b/;
const customerNoun = /\b(?:client[ea]s?|alta|ficha|directorio|telefono|correo|nombre del cliente)\b/;
// «paga el lunes» es una promesa, no un abono: el verbo en presente o futuro no cuenta como pago recibido.
const paymentNoun = /\b(?:abono|abonos|abon\w+|pago|pagos|descuent\w*|liquid[oó]|deposit\w*|transfiri\w*)\b/;
const checkoutNoun = /\b(?:cobro|cobros|cobra\w*|codi|qr|solicitud de pago|solicitar un pago|solicita un pago|me pague(?:n)?|pagar con codi)\b/;
const agreementNoun = /\b(?:acuerdos?|promesas?|compromisos?|plan de pagos)\b/;
const reportNoun = /\b(?:ingresos?|corte|resumen|reportes?|cartera|estadisticas?)\b/;

// Palabras que no pueden formar un nombre de cliente.
const notName = new Set([
  "un", "una", "uno", "el", "la", "lo", "los", "las", "que", "con", "por", "de", "del", "mi", "mis", "su", "sus", "tu", "tus",
  "adeudo", "adeudos", "deuda", "deudas", "fiado", "pesos", "peso", "mxn", "cliente", "clientes", "clienta", "clientas", "nuevo", "nueva",
  "ficha", "lista", "directorio", "pago", "pagos", "abono", "cobro", "concepto", "vence", "venza", "hoy", "manana", "y", "o", "me", "le",
  "se", "es", "son", "esta", "este", "eso", "esa", "ese", "otro", "otra", "mismo", "misma", "todo", "todos", "alguien", "nadie",
  "quien", "cuanto", "debe", "deber", "debiendo", "reparacion", "mercancia", "servicio", "venta",
  "en", "al", "nombre", "credito", "cuenta", "algo", "esto", "llama", "llamado", "llamada", "como", "ya", "si", "no", "tambien", "ahora",
  "cobrar", "cobrarle", "pagar", "pagarme", "pagarle", "recibir", "registrar", "comprar", "vender", "cobros", "qr", "codi", "efectivo", "transferencia",
  "mismo", "anterior", "segundo", "primero", "favor", "dinero", "hoy",
]);
// Partículas que sí aparecen dentro de nombres propios («María de la Luz», «Juan de los Santos»).
const nameConnectors = new Set(["de", "la", "del", "los", "las", "y"]);
const numberWord = new RegExp(`^${"(?:cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\\w+|veinti\\w+|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|mil)"}$`);

/** Un cliente que produjo una plantilla y contiene importes, verbos o palabras de la operación no es un nombre. */
function implausibleName(raw: string) {
  const tokens = plain(raw).replace(/[,;:]/g, " ").split(/\s+/).filter(Boolean);
  return /\d/.test(raw) || tokens.some(token => (notName.has(token) && !nameConnectors.has(token)) || numberWord.test(token));
}

const wordAmount =
  "(?:cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\\w+|veinti\\w+|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|mil)";
const wordAmountSpan = new RegExp(`\\b${wordAmount}\\b(?:\\s+(?:y\\s+|con\\s+|punto\\s+)?${wordAmount}\\b)*(?:\\s+(?:pesos?|mxn)\\b)?`, "g");
const digitAmountSpan = /(?<![\w.,])\$?\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:pesos?|mxn)\b)?/g;

type Span = { start: number; end: number };

/** Sustituye un tramo por espacios conservando los índices para recortar el texto original. */
function blank(value: string, span: Span) {
  return value.slice(0, span.start) + " ".repeat(span.end - span.start) + value.slice(span.end);
}

const tidy = (value: string) => value.replace(/\s+/g, " ").replace(/^[\s,.;:]+|[\s,.;:]+$/g, "").trim();

function validName(raw: string | undefined) {
  if (!raw) return undefined;
  const value = tidy(raw);
  const tokens = plain(value).split(/\s+/).filter(Boolean);
  if (!tokens.length || tokens.length > 4) return undefined;
  if (tokens.some(token => notName.has(token) || !/^[a-zñ.']{2,}$/.test(token))) return undefined;
  return nameOrContext(value);
}

/**
 * «dos cajas», «3 refrescos»: una cifra seguida de un sustantivo en plural cuenta piezas, no dinero.
 * «200 pesos», «500 varos», «350 por…» y «200 de…» siguen siendo importes.
 */
function isQuantity(key: string, end: number) {
  const next = /^\s+([a-zñ]+)/.exec(key.slice(end))?.[1];
  return Boolean(next && /s$/.test(next) && !/^(?:pesos|varos|mxn|mas|menos|centavos|dias)$/.test(next));
}

/** Extrae importes de la instrucción. Los importes con coma de miles y sin decimales se tratan como formato ambiguo. */
function extractAmount(key: string): { amount?: string; issue?: Frame["amountIssue"]; spans: Span[] } {
  const found = new Set<string>();
  const spans: Span[] = [];
  let issue: Frame["amountIssue"];
  for (const match of key.matchAll(digitAmountSpan)) {
    const token = match[0];
    const span = { start: match.index, end: match.index + token.length };
    // «1,500» y «2,500»: en México la coma con tres cifras separa millares. «1,50» o «1,5000» siguen sin importe.
    const thousands = /^\$?\s?(\d{1,3}(?:,\d{3})+)(?:\s*(?:pesos?|mxn))?$/.exec(token.trim());
    if (thousands) {
      const parsed = spokenAmount(thousands[1].replaceAll(",", ""));
      if (parsed) found.add(parsed);
      else issue = "format";
      spans.push(span);
      continue;
    }
    if (/^\d+,\d+/.test(token.trim())) {
      issue = "format";
      spans.push(span);
      continue;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(token.trim())) continue;
    if (isQuantity(key, match.index + token.length)) continue;
    const parsed = spokenAmount(token.trim());
    if (parsed) {
      found.add(parsed);
      spans.push(span);
    }
  }
  for (const match of key.matchAll(wordAmountSpan)) {
    const token = match[0].trim();
    if (/^(?:un|una|uno)$/.test(token)) continue;
    if (isQuantity(key, match.index + match[0].length)) continue;
    const parsed = spokenAmount(token);
    if (parsed) {
      found.add(parsed);
      spans.push({ start: match.index, end: match.index + match[0].length });
    }
  }
  if (found.size > 1) return { issue: "multiple", spans };
  if (issue) return { issue, spans };
  return { amount: [...found][0], spans };
}

function extractDue(key: string, today: string): { due?: string; span?: Span } {
  const re = new RegExp(
    `(?:,?\\s*(?:y\\s+)?(?:que\\s+)?(?:vence|venza|vencera|con vencimiento|vencimiento|a pagar|para pagar(?:lo|la)?|(?:me\\s+)?pague|(?:me\\s+)?pagara|(?:me\\s+)?paga|(?:me\\s+)?liquida|va a pagar)(?:\\s+(?:el|para el|al|en))?|\\s+para\\s+(?:el\\s+)?)\\s*\\b(${dayToken})\\b`,
  );
  const match = re.exec(key);
  if (!match) return {};
  const due = dateSlot(match[1], today);
  return due ? { due, span: { start: match.index, end: match.index + match[0].length } } : {};
}

/** Normaliza el texto y produce dos versiones alineadas: original (para recortar nombres) y sin acentos (para analizar). */
function prepare(instruction: string) {
  const original = stripPoliteOpening(
    normalizeSpeech(instruction).normalize("NFC").replace(/^[\s¿¡]+|[\s?!.,;]+$/g, ""),
  )
    // «Oye, ¿me haces…?»: tras quitar el saludo puede quedar el signo de apertura.
    .replace(/^[\s¿¡]+/u, "")
    // Cortesía e intención indirecta: «me ayudas a cobrar», «me haces el favor de», «quería ver si puedes».
    .replace(/^(?:[eé]chame (?:la|una) mano con|ay[uú]dame con|me ayudas con|me echas la mano con|me ayudas a|ay[uú]dame a|me haces el favor de|hazme el favor de|haz el favor de|me har[ií]as el favor de|quer[ií]a ver si (?:me )?puedes|crees que puedas|ser[ií]a posible|puedes|me puedes|podr[ií]as|me podr[ií]as)\s+/iu, "")
    .replace(/^(?:hay que|tengo que|tienes que|vamos a|ocupo|ocupas|necesito)\s+/iu, "");
  let key = plain(original);
  // Si la normalización cambió la longitud, se analiza y recorta sobre la versión sin acentos.
  const text = key.length === original.length ? original : key;
  key = key.replace(/[¿¡]/g, " ");
  return { text, key };
}

export function analyzeFrame(instruction: string, today: string): Frame {
  const question = /[¿?]/.test(instruction);
  const { text, key } = prepare(instruction);
  const objects: CommercialObject[] = [];
  if (debtNoun.test(key)) objects.push("debt");
  if (customerNoun.test(key)) objects.push("customer");
  if (paymentNoun.test(key)) objects.push("payment");
  // «que me pague el viernes» junto a un fiado es el vencimiento del adeudo, no un cobro nuevo.
  if (checkoutNoun.test(key) && !(objects.includes("debt") && !/\b(?:cobro|cobros|cobra\w*|codi|qr|solicitud de pago|solicita\w* (?:un )?pago)\b/.test(key))) objects.push("checkout");
  if (agreementNoun.test(key)) objects.push("agreement");
  if (reportNoun.test(key)) objects.push("report");

  const write = writeVerb.exec(key);
  const statement = (/^(?:que\s+)?[a-zñ.' ]{2,60}?\s+(?:me\s+)?(?:debe|deben|quedo (?:a )?deber(?:me)?|quedo debiendo|me quedo a deber|se llevo fiado|tiene un adeudo)\b/.test(key)
    && !/^(?:cuanto|cuanta|quien|quienes|cual|como)\b|^que\s+(?:me|le|te|nos)\b/.test(key))
    || /^(?:le\s+|les\s+)?(?:fie|di fiado|deje fiado)\b/.test(key)
    || /^[a-zñ.' ]{2,40}?\s+se llevo\b.*\b(?:fiad[oa]s?|quedo (?:a )?deber|quedo debiendo|a credito)\b/.test(key)
    || /^(?:me\s+)?quedo (?:a )?deber(?:me)?\b/.test(key);
  // «Juan no me debe nada», «No me ha pagado Pedro»: una negación nunca es un registro.
  const negated = /\bno\s+(?:me\s+|le\s+|nos\s+)?(?:debe|deben|ha pagado|han pagado|pago|abono|dio|ha dado|quedo|ha abonado)\b|\b(?:nunca|jamas)\s+(?:me\s+)?(?:pago|debe|dio)\b|\bdebe nada\b/.test(key);
  // «Que Juan me debe 400» es un dictado declarativo; el «que» inicial no es una pregunta.
  const read = readVerb.test(key) && !(statement && /^que\s/.test(key));
  // Un verbo de consulta al inicio («Enséñame lo que debe Rubén») manda sobre la forma declarativa.
  const act: SpeechAct = negated && !write ? "read" : write ? "write" : statement && !question && !read ? "statement" : read || question ? "read" : "none";
  const additional = /^(?:(?:y|ahora)\s+)?(?:tambien|ademas|otra vez|de nuevo)\b|\b(?:otro|otra)\s+(?:adeudo|deuda|abono|de|por)\b|\botr[oa]\s+(?:de\s+)?\d/.test(key);
  const update = Boolean(write && /^(?:actualiza|modifica|cambia)/.test(write[1]));

  let working = key;
  const dueInfo = extractDue(working, today);
  if (dueInfo.span) working = blank(working, dueInfo.span);
  const amountInfo = extractAmount(working);
  for (const span of amountInfo.spans) working = blank(working, span);

  // Método: «con CoDi» es método, no concepto. Se retira del texto antes de buscar concepto y cliente.
  let method: Frame["method"];
  for (const match of working.matchAll(/\b(?:con|en|por|mediante|via|usando|a traves de)\s+(?:un\s+|el\s+)?(codi|qr|codigo qr|codigo(?!\s+postal)|efectivo|transferencia|deposito)\b/g)) {
    const token = match[1];
    method = /^(?:codi|qr|codigo)/.test(token) ? "codi" : token === "efectivo" ? "efectivo" : "transferencia";
    working = blank(working, { start: match.index, end: match.index + match[0].length });
  }
  if (!method && /\b(?:un|el|tu|mi)\s+(?:codigo\s+)?qr\b|\bqr\b/.test(working) && /\bqr\b/.test(key)) method = "codi";
  // «Haz un cobro CoDi de 330»: CoDi explícito sin preposición. «sin CoDi» no cuenta.
  if (!method && /\bcodi\b/.test(working) && !/\b(?:sin|no)\s+(?:\w+\s+){0,2}codi\b/.test(key)) {
    method = "codi";
    working = working.replace(/\bcodi\b/g, "    ");
  }
  // Importes relativos de abono.
  const relative: Frame["relative"] = /\bla mitad\b/.test(key) ? "half"
    : /\b(?:el resto|lo que falta|lo restante)\b/.test(key) ? "remaining"
      : /\b(?:liquid[oó]|ya (?:me )?pag[oó]|pag[oó] todo|me pag[oó] completo|saldo su (?:deuda|cuenta)|todo lo que (?:me )?debia)\b/.test(key) ? "full" : undefined;

  // Cliente: el orden importa; las formas más específicas van primero.
  let customer: string | undefined;
  // Prueba cada aparición del marcador («a crédito … para María»): la primera no siempre es el cliente.
  const pick = (re: RegExp, group = 1) => {
    if (customer) return;
    const anchored = re.source.startsWith("^");
    for (let offset = 0; offset < working.length;) {
      const match = re.exec(working.slice(offset));
      if (!match || match[group] === undefined) return;
      const start = offset + match.index + match[0].indexOf(match[group]);
      customer = validName(text.slice(start, start + match[group].length));
      if (customer || anchored) return;
      offset += match.index + 1;
    }
  };
  const stop = "(?=\\s+(?:por|de|con|que|y|en|como|a|lo|la|el|su|sus)\\b|\\s{2,}|\\s*(?:,|$))";
  // «lo que debe Pedro», «a la cuenta de Pedro», «a nombre de Pedro»
  pick(new RegExp(`\\blo que (?:me )?(?:debe|debia)\\s+([a-zñ.' ]{2,60}?)${stop}`));
  pick(new RegExp(`\\b(?:a la cuenta de|en la cuenta de|a cuenta de|al adeudo de|a nombre de|(?:el|la) (?:fiado|adeudo|deuda|cuenta) de)\\s+([a-zñ.' ]{2,60}?)${stop}`));
  // «Quedó a deberme Nacho 200», «Me debe 300 Juan» (verbo antes del sujeto).
  pick(/^(?:me\s+)?quedo (?:a )?deber(?:me)?\s+([a-zñ.' ]{2,40}?)(?=\s{2,}|\s+(?:de|del|por)\b|\s*$)/);
  // «Cóbrale lo de la comida a Nacho, son 180»: el nombre termina en la coma.
  pick(/\s(?:para|a|al)\s+([a-zñ.' ]{2,40}?)\s*,/);
  // «Dale de alta a Tomás», «la ficha de Mónica», «se llama Diana», «cliente: Fernanda»
  pick(new RegExp(`\\bde alta\\s+(?:a|al cliente|a la clienta)\\s+([a-zñ.' ]{2,60}?)${stop}`));
  pick(/\bficha (?:nueva )?(?:de|para)\s+([a-zñ.' ]{2,60}?)\s*$/);
  pick(/\b(?:se llama|llamad[oa])\s+([a-zñ.' ]{2,60}?)\s*$/);
  pick(/\bclient[ea](?:\s+nuev[oa])?\s*[:,]\s*([a-zñ.' ]{2,60}?)\s*$/);
  // «Me debe 300 Juan»
  pick(/^(?:que\s+)?me\s+(?:debe|debia|quedo (?:a )?deber|quedo debiendo)\s+([a-zñ.' ]{2,60}?)\s*$/);
  // «Juan me debe…», «Anota que Juan quedó debiendo…»
  pick(/^(?:(?:registra|anota|apunta|agrega|guarda|pon)\w*\s+)?(?:que\s+)?([a-zñ.' ]{2,60}?)\s+(?:me\s+)?(?:debe|deben|quedo (?:a )?deber(?:me)?|quedo debiendo|me quedo a deber|se llevo fiado|tiene un adeudo)\b/);
  // «Apunta en el cuaderno que Polo debe 210»: el sujeto sigue a «que» en medio de la oración.
  pick(/\bque\s+([a-zñ.' ]{2,40}?)\s+(?:me\s+)?(?:debe|deben|quedo (?:a )?deber(?:me)?|quedo debiendo|se llevo fiado)\b/);
  // «Que Juan me pague 350», «Juan se llevó mercancía», «Juan me dio 200», «Juan abonó», «Juan liquidó»
  pick(/^(?:(?:registra|anota|apunta)\w*\s+)?(?:que\s+)?([a-zñ.' ]{2,60}?)\s+(?:ya\s+)?(?:me\s+)?(?:pague|paguen|se llevo|dio|abono|pago|liquido|deposito|transfirio|me acaba de pagar)\b/);
  // «cobrarle a Juan», «cóbrale a Juan»
  pick(new RegExp(`\\bcobra(?:r)?le\\s+a\\s+([a-zñ.' ]{2,60}?)${stop}`));
  // «Registra a Juan con un adeudo…», «Pon a María 300 de…»
  pick(/^(?:(?:tambien|ahora|ademas|y)\s+)*\S+\s+(?:como\s+(?:nuev[oa]\s+)?client[ea]\s+)?(?:a|al|al cliente|a la clienta)\s+([a-zñ.' ]{2,60}?)(?=\s+(?:con|un|una|que|por|de|en|a|como|y)\b|\s{2,}|\s*$)/);
  // «… para Juan», «… a Juan» al final
  pick(/\s(?:para|a)\s+(?:el cliente |la clienta |mi cliente |mi clienta )?([a-zñ.' ]{2,60}?)\s*$/);
  // «… para Juan por reparación»
  pick(/\s(?:para|a)\s+(?:el cliente |la clienta )?([a-zñ.' ]{2,40}?)(?=\s+(?:por|de|que|con)\b)/);
  // «un pago de 200 de María», «el abono de Pedro»
  if (/\b(?:pago|abono)\b/.test(key)) pick(/\b(?:pago|abono)\s+(?:de\s+)?\s*de\s+([a-zñ.' ]{2,60}?)\s*$/);

  // Concepto: «por X», «de concepto X», o «<importe> de X».
  let concept: string | undefined;
  const conceptRe = [
    /\b(?:por concepto de|(?:con |de |y )?(?:el )?concepto(?:\s+(?:de|es))?)\s*:?\s+(.+?)(?=\s+(?:para|a)\s+[a-zñ]|\s{2,}|$)/,
    /\bpor\s+(?!(?:el|la|los|las)?\s*(?:adeudo|deuda|importe|monto)\b)(.+?)(?=\s+(?:para|a)\s+[a-zñ]|\s{2,}|$)/,
  ];
  for (const re of conceptRe) {
    const match = re.exec(working);
    if (!match) continue;
    const start = match.index + match[0].indexOf(match[1]);
    const candidate = tidy(text.slice(start, start + match[1].length));
    if (candidate && !/^(?:pesos?|mxn|favor)$|^(?:y|e|que|pero)\b/i.test(plain(candidate)) && plain(candidate) !== plain(customer ?? "")) {
      concept = candidate.replace(/^del\s+/i, "");
      break;
    }
  }
  if (!concept && customer) {
    // «Le fié 90 a Memo de cigarros»: el concepto cierra la oración después del cliente.
    const escaped = plain(customer).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp(`\\b(?:a|para|al)\\s+${escaped}\\s+(?:de|por)\\s+(?!(?:adeudo|deuda|fiado|credito|pesos?)\\b)([a-zñ][a-zñ ]{1,60}?)\\s*$`).exec(working);
    if (match) {
      const offset = match.index + match[0].lastIndexOf(match[1]);
      concept = tidy(text.slice(offset, offset + match[1].length));
    }
  }
  if (!concept && amountInfo.spans.length) {
    // «Anota una reparación de 350», «Juan se llevó mercancía por 500»: el concepto va antes del importe.
    const start = Math.min(...amountInfo.spans.map(span => span.start));
    const before = working.slice(0, start);
    const match = /(?:^\S+\s+(?:un|una|el|la)\s+|\bse llevo\s+(?:un |una |unos |unas )?)([a-zñ][a-zñ ]{1,40}?)\s+(?:de|por)\s*$/.exec(before);
    if (match && !/^(?:adeudo|deuda|fiado|cobro|pago|abono|qr|cliente|clienta|solicitud|credito)\b/.test(match[1].trim())) {
      const offset = match.index + match[0].indexOf(match[1]);
      const candidate = tidy(text.slice(offset, offset + match[1].length));
      if (plain(candidate) !== plain(customer ?? "")) concept = candidate;
    }
  }
  if (!concept && amountInfo.spans.length) {
    // «200 de reparación»: el concepto sigue al importe y no es un sustantivo financiero.
    const after = working.slice(Math.max(...amountInfo.spans.map(span => span.end)));
    const match = /^\s+de\s+(?!(?:adeudo|deuda|fiado|credito|pesos?)\b)([a-zñ][a-zñ ]{1,60}?)(?=\s+(?:para|a)\s+[a-zñ]|\s{2,}|$)/.exec(after);
    if (match) {
      const offset = key.length - after.length + match.index + match[0].indexOf(match[1]);
      const candidate = tidy(text.slice(offset, offset + match[1].length));
      if (plain(candidate) !== plain(customer ?? "")) concept = candidate;
    }
  }

  return {
    act,
    question,
    objects,
    verb: write?.[1],
    customer,
    amount: amountInfo.amount,
    amountIssue: amountInfo.issue,
    concept,
    due: dueInfo.due,
    update,
    additional,
    method,
    relative,
    negated,
    customerIssue: /\b(?:a|para|al)\s+[a-zñ]{2,}(?:\s+[a-zñ]{2,})?\s+(?:o|u)\s+(?:a\s+|para\s+|al\s+)?[a-zñ]{2,}\b/.test(working)
      && !/\b(?:efectivo|transferencia)\b/.test(working) ? "alternatives" : undefined,
  };
}

const clean = (fields: Omit<DraftIntent, "operation">) =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as Omit<DraftIntent, "operation">;

/** Verbo cuyo significado comercial por sí solo es «cargar a cuenta» (fiado). */
const debtVerb = /^(?:anota|apunta|carga|fia|pon|sube|suma|echa)/;

export type SemanticDecision =
  | { kind: "plan"; plan: Plan; reason: string }
  | { kind: "clarify"; message: string; reason: string }
  | { kind: "unsupported"; message: string; reason: string }
  | { kind: "reject"; reason: string }
  /** Pregunta sobre lo que VARK sabe hacer («¿VARK puede generar cobros con CoDi?»), no una orden. */
  | { kind: "help"; topic: "cobros" | "adeudos" | "clientes" | "acuerdos" | "pagos" | "inicio"; reason: string }
  | { kind: "none" };

/** Un abono ya recibido se dice en pasado o con un verbo de registro sobre «pago/abono». */
// Sin acentos «pago» puede ser sustantivo o «pagó»: tras artículo o posesivo es sustantivo.
const receivedPayment = /\b(?:me\s+)?(?:dio|liquido|deposito|transfirio)\b|(?<!\b(?:un|el|del|de|su|otro|mi|al|ese|este|un solo)\s)\b(?:pago|abono)\b(?!\s+(?:de|del|por|recibido)\b)|\bme acaba de pagar\b|\bya (?:me )?pago\b|^(?:registra|anota|apunta|agrega|aplica)\w*\s+(?:un |el |otro )?(?:pago|abono)\b|^descuenta\w*\b|^abona\w*\b|^(?:registra|anota|apunta)\w*\s+(?:el resto|la mitad)\b/;
/** Un cobro pide dinero que todavía no llega: cobrar, QR, solicitud o «que me pague». */
const requestPayment = /\b(?:cobro|cobra\w*|qr|codi|solicitud de pago|solicita\w* (?:un |el )?pago|me paguen?|pagar con codi)\b/;
/** «¿Me haces un cobro…?», «¿me generas un QR…?»: preguntas que en la operación funcionan como órdenes. */
const requestQuestion = /^(?:me\s+)?(?:puedes|podrias|haces|harias|generas|preparas|sacas|mandas|ayudas|cobras|creas)\b/;

/**
 * Decide una operación a partir del marco semántico cuando las plantillas no reconocieron la oración.
 * Devuelve intenciones de escritura solo con verbo de escritura u oración declarativa de deuda, nunca con una pregunta.
 */
export function semanticDecision(instruction: string, today: string): SemanticDecision {
  const frame = analyzeFrame(instruction, today);
  const fields = { customer: frame.customer, amount: frame.amount, concept: frame.concept, due: frame.due };
  const has = (object: CommercialObject) => frame.objects.includes(object);

  if (frame.update && (has("debt") || has("customer") || has("payment"))) {
    return {
      kind: "unsupported",
      reason: "update_not_supported",
      message: "Todavía no puedo modificar un adeudo o una ficha desde el asistente. Ábrelo en Adeudos o Clientes para revisarlo. Aquí puedo registrar uno nuevo, un abono o consultar saldos.",
    };
  }

  const { key } = prepare(instruction);
  // «Anota cuánto me debe Juan» pregunta por un dato: sin importe no se interpreta como escritura.
  const interrogative = /\b(?:cuanto|cuanta|cuantos|quien|quienes)\b/.test(key) && !frame.amount;
  const writes = (frame.act === "write" || frame.act === "statement") && !interrogative;
  if (writes && frame.customerIssue) {
    return { kind: "clarify", reason: "alternative_customers", message: "Mencionaste más de un cliente. ¿A cuál le registro la operación?" };
  }
  if (writes && frame.amountIssue === "multiple") {
    return { kind: "clarify", reason: "multiple_amounts", message: "Mencionaste más de un importe. ¿Cuál es el importe exacto que quieres registrar?" };
  }

  // Corte del día con verbo de acción («Hazme el corte del día»).
  if (/^(?:dame|muestra(?:me)?|ver|hazme|haz|saca(?:me)?|prepara(?:me)?)\s+(?:el |un )?(?:corte|resumen)(?: de caja)?(?: del dia| de hoy| de como vamos)?$/.test(key)) {
    return { kind: "plan", reason: "read_summary", plan: { kind: "intent", intent: { operation: "summary" } } };
  }
  // CAPACIDAD: «¿VARK puede generar cobros mediante CoDi?» pregunta qué hace la app; «¿Puedes generar un cobro de 350?» es una orden.
  if (frame.question && !frame.amount && /\b(?:vark|la app|la aplicacion|el sistema|ustedes)\s+(?:puede|pueden|permite|sirve|acepta|hace)\b|\bse (?:puede|pueden)\b|\bes posible\b|^(?:y\s+)?(?:puedo|puede|pueden|sirve|sirves)\b/.test(key)) {
    const topic = has("checkout") ? "cobros" : has("debt") ? "adeudos" : has("customer") ? "clientes" : has("agreement") ? "acuerdos" : has("payment") ? "pagos" : "inicio";
    return { kind: "help", topic, reason: "capability_question" };
  }

  // ESCRITURA: abono ya recibido («Juan me dio 200», «Registra un pago de 200 de María», «Me acaba de pagar la mitad»).
  const paymentReceived = receivedPayment.test(key) && !/\b(?:me paguen?|cobra\w*|qr|solicit\w*)\b/.test(key)
    && !/\b(?:paga|pagara|va a pagar|prometio)\b/.test(key) && !interrogative;
  if (paymentReceived && (frame.act === "write" || frame.act === "statement" || frame.act === "none" || /^me\s/.test(key))) {
    const fields = clean({ customer: frame.customer, amount: frame.amount, relativeAmount: frame.amount ? undefined : frame.relative,
      method: frame.method === "codi" ? undefined : frame.method });
    return { kind: "plan", reason: "payment_received", plan: { kind: "intent", intent: { operation: "payment", ...fields } } };
  }

  // ESCRITURA: cobro nuevo («Hazme un cobro de 350», «Genera un QR por 350», «Necesito que Juan me pague 350 de reparación»).
  const asksPayment = requestPayment.test(key) && !has("debt") && !interrogative
    && (frame.act === "write" || frame.act === "none" || (frame.question && (requestQuestion.test(key) || /^(?:puedes|me puedes|podrias)\b/.test(plain(instruction).replace(/^[¿\s]+/, "")))))
    && (!frame.verb || checkoutVerb.test(frame.verb) || /\bcobra/.test(frame.verb) || /\bme paguen?\b/.test(key))
    && !(frame.question && !requestQuestion.test(key) && !frame.amount);
  if (asksPayment) {
    const fields = clean({ customer: frame.customer, amount: frame.amount, concept: frame.concept, method: frame.method });
    return { kind: "plan", reason: "checkout_request", plan: { kind: "intent", intent: { operation: "checkout", ...fields } } };
  }

  // ACUERDO: «Apunta que María paga mañana», «Juan me dijo que paga el viernes».
  const promise = /^(?:(?:apunta|anota|registra)\w*\s+que\s+)?([a-zñ.' ]{2,40}?)\s+(?:(?:me\s+)?(?:dijo|aviso|comento|prometio)\s+que\s+)?(?:me\s+)?(?:paga|pagara|va a pagar|liquida|me paga)\s+(.+)$/.exec(key);
  // El día al final («paga 85 el jueves») es la fecha prometida aunque el importe vaya en medio.
  const promisedDay = frame.due ?? (promise ? dateSlot(/\b(?:el\s+)?(hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\d{4}-\d{2}-\d{2})\s*$/.exec(promise[2])?.[1] ?? "", today) : undefined);
  if (promise && promisedDay && (frame.act === "write" || frame.act === "none" || frame.act === "statement")) {
    const { text } = prepare(instruction);
    const start = promise.index + promise[0].indexOf(promise[1]);
    const customer = validName(text.slice(start, start + promise[1].length));
    if (customer) {
      return { kind: "plan", reason: "agreement_promise", plan: { kind: "intent", intent: { operation: "agreementPromise", ...clean({ customer, amount: frame.amount, due: promisedDay }) } } };
    }
  }

  // ESCRITURA: adeudo. Requiere verbo de escritura u oración declarativa («Juan me debe 200»).
  // «Anota 90 para Carlos» es un fiado; sin cliente, «Anota 300» puede ser adeudo o abono y se pregunta.
  // «Registra 200 pesos para Juan por mercancía»: importe, cliente y un concepto de venta sin abono ni cobro es un cargo a su cuenta.
  const debtLike = has("debt") || (frame.act === "write" && frame.verb !== undefined && debtVerb.test(frame.verb)
    && Boolean(frame.amount || frame.amountIssue) && Boolean(frame.customer) && !has("payment") && !has("checkout") && !has("customer"))
    || (frame.act === "write" && Boolean(frame.amount && frame.customer && frame.concept) && /^(?:registra|agrega|guarda)/.test(frame.verb ?? "")
      && !has("payment") && !has("checkout") && !has("customer"));
  if (writes && debtLike && !has("payment") && !has("checkout") && !has("agreement")) {
    return { kind: "plan", reason: frame.act === "statement" ? "debt_statement" : "debt_write", plan: { kind: "intent", intent: { operation: "debt", ...clean(fields) } } };
  }

  // ESCRITURA: alta de cliente sin datos financieros («Guarda a Carlos en mis clientes»).
  if (frame.act === "write" && has("customer") && !frame.amount && !frame.amountIssue && !has("payment") && !has("checkout")) {
    return { kind: "plan", reason: "customer_write", plan: { kind: "intent", intent: { operation: "customers", ...clean({ customer: frame.customer }) } } };
  }
  if (frame.act === "write" && frame.verb && /^(?:da|dar|dale|darle|darlo|darla|dame|damela|damelo)\s+de\s+alta/.test(frame.verb) && !frame.amount) {
    return { kind: "plan", reason: "customer_write", plan: { kind: "intent", intent: { operation: "customers", ...clean({ customer: frame.customer }) } } };
  }

  if (writes && frame.act === "write") {
    // Verbo de registro sobre un objeto personal ajeno al negocio («Agrega una canción a mi playlist», «Anota mi cita»).
    const personalMatch = /\b(?:mi|mis|tu|tus)\s+([a-zñ]+)(?:\s+(?:de|del)\s+([a-zñ]+))?/.exec(key);
    // «mi lista de clientes» es del negocio; «mi lista del súper» no.
    const personal = personalMatch && personalMatch[1] === "lista" && personalMatch[2] && !/^(?:clientes|deudores|cobros|adeudos|precios)$/.test(personalMatch[2])
      ? [personalMatch[0], personalMatch[2]] : personalMatch;
    // Objetos del negocio, incluidos los que VARK aún no gestiona (inventario, facturas): esos reciben la guía de operación no disponible.
    const commercial = /^(?:client[ea]s?|adeudos?|deudas?|cuentas?|cobros?|ventas?|negocio|directorio|lista|cartera|abonos?|pagos?|caja|corte|fiados?|inventario|almacen|facturas?|productos?|mercancia|tienda|local|precios?|proveedores?)$/;
    if (personal && !commercial.test(personal[1]) && !frame.amount && !frame.objects.length) return { kind: "reject", reason: "personal_object" };
    // «Registra», «Anota 300», «Registra 500 para Pedro»: se pide el tipo de registro, no se rechaza.
    const residue = key
      .replace(writeVerb, " ")
      .replace(digitAmountSpan, " ")
      .replace(wordAmountSpan, " ")
      .replace(frame.customer ? new RegExp(`\\b(?:para|a)\\s+${plain(frame.customer).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`) : /$^/, " ")
      .replace(/\b(?:algo|esto|eso|un|una|pesos?|mxn|por favor|ahorita|rapido)\b/g, " ")
      .trim();
    if (!residue && !frame.objects.length) {
      return { kind: "clarify", reason: "bare_write", message: frameClarification(instruction, today) };
    }
  }

  // LECTURA: «Muéstrame los adeudos de María», «¿Juan tiene adeudos?»
  // «Dime los adeudos de Polo» llega como «los adeudos de Polo» tras quitar la cortesía: sin verbo ni importe, se prueban las consultas.
  if (frame.act === "read" || interrogative || (frame.act === "none" && (frame.question || !frame.amount))) {
    const { text } = prepare(instruction);
    const nameAt = (match: RegExpExecArray, group = 1) => {
      const start = match.index + match[0].indexOf(match[group]);
      return validName(text.slice(start, start + match[group].length));
    };
    const read = (operation: DraftIntent["operation"], customer?: string): SemanticDecision =>
      ({ kind: "plan", reason: "read_" + operation, plan: { kind: "intent", intent: { operation, ...clean({ customer }) } } });
    const history = /^(?:(?:muestra(?:me)?|ensena(?:me)?|dame|dime|ver|consulta(?:r)?|revisa(?:r)?|lista(?:r)?|cuales son)\s+)?(?:los |las |sus |el |la )?(?:adeudos?|deudas?|pendientes|cuentas|movimientos)\s+(?:pendientes\s+)?de\s+([a-zñ.' ]{2,60}?)(?:\s+(?:por|de)\s+.+)?$/.exec(key);
    if (history && nameAt(history)) return read("history", nameAt(history));
    const owed = /^(?:muestra(?:me)?|ensena(?:me)?|dime|dame|revisa(?:r)?|consulta(?:r)?)\s+(?:lo que|cuanto)\s+(?:me\s+)?(?:debe|debia)\s+([a-zñ.' ]{2,60}?)$/.exec(key);
    if (owed && nameAt(owed)) return read("balance", nameAt(owed));
    const balance = /^(?:cual es|dime|dame)\s+(?:el |su )?saldo(?: actual| pendiente)?\s+de\s+([a-zñ.' ]{2,60}?)$/.exec(key);
    if (balance && nameAt(balance)) return read("balance", nameAt(balance));
    if (/^(?:cuantos|que|cuales)\s+clientes\s+(?:me\s+)?(?:deben|tienen (?:adeudos|saldo))/.test(key)) return read("pendingCustomers");
    if (/^(?:(?:lista|dame|ver|muestra(?:me)?)(?: de)?\s+)?(?:mis|los)\s+adeudos(?: pendientes)?$/.test(key)) return read("receivables");
    if (/\b(?:adeudos?|deudas?|cuentas)\s+(?:vencid|atrasad)\w*/.test(key)) return { kind: "plan", reason: "read_overdue", plan: { kind: "intent", intent: { operation: "overdue", lastWeek: false } } };
    const find = /^(?:me\s+)?(?:buscas|encuentras|localizas)\s+(?:a\s+)?([a-zñ.' ]{2,60}?)$/.exec(key);
    if (find && nameAt(find)) return read("search", nameAt(find));
    if (/^(?:y\s+)?quien(?:es)?\s+(?:me\s+)?deben?(?:\s+(?:todavia|aun|dinero|algo|hoy))+$/.test(key)) return read("pendingCustomers");
    if (/^(?:y\s+)?(?:cuanto|que)\s+(?:llevo|he|tengo)\s+(?:cobrado|vendido|recibido)(?: hoy| esta semana)?$/.test(key)) {
      return { kind: "plan", reason: "read_income", plan: { kind: "intent", intent: { operation: "income", ...(/semana/.test(key) ? { period: "recent" as const } : {}) } } };
    }
    if (/^(?:y\s+)?(?:que|cuanto)(?: dinero)? (?:tengo|hay|me queda) pendiente (?:por|de) cobrar$/.test(key)) return read("receivables");
    if (/\b(?:adeudos?|deudas?|cuentas|pagos)\b.*\b(?:ya\s+)?(?:se\s+)?vencieron\b/.test(key)) return { kind: "plan", reason: "read_overdue", plan: { kind: "intent", intent: { operation: "overdue", lastWeek: false } } };
    if (/^(?:ya\s+)?(?:pagaron|pago|cayo|llego|entro)\s+(?:el\s+)?(?:ultimo\s+)?(?:cobro|pago|qr)\b/.test(key)) return read("status");
    const registered = /^(?:tienes|tengo|esta)\s+(?:registrad[oa]|dad[oa] de alta|guardad[oa])\s+(?:a\s+)?([a-zñ.' ]{2,60}?)$/.exec(key);
    if (registered && nameAt(registered)) return read("search", nameAt(registered));
    const owesBalance = /^(?:y\s+)?(?:que|cual|cuanto)\s+saldo\s+(?:tiene|trae|lleva)\s+([a-zñ.' ]{2,60}?)$/.exec(key)
      ?? /^(?:pasame|dame|dime|ensename|muestrame)\s+(?:el |su )?saldo(?: actual| pendiente)?\s+de\s+([a-zñ.' ]{2,60}?)$/.exec(key);
    if (owesBalance && nameAt(owesBalance)) return read("balance", nameAt(owesBalance));
    if (/^(?:y\s+)?quien(?:es)?\b.*\bmas\b.*\bdebe|\bmas me debe\b|\bdebe mas\b/.test(key)) return read("topDebtors");
    // «No me ha pagado Pedro», «Juan no me debe nada»: se consulta su saldo.
    if (frame.negated) {
      const negatedName = /^(?:y\s+)?([a-zñ.' ]{2,40}?)\s+no\s+/.exec(key) ?? /\b(?:pagado|debe|abonado|dado)\s+([a-zñ.' ]{2,40}?)$/.exec(key);
      const name = negatedName ? nameAt(negatedName) : undefined;
      return name ? read("balance", name) : { kind: "none" };
    }
    const card = /^(?:muestra(?:me)?|ensena(?:me)?|dame|ver|busca(?:me)?|encuentra(?:me)?|localiza)\s+(?:la ficha|los datos|el telefono|el numero|el correo|el contacto)\s+de\s+([a-zñ.' ]{2,60}?)$/.exec(key);
    if (card && nameAt(card)) return read("search", nameAt(card));
    const paid = /^(?:y\s+)?(?:cuanto|que)\s+(?:me\s+)?(?:ha abonado|ha pagado|abonos tiene|pagos ha hecho|me ha dado|lleva pagado)\s+([a-zñ.' ]{2,60}?)$/.exec(key)
      ?? /^(?:y\s+)?cuanto\s+me\s+ha\s+(?:abonado|pagado|dado)\s+([a-zñ.' ]{2,60}?)$/.exec(key);
    if (paid && nameAt(paid)) return read("history", nameAt(paid));
    if (/^(?:y\s+)?cuanto(?: dinero)? (?:tengo|hay|me queda) (?:pendiente|por cobrar)(?: de cobrar)?(?: en total)?$/.test(key)) return read("receivables");
    if (/^(?:y\s+)?cuanto(?: dinero)? (?:he recibido|recibi|me han pagado|me pagaron|ha entrado|entro)(?: hoy| esta semana)?$/.test(key)) {
      return { kind: "plan", reason: "read_income", plan: { kind: "intent", intent: { operation: "income", ...(/semana/.test(key) ? { period: "recent" as const } : {}) } } };
    }
    if (/\bclientes?\s+(?:mas\s+)?(?:atrasad|morosos|vencid)\w*/.test(key)) return { kind: "plan", reason: "read_overdue", plan: { kind: "intent", intent: { operation: "overdue", lastWeek: false } } };
    if (/^(?:que|cuales)\s+clientes?\s+(?:tienen|tiene|traen)\s+(?:pagos|saldos?|cuentas|adeudos)\s+pendientes?$/.test(key)) return read("pendingCustomers");
    if (/\b(?:que|cuales)\s+(?:pagos|adeudos|cuentas|cobros)\s+(?:se\s+)?vencen\b|\bque vence (?:hoy|manana|esta semana)\b/.test(key)) {
      return { kind: "plan", reason: "read_upcoming", plan: { kind: "intent", intent: { operation: "overdue", upcoming: true } } };
    }
    if (/\b(?:compromisos|acuerdos|promesas(?: de pago)?)\b/.test(key) && /^(?:que|cuales|muestra(?:me)?|ensena(?:me)?|ver|dame|consulta(?:r)?|revisa(?:r)?|lista)\b/.test(key)
      && !/\b(?:vencid|atrasad)\w*/.test(key)) {
      return read("agreementToday");
    }
    if (/\bproximos vencimientos\b|\b(?:adeudos?|deudas?|cuentas)\s+(?:que\s+)?vencen\b/.test(key)) return { kind: "plan", reason: "read_upcoming", plan: { kind: "intent", intent: { operation: "overdue", upcoming: true } } };
    if (/^(?:en total\s+)?cuanto(?: dinero)? me deben(?: en total| entre todos)?$/.test(key)) return read("receivables");
    if (/^(?:dame|muestra(?:me)?|ver|hazme|haz)\s+(?:el |un )?(?:corte|resumen)(?: de caja)?(?: del dia| de hoy| de como vamos)?$/.test(key)) return read("summary");
    const owns = /^(?:y\s+)?([a-zñ.' ]{2,60}?)\s+(?:tiene|trae)\s+(?:algun |algunos )?(?:adeudos?|deudas?|saldo(?: pendiente)?|algo pendiente)$/.exec(key);
    if (owns) {
      const customer = validName(text.slice(owns.index + owns[0].indexOf(owns[1]), owns.index + owns[0].indexOf(owns[1]) + owns[1].length));
      if (customer) return { kind: "plan", reason: "read_balance", plan: { kind: "intent", intent: { operation: "balance", customer } } };
    }
    const owes = /^(?:(?:y|anota|apunta|dime|revisa)\s+)?(?:que|cuanto)\s+(?:me\s+|le\s+)?(?:debe|debia)\s+(.+)$/.exec(key);
    if (owes) {
      const customer = validName(text.slice(key.length - owes[1].length));
      if (customer) return { kind: "plan", reason: "read_balance", plan: { kind: "intent", intent: { operation: "balance", customer } } };
    }
  }

  return { kind: "none" };
}

/** Pregunta de aclaración según lo que sí se entendió; sustituye la respuesta genérica de consulta. */
export function frameClarification(instruction: string, today: string): string {
  const frame = analyzeFrame(instruction, today);
  const has = (object: CommercialObject) => frame.objects.includes(object);
  if (frame.act === "write" || frame.act === "statement") {
    if (has("payment")) return "¿Quieres registrar un abono recibido? Dime de qué cliente, el importe y si fue en efectivo o transferencia.";
    if (has("checkout")) return "¿Quieres preparar un cobro? Dime el importe y el concepto.";
    if (has("agreement")) return "¿Quieres registrar un acuerdo de pago? Dime el cliente, el importe y la fecha.";
    if (frame.amount) return "¿Ese importe es un adeudo nuevo o un abono recibido? Dime también de qué cliente se trata.";
    return "¿Qué quieres registrar: un cliente, un adeudo o un abono?";
  }
  if (frame.act === "read") {
    if (has("debt")) return "¿De qué cliente quieres consultar los adeudos? También puedo mostrarte todo lo pendiente de cobrar.";
    if (has("payment") || has("checkout")) return "¿Qué cobro o pago quieres revisar? Puedo mostrarte el estado del último cobro o los ingresos recientes.";
    return "¿Qué quieres consultar? Puedo mostrarte el saldo de un cliente, lo pendiente de cobrar o el corte del día.";
  }
  return "¿Qué quieres hacer? Puedo registrar o consultar clientes, adeudos, abonos y cobros de tu negocio.";
}

/**
 * Revisa las entidades que produjo una plantilla. Si el cliente contiene importes, verbos o marcas de fecha
 * («Héctor de 1200 por instalación», «Guarda que Lucía»), o el concepto arrastra el vencimiento,
 * se usa el marco semántico de la misma operación siempre que identifique un cliente válido.
 */
export function refineTemplatePlan(instruction: string, today: string, plan: Plan): Plan | undefined {
  if (plan.kind !== "intent") return undefined;
  const { operation, customer, concept } = plan.intent;
  // Consultas: «¿Cuánto me debe Gerardo en total?» no incluye «en total» en el nombre.
  if (["balance", "history", "search"].includes(operation) && customer) {
    // «Encuentra el teléfono de Juan»: la plantilla tomó «el teléfono de Juan» como nombre.
    if (implausibleName(customer)) {
      // «Muéstrame quién me debe más dinero» no es el saldo de un cliente llamado «quién me debe…».
      const semantic = semanticDecision(instruction, today);
      if (semantic.kind === "plan" && semantic.plan.kind === "intent" && !["customers", "debt", "payment", "checkout"].includes(semantic.plan.intent.operation)) return semantic.plan;
    }
    const trimmed = customer.replace(/\s+(?:en total|ahorita|ahora|hoy|todavia|todavía|por favor|actualmente)$/iu, "").trim();
    return trimmed && trimmed !== customer ? { kind: "intent", intent: { ...plan.intent, customer: trimmed } } : undefined;
  }
  // Abonos y cobros: «250 de Lupita», «Pancho ya», «Graciela de 0.01 por prueba» no son nombres.
  if ((operation === "payment" || operation === "checkout") && customer && implausibleName(customer)) {
    const frame = analyzeFrame(instruction, today);
    const fixed = { ...plan.intent };
    if (frame.customer && !frame.customerIssue) fixed.customer = frame.customer;
    else delete fixed.customer;
    return { kind: "intent", intent: fixed };
  }
  if (!["debt", "customers"].includes(operation)) return undefined;
  const badCustomer = Boolean(customer) && implausibleName(customer!);
  const badConcept = Boolean(concept) && /\b(?:vence|venza|vencimiento|pague|paga|pagara|liquida)\b|\s(?:y|,)$/.test(plain(concept!));
  const semantic = semanticDecision(instruction, today);
  if (!badCustomer && !badConcept) {
    // Completa un cliente omitido por la plantilla («Registra el fiado de Lucía por 65») si el marco coincide en operación e importe.
    if (operation === "debt" && !customer && semantic.kind === "plan" && semantic.plan.kind === "intent"
      && semantic.plan.intent.operation === "debt" && semantic.plan.intent.customer
      && semantic.plan.intent.amount === plan.intent.amount) {
      return { kind: "intent", intent: { ...plan.intent, customer: semantic.plan.intent.customer } };
    }
    return undefined;
  }
  if (semantic.kind === "plan" && semantic.plan.kind === "intent" && semantic.plan.intent.operation === operation
    && (!badCustomer || semantic.plan.intent.customer)) {
    return semantic.plan;
  }
  if (badConcept && !badCustomer) {
    return { kind: "intent", intent: { ...plan.intent, concept: tidy(concept!.replace(/\s+y$/i, "")) || undefined } };
  }
  // «Anota cuánto me debe Juan»: la plantilla leyó «Anota cuánto» como cliente. Si el marco ve una consulta, manda la consulta;
  // si no identifica a nadie, no se prepara una escritura con un nombre imposible y se pide aclaración.
  if (badCustomer) {
    if (semantic.kind === "plan" && semantic.plan.kind === "intent" && !["customers", "debt", "payment", "checkout"].includes(semantic.plan.intent.operation)) {
      return semantic.plan;
    }
    return { kind: "unsupported" };
  }
  return undefined;
}

/**
 * «Ahora registra otro de 300» después de un adeudo: misma operación, mismo cliente activo (lo resuelve el servidor).
 * Solo aplica a adeudos y abonos, y solo con un importe presente en la instrucción.
 */
export function additionalFromContext(instruction: string, today: string, previous: DraftIntent["operation"] | undefined): Plan | undefined {
  if (previous !== "debt" && previous !== "payment") return undefined;
  const frame = analyzeFrame(instruction, today);
  // «Y otro de 150 por lavado» no lleva verbo: basta la referencia a «otro» con un importe.
  if (!frame.additional || (frame.act !== "write" && frame.act !== "none") || !frame.amount || frame.customer) return undefined;
  if (previous === "debt" && (frame.objects.includes("payment") || frame.objects.includes("checkout"))) return undefined;
  if (previous === "payment" && (frame.objects.includes("debt") || frame.objects.includes("checkout"))) return undefined;
  return { kind: "intent", intent: { operation: previous, ...clean({ amount: frame.amount, concept: frame.concept, due: frame.due }) } };
}

export { validName };

/**
 * Completa los campos que una plantilla reconoció a medias. Problema B de Intelligence 2.3:
 * «Puedes realizar un cobro por 0.01 pesos con CoDi con concepto reparación» activaba la plantilla de cobro,
 * pero su analizador no entendía «con CoDi con concepto …» y descartaba importe, método y concepto.
 * Solo agrega datos que el marco encuentra en la instrucción; nunca sustituye un dato que la plantilla ya extrajo,
 * salvo un concepto que en realidad es una cifra («1,500»).
 */
export function completeTemplatePlan(instruction: string, today: string, plan: Plan): Plan | undefined {
  if (plan.kind !== "intent") return undefined;
  const intent = plan.intent;
  const op = intent.operation;
  if (!["checkout", "debt", "payment", "agreementPromise"].includes(op)) return undefined;
  const frame = analyzeFrame(instruction, today);
  const { key } = prepare(instruction);
  // «Registra el resto del adeudo» registra un abono, no un adeudo nuevo.
  if (op === "debt" && !intent.amount && frame.relative && receivedPayment.test(key)) {
    return { kind: "intent", intent: { operation: "payment", ...clean({ customer: intent.customer ?? frame.customer, relativeAmount: frame.relative, method: frame.method === "codi" ? undefined : frame.method }) } };
  }
  const next: DraftIntent = { ...intent };
  let changed = false;
  const set = <K extends keyof DraftIntent>(field: K, value: DraftIntent[K] | undefined) => {
    if (value === undefined || next[field] !== undefined) return;
    next[field] = value;
    changed = true;
  };
  if (next.concept && (/^[\d$.,\s]+(?:pesos?|mxn)?$/i.test(plain(next.concept).trim())
    || /^(?:de\s+)?(?:la\s+|el\s+)?(?:deuda|adeudo|fiado|credito|cobro|pago|abono)$/.test(plain(next.concept).trim()))) {
    // «de deuda» o «1,500» no son conceptos: son la operación o el importe.
    delete next.concept;
    changed = true;
  } else if (next.concept && /^\$?\s?\d[\d,.]*\s*(?:pesos?\s+)?(?:de|por)\s+\S/i.test(next.concept)) {
    // «1,500 de la tanda»: la plantilla no reconoció la cifra y la dejó dentro del concepto.
    next.concept = next.concept.replace(/^\$?\s?\d[\d,.]*\s*(?:pesos?\s+)?(?:de|por)\s+/i, "").trim();
    changed = true;
  }
  const compound = Boolean(next.composed || next.debtOnly || next.allocation);
  if (!compound && !next.relativeAmount && !frame.amountIssue) set("amount", frame.amount);
  if (!compound && (op === "checkout" || op === "debt")) set("concept", frame.concept);
  if (op === "checkout") set("method", frame.method);
  if (op === "payment" && frame.method !== "codi") set("method", frame.method);
  if (op === "payment" && !next.amount) set("relativeAmount", frame.relative);
  if (op === "debt" || op === "agreementPromise") set("due", frame.due);
  if (!frame.customerIssue) set("customer", frame.customer);
  return changed ? { kind: "intent", intent: clean(next) as DraftIntent } : undefined;
}

/**
 * Una pregunta declarativa («¿Juan me debe 200?») es una consulta, no una orden de escritura.
 * Devuelve la consulta equivalente cuando una plantilla produjo una escritura a partir de una pregunta sin verbo de escritura.
 */
export function questionAsRead(instruction: string, today: string, plan: Plan): Plan | undefined {
  if (plan.kind !== "intent") return undefined;
  const frame = analyzeFrame(instruction, today);
  // También aplica a negaciones («Juan no me debe nada»): el marco las trata como consulta.
  if (frame.act === "write" || (!/[¿?]/.test(instruction) && frame.act !== "read")) return undefined;
  const { operation, customer } = plan.intent;
  if (operation === "debt" || operation === "payment") return { kind: "intent", intent: { operation: "balance", ...clean({ customer }) } };
  return undefined;
}
