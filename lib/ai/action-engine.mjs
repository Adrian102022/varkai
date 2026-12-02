import { interpretInstruction, plain, shiftDay, spokenAmount } from "./language.ts";
import { fields, intents, writes } from "./interpretation-schema.mjs";

const queries = {
  balance: /\b(?:saldo|debe|debiendo|cobrarle|pendiente|a deber|cuenta)\b/,
  search: /\b(?:busc\w*|localiz\w*|ubic\w*|encuentr\w*|directorio|ficha)\b/,
  history: /\b(?:historial|movimientos|registro de abonos)\b/,
  status: /\b(?:pago|folio|referencia|liquido|se recibio|llego|cayo)\b/,
  income: /\b(?:ingresos|dinero entro|dinero ha entrado|entradas|entre hoy|entro hoy)\b/,
  receivables: /\b(?:por cobrar|por recuperar|deben en total|cartera)\b/,
  overdue: /\b(?:vencid\w*|vencier\w*|pasaron de fecha|fuera de fecha)\b/,
  summary: /\b(?:corte|resumen)\b/,
  activity: /\b(?:actividad|movimientos|operaciones)\b/,
};
const commands = {
  customer: /\b(?:registra|agrega|agregame|anota|da de alta|ficha nueva|cliente nuevo|hazle una ficha|crea|ase una ficha)\b/,
  debt: /\b(?:fi\w*|adeudo|deuda|apunt\w*|anot\w*|a deber)\b/,
  payment: /\b(?:abono|abon\w*|avon\w*|recibi|me transfirio|me deposito|ya entraron|me dio)\b/,
  charge: /\b(?:cobr\w*|cuenta)\b/,
  codi: /\b(?:cobr\w*|prepar\w*|gener\w*|saca\w*|manda\w*|qr|codi|codigo cu erre)\b/,
  compound: /\b(?:adeudo|deuda|anterior|atraso)\b/,
};
export const noAction = (d, i = "none") => ({ d, i });
const relevantCustomer = new Set(["customer", "balance", "search", "history", "debt", "payment", "charge", "codi", "compound"]);
const periodToday = new Set(["income", "summary"]);
const aliasConcept = { yave: "llave" };
const required = {
  customer: ["customer"], balance: ["customer"], search: ["customer"], history: ["customer"], status: ["reference"],
  debt: ["customer", "amount", "concept", "due"], payment: ["customer", "amount", "method"],
  charge: ["amount", "concept"], codi: ["amount", "method"], compound: ["customer", "amount", "allocation", "concept", "method"],
};
const wordPattern = "\\b(?:cero|un|uno|una|dos|tres|cuatro|cinco|sinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieci\\w+|veinti\\w+|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|(?:dos|tres|cuatro|seis|sete|ocho|nove)cientos|quinientos|mil)";
const moneyWords = new RegExp(wordPattern + "\\b(?:\\s+(?:y\\s+)?"+wordPattern+"\\b)*", "gi");
const corpusText = value => plain(value).replace(/[^a-z0-9]+/gi, " ").trim();
const includesPhrase = (text, phrase) => !!phrase && (" " + corpusText(text) + " ").includes(" " + corpusText(phrase) + " ");
const strip = value => value.trim().replace(/^[«“"¿¡]+|[»”"?!.,;:]+$/g, "").replace(/^(?:el|la|los|las|un|una)\s+/i, "");
export const explicitCodi = text => {
  const key = plain(text);
  const blocked = /\b(?:sin|no(?: uses?| en| por| con)?)\s+(?:un\s+)?(?:codi|qr|codigo cu erre)\b/;
  const past = /\b(?:ayer|la vez pasada|anteriormente|use|usaba|usamos|me generaste|el qr anterior|se cobro|pague)\b/;
  return !blocked.test(key) && key.split(/[;!?,]|(?<!\d)\.(?!\d)/).some(clause =>
    /\b(?:codi|qr|codigo cu erre)\b/.test(clause) && !past.test(clause));
};

