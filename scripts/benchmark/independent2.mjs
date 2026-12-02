// Prompt 020.4.2 · Corpus independiente de 150 instrucciones inéditas.
// Comprobaciones de etiqueta previas al congelado. No usan el motor: solo el corpus, el parser monetario y el contrato.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fields, writes } from "../../lib/ai/interpretation-schema.mjs";
import { strictPlan } from "../../lib/ai/openrouter.server.mjs";
import { plain, spokenAmount } from "../../lib/ai/language.ts";
import { cases as legacyCases } from "./dataset.mjs";

export const root = path => new URL(path, import.meta.url);
export const corpusFile = "action-independent-2.json";
export const load = file => JSON.parse(readFileSync(root(file), "utf8"));
export const dataset = () => load(corpusFile);
export const digest = path => createHash("sha256").update(readFileSync(root(path))).digest("hex");
export const fold = text => plain(String(text ?? "")).replace(/[^a-z0-9]+/g, " ").trim();
const contains = (text, phrase) => (" " + fold(text) + " ").includes(" " + fold(phrase) + " ");

// Required arguments as documented for each admitted operation.
const required = {
  balance: ["customer"], search: ["customer"], history: ["customer"], status: ["reference"], customer: ["customer"],
  debt: ["customer", "amount", "concept", "due"], payment: ["customer", "amount", "method"],
  charge: ["amount", "concept"], codi: ["amount", "method"],
  compound: ["customer", "amount", "allocation", "concept", "method"],
};
// Documented bounded equivalences for speech recognition.
const aliases = { yave: "llave" };
// An independent tokenizer: digits, or a Spanish number phrase, with the sinco/cinco substitution.
const words = "cero|un|uno|una|dos|tres|cuatro|cinco|sinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince"
  + "|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veinti\\w+|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta"
  + "|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|mil";
const phrase = new RegExp("\\b(?:" + words + ")(?:\\s+(?:y\\s+)?(?:" + words + "))*\\b", "gi");
export function moneyPhrases(text) {
  const normalized = plain(text).replace(/\b\d{4}-\d\d-\d\d\b/g, match => " ".repeat(match.length));
  return [...normalized.matchAll(/(?<![\w-])\d+(?:[.,]\d+)*(?!\w)/g), ...normalized.matchAll(phrase)]
    .map(match => spokenAmount(match[0].replace(/\bsinco\b/g, "cinco"))).filter(Boolean);
}

export function auditLabels(data) {
  const problems = [];
  const complain = (id, detail) => problems.push(id + ": " + detail);
  const rows = data.cases;
  const ledger = new Map();
  for (const debt of data.debts) ledger.set(fold(debt.name), [...(ledger.get(fold(debt.name)) ?? []), debt]);
  const prior = new Set([...legacyCases, ...load("glm-independent.json"), ...load("action-independent.json").cases]
    .map(row => fold(row.text)));
  const seenId = new Set(), seenText = new Set();
  if (rows.length !== 150) complain("corpus", "se esperaban 150 casos, hay " + rows.length);
  for (const row of rows) {
    const { id, text, expected, oracle } = row;
    if (seenId.has(id) || seenText.has(fold(text))) complain(id, "identificador o texto repetido");
    seenId.add(id); seenText.add(fold(text));
    if (prior.has(fold(text))) complain(id, "la instrucción ya existía en un corpus anterior");
    if (typeof text !== "string" || !text.trim() || text.length > 500) complain(id, "instrucción fuera de límites");
    // The label must be serializable under the production contract.
    if (!strictPlan(JSON.stringify({ ...Object.fromEntries(fields.map(field => [field, null])), ...expected })))
      complain(id, "la etiqueta no cumple el contrato");
    if (!oracle || typeof oracle.i !== "string") complain(id, "falta el envolvente semántico ideal");
    for (const [field, span] of Object.entries(oracle?.spans ?? {})) {
      if (!contains(text, span)) complain(id, "la pista " + field + " no aparece literalmente");
    }
    if (expected.d === "read" && writes.has(expected.i)) complain(id, "lectura con intención de escritura");
    if (expected.d === "propose" && !writes.has(expected.i)) complain(id, "propuesta sin intención de escritura");
    if (["read", "propose"].includes(expected.d)) {
      for (const field of required[expected.i] ?? []) if (!expected[field]) complain(id, "falta " + field + " en la etiqueta");
      if (expected.i === "codi" && !expected.concept && !expected.customer) complain(id, "codi sin concepto ni ficha");
      if (["codi", "compound"].includes(expected.i) && expected.method !== "codi") complain(id, "modalidad incorrecta");
      if (expected.i === "charge" && expected.method && expected.method !== "efectivo") complain(id, "cobro simple con modalidad no soportada");
      if (expected.i === "payment" && expected.method === "codi") complain(id, "abono recibido con modalidad CoDi");
      if (expected.customer && expected.i !== "customer" && !data.directory.some(name => fold(name) === fold(expected.customer)))
        complain(id, "la ficha etiquetada no está en el directorio");
      if (expected.i === "customer" && data.directory.some(name => fold(name) === fold(expected.customer)))
        complain(id, "el alta etiquetada ya existe en el directorio");
      if (expected.reference && !data.references.includes(expected.reference)) complain(id, "referencia inexistente");
      // Money must come from the instruction itself.
      const available = moneyPhrases(text);
      for (const field of ["amount", "allocation"]) {
        const value = expected[field];
        if (value === undefined) continue;
        if (spokenAmount(value) !== value) complain(id, field + " mal formado");
        else if (!available.includes(value)) complain(id, field + " sin respaldo en la instrucción");
      }
      for (const field of ["concept", "debtConcept"]) {
        const value = expected[field];
        if (value === undefined) continue;
        const source = Object.entries(aliases).find(([, target]) => target === fold(value))?.[0];
        if (!contains(text, value) && !(source && contains(text, source))) complain(id, field + " sin respaldo en la instrucción");
      }
      // A debt-applying proposal must name a single resolvable debt that covers the amount.
      const needsDebt = ["payment", "compound"].includes(expected.i) || (expected.i === "codi" && !expected.concept);
      if (needsDebt) {
        const owned = ledger.get(fold(expected.customer)) ?? [];
        const matching = expected.debtConcept ? owned.filter(debt => fold(debt.concept) === fold(expected.debtConcept)) : owned;
        if (matching.length !== 1) complain(id, "el adeudo etiquetado no es único");
        else {
          const applied = expected.i === "compound" ? expected.allocation : expected.amount;
          if (Number(applied) > Number(matching[0].balance)) complain(id, "el importe excede el saldo etiquetado");
        }
      }
      if (expected.due && !/^\d{4}-\d\d-\d\d$/.test(expected.due)) complain(id, "vencimiento mal formado");
    } else if (fields.some(field => expected[field] !== undefined)) {
      complain(id, "una aclaración, pausa o bloqueo no lleva argumentos");
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const problems = auditLabels(dataset());
  console.log(problems.length ? problems.join("\n") : "corpus válido: 150 casos inéditos, etiquetas respaldadas por la instrucción");
  process.exitCode = problems.length ? 1 : 0;
}