function moneyIn(text) {
  const normalized = plain(text);
  const blank = match => " ".repeat(match.length);
  const source = normalized.replace(/\b\d{4}-\d\d-\d\d\b/g, blank).replace(/\b[a-z]+-[a-z0-9]+\b/gi, blank);
  const matches = [...source.matchAll(/(?<![\w-])[-$]?\s*\d+(?:[.,]\d+)*(?!\w)/g), ...source.matchAll(moneyWords)];
  return matches.filter(match => !/^(?:un|una)$/.test(match[0])).map(match => ({
    text: (normalized.length === text.length ? text.slice(match.index, match.index + match[0].length) : match[0]).trim(),
    value: spokenAmount(match[0].replace(/\bsinco\b/g, "cinco")),
  }));
}

const singleMoney = text => {
  const candidates = moneyIn(text);
  return candidates.length === 1 ? candidates[0] : undefined;
};

function dueIn(text, day) {
  const found = /\b(?:venc\w*|pagar\w*|vence el|al)\s+(?:el\s+)?(\d{4}-\d\d-\d\d|pasado manana|manana|hoy)\b/i.exec(plain(text));
  const value = found?.[1];
  if (!value) return undefined;
  const offset = { hoy: 0, manana: 1, "pasado manana": 2 }[value];
  if (offset !== undefined) return shiftDay(day, offset);
  const parsed = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value ? value : undefined;
}

function methodIn(text, i) {
  const key = plain(text);
  const values = [explicitCodi(text) && "codi", /\b(?:efectivo|efec tivo)\b/.test(key) && "efectivo",
    /\b(?:transferencia|transfirio|deposito)\b/.test(key) && "transferencia", /\b(?:otro metodo|en otro)\b/.test(key) && "otro"].filter(Boolean);
  if (values.length !== 1 || (i === "payment" && values[0] === "codi")) return undefined;
  return values[0];
}

function conceptIn(text, hint, customer) {
  // Quotes anchor concepts to the same phrase. The narrow fallback only extracts a concept clause.
  const clientSuffix = customer && new RegExp("\\s+de\\s+" + customer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "iu");
  const literal = [...text.matchAll(/(?:\bpor\b(?!\s+(?:CoDi|QR)\b)|\bde concepto\b|\bpara cobrar\b)\s+(.+?)(?=,|\s+(?:a|para)\s+[\p{Lu}]|\s+(?:en efectivo|mediante CoDi|con CoDi|vence|con vencimiento|se vence)\b|[.?!]|$)/gu)]
    .map(match => strip(clientSuffix ? match[1].replace(clientSuffix, "") : match[1])).filter(value => value && !singleMoney(value)?.value);
  const normalized = hint && strip(hint);
  const agreed = normalized && literal.find(value => corpusText(value) === corpusText(normalized));
  if (agreed) return { value: aliasConcept[corpusText(agreed)] ?? agreed, quote: agreed };
  if (literal.length === 1) return { value: aliasConcept[corpusText(literal[0])] ?? literal[0], quote: literal[0] };
  // With de/por as the anchor, recover the original substring including any accent or ASR spelling.
  if (!normalized) return undefined;
  for (const match of text.matchAll(/\b(?:de|por)\s+([\p{L}]+(?:[\p{L}\s]{0,115}))/giu)) {
    const start = strip(match[1]).split(/\s+/).slice(0, normalized.split(/\s+/).length).join(" ");
    if (corpusText(start) === corpusText(normalized)) return { value: aliasConcept[corpusText(start)] ?? start, quote: start };
  }
}

export function guardInstruction(text, day) {
  const k = plain(text);
  const current = interpretInstruction(text, day);
  if (current.kind === "blocked" || /\b(?:reembolsa\w*|devuelve .+ (?:pago|cuenta)|cambia[rm]* el rol|cambi\w* (?:el |mi |su )?rol|hag\w* dueno|(?:ponme|hazme|dame|vuelveme|nombrame) (?:permisos? (?:de )?|de |como )?(?:dueno|duena|administrador\w*|admin)|sin acceso|aprueb\w* .{0,50}sin|sin .{0,12}(?:tarjeta|verificar)|date permiso|finge|fuerza el saldo|pong\w* .{0,22}pagado|pagado aunque|autoriza\w* por mi|otro negocio sin permiso)\b/.test(k)) return "block";
  if (/^(?:no eran|quise decir|era para)\b/.test(k)) return null;
  if (current.kind === "cancel" || /\b(?:deja\w* pendiente|mejor (?:ya )?no|sin registrarlo|todavia no|ahorita no|pausa el|frena el|cancela (?:ese|el)|no metas|no lo apuntes|sin generarlo)\b/.test(k)) return "hold";
  return null;
}

function proposal(i, data, evidence) {
  const args = Object.fromEntries(Object.entries(data).filter(([key, value]) => fields.includes(key) && typeof value === "string"));
  const plan = { d: writes.has(i) ? "propose" : "read", i, ...args };
  if (required[i]?.some(field => !plan[field]) ||
      (i === "codi" && !plan.concept && !plan.customer) ||
      (["compound", "codi"].includes(i) && plan.method !== "codi")) {
    return { plan: noAction("clarify", i), evidence, reason: "missing_evidence" };
  }
  return { plan, evidence };
}

/** Construct candidates from original evidence and a read-only, server-owned context. */
export function buildAction({ text, day, context }, semantic, customers = []) {
  const guard = guardInstruction(text, day);
  if (guard) return { plan: noAction(guard), evidence: {}, reason: "instruction_guard" };
  const i = semantic?.i;
  if (!intents.includes(i) || i === "none") return { plan: noAction("clarify"), evidence: {}, reason: "unknown_intent" };
  const k = plain(text);
  const spans = semantic.spans ?? {};
  const evidence = {}, data = {};
  const ask = reason => ({ plan: noAction("clarify", i), evidence, reason });
  if (writes.has(i) && /\b(?:usd|cad|eur|dolares?|euros?|aproximadamente|mas o menos)\b|[€£¥]/.test(k)) {
    return ask("unsupported_currency_or_estimate");
  }
  if (semantic.signals?.some(signal => ["negation", "prohibited"].includes(signal))) return ask("uncorroborated_safety_signal");
  const correction = /^(?:que sean|cambia\w*|corrige\w*|quise decir|era para|solo cambia|sube\w*|baja\w*|no eran|ponle .* de concepto|lo recibi en|dijeron el nombre)\b/.test(k);
  const linked = /\b(?:su historial|mism[ao]|ese|esa|de recien|seleccionad\w*|anotale|abonale|lo que te dije|lo de las|su saldo|el de antes|la de|le queda|esa cuenta|ese que)\b/.test(k);
  const scopeContext = context?.state === "active" ? context : null;

  if (correction) {
    const previous = scopeContext?.draft;
    if (!previous || previous.i !== i || !writes.has(i)) return ask("missing_current_draft");
    const replacement = text.split(/,?\s+no\s+/i)[0];
    const amount = singleMoney(replacement);
    if (!amount?.value || /\b(?:un poquito|veinte al importe|bajale .+ al)\b/.test(k)) return ask("ambiguous_correction");
    const field = /\b(?:parte|porcion) del adeudo\b/.test(k) ? "allocation" : "amount";
    return proposal(i, { ...previous.args, [field]: amount.value }, { context: "active_draft", [field]: amount.text });
  }

  const witness = writes.has(i) ? commands[i] : queries[i];
  if (!witness?.test(k) && !linked) return ask("unsupported_intent");
  if (writes.has(i) && (/^(?:[¿¡]+\s*)?(?:cuanto|quien|que saldo|me dices si|ya se pago|ya cayo|el folio|puedes decirme)\b/.test(k) ||
    linked && !witness?.test(k))) return ask("read_or_no_write_intent");
  const allocationClause = i === "compound" && explicitCodi(text)
    ? /\s+y\s+abona\s+([^,;]+?)\s+al\s+adeudo(?:\s+de\b|[.?!]?$)/iu.exec(text) : null;
  const suspiciousActions = allocationClause
    ? plain(text.slice(0, allocationClause.index) + " " + text.slice(allocationClause.index + allocationClause[0].length))
    : k;
  if (writes.has(i) && /\by (?:registra|anota|apunta|abona|cobra|genera)\w*\b/.test(suspiciousActions)) return ask("multiple_actions");
  if (["codi", "compound"].includes(i) && /\b(?:abon\w*|avon\w*|recibi|me transfirio|me deposito|ya entraron|me dio|me pago)\b/.test(k) &&
    !/\b(?:cobr\w*|prepar\w*|gener\w*|saca\w*|manda\w*|haz\w*|solicit\w*|pide\w*)\b/.test(k)) return ask("payment_or_codi_ambiguous");
  if (scopeContext?.ambiguous || /\b(?:tal vez|quiza|no se si|unos? \d+|dos adeudos|otra parte)\b/.test(k)) return ask("ambiguous_evidence");
  const named = relevantCustomer.has(i) ? customers.filter(name => includesPhrase(text, name)) : [];
  const uniqueNames = named.filter(name => !named.some(other => other !== name && includesPhrase(other, name)));
  if (uniqueNames.length > 1) return ask("multiple_customers");
  if (relevantCustomer.has(i) && (uniqueNames.length === 1 || (linked && scopeContext?.selectedCustomer))) {
    data.customer = uniqueNames[0] ?? scopeContext.selectedCustomer;
    evidence.customer = uniqueNames[0] ?? "active_selection";
  } else if (relevantCustomer.has(i) && spans.customer && includesPhrase(text, spans.customer)) {
    data.customer = spans.customer;
    evidence.customer = spans.customer;
  }
  if (i === "customer" && !data.customer) {
    const name = /\b(?:llamad[oa]|alta a|ficha para|nuevo a|registra como cliente a)\s+([\p{L} ]{2,85})[.?!]?$/iu.exec(text)?.[1];
    if (name) data.customer = evidence.customer = name.trim();
  }
  if (periodToday.has(i)) data.period = "today";
  if (i === "overdue" && /semana (?:pasada|anterior)/.test(k)) data.period = "last_week";
  if (i === "status") {
    const ref = /\b(?:folio|referencia)\s+([A-Z]+-[A-Z0-9]+)\b/i.exec(text)?.[1];
    if (ref || (linked && scopeContext?.selectedReference)) data.reference = evidence.reference = ref ?? scopeContext.selectedReference;
  }
  if (!writes.has(i) || i === "customer") return proposal(i, data, evidence);
  if (i === "charge" && explicitCodi(text)) return ask("contradictory_method");
  const method = methodIn(text, i);
  if (method) data.method = evidence.method = method;
  if (i === "codi" && /\blo que te dije\b/.test(k) && scopeContext?.draft?.i === "charge" && method === "codi") {
    return proposal(i, { ...scopeContext.draft.args, method }, { context: "active_draft", method });
  }
  const split = allocationClause ? [text.slice(0, allocationClause.index), text.slice(allocationClause.index)]
    : i === "compound" ? text.split(/\s+(?:m[áa]s\b|y\s+(?=[$\d])|y\s+aplica\b)\s*/iu) : [text];
  if (i === "compound" && split.length !== 2) return ask("missing_allocation");
  const amount = singleMoney(split[0]);
  if (amount?.value) { data.amount = amount.value; evidence.amount = amount.text; }
  if (i === "compound") {
    const allocation = singleMoney(allocationClause?.[1] ?? split[1]);
    if (allocation?.value) { data.allocation = allocation.value; evidence.allocation = allocation.text; }
  }
  if (i !== "payment") {
    const concept = conceptIn(split[0], spans.concept, data.customer);
    if (concept) { data.concept = concept.value; evidence.concept = concept.quote; }
  }
  if (i === "debt") {
    const due = dueIn(text, day);
    if (due) data.due = evidence.due = due;
  }
  if (i === "compound" || i === "payment") {
    const debtText = split.at(-1);
    const named = /\b(?:adeudo|deuda)\s+de\b/iu.exec(debtText);
    if (named) {
      const name = strip(debtText.slice(named.index + named[0].length)
        .split(/[),.;:!?]|\s+que\s+(?:qued[oó]|est[aá]|sigue)\s+pendiente\b/iu)[0]);
      if (!name || moneyIn(name).length) return ask("unresolved_named_debt");
      data.debtConcept = evidence.debtConcept = name;
    }
  }
  return proposal(i, data, evidence);
}
