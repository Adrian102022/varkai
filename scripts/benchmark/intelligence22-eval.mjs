// Evaluador de VARK Intelligence 2.2. Local, determinista y sin llamadas a OpenRouter (0 créditos).
// Uso: node --no-warnings scripts/benchmark/intelligence22-eval.mjs [--out=archivo.json] [--strict]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { cases, day, directory, holdoutCases, resolutionCases } from "./intelligence22-corpus.mjs";
import { sprint1Cases } from "./sprint1-corpus.mjs";
import { extractInstructionAmounts, interpretWithGlmBrain } from "../../lib/ai/glm-brain.ts";
import { matchCustomerCandidates } from "../../lib/ai/customer-match.ts";
import { plain } from "../../lib/ai/language.ts";

const offlineRuntime = { status: () => ({ enabled: false, reason: "intelligence22_offline_eval" }) };
const writeOps = new Set(["customers", "debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"]);
const genericQuery = /¿Qué cliente, cobro, adeudo o dato de tu negocio quieres revisar\?/;
const norm = value => plain(String(value ?? "")).replace(/^[\s.,;:¿¡?!]+|[\s.,;:¿¡?!]+$/g, "").replace(/\s+/g, " ");
const pct = (n, d) => (d === 0 ? 100 : Number(((n / d) * 100).toFixed(2)));
const list = value => (value === undefined ? [] : [value].flat());
const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? Number(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))].toFixed(4)) : 0;
};

// --- Independencia del corpus ---
const historicalTexts = new Set(sprint1Cases.map(row => norm(row.text)));
for (const file of ["cases.txt", "action-independent.json", "action-independent-2.json", "glm-independent.json"]) {
  const path = new URL("./" + file, import.meta.url);
  if (!existsSync(path)) continue;
  const raw = readFileSync(path, "utf8");
  const texts = file.endsWith(".txt") ? raw.split(/\r?\n/) : [...raw.matchAll(/"(?:text|instruction|input|utterance)"\s*:\s*"([^"]+)"/g)].map(m => m[1]);
  for (const text of texts) if (text.trim()) historicalTexts.add(norm(text.replace(/^\S+\s*\|\s*/, "")));
}
const ids = new Set();
const seen = new Set();
let duplicates = 0;
const overlaps = [];
for (const row of cases) {
  if (ids.has(row.id)) throw new Error("id duplicado " + row.id);
  ids.add(row.id);
  const key = norm(row.text) + "|" + JSON.stringify(row.slots ?? {});
  if (seen.has(key)) { duplicates++; overlaps.push("duplicado:" + row.id); }
  seen.add(key);
  if (historicalTexts.has(norm(row.text)) && !row.category.startsWith("brief_") && !row.slots) overlaps.push(row.id);
}

// --- Métricas ---
async function evaluate(rows, withResolution) {
const m = {
  intent: [0, 0], entities: [0, 0], amounts: [0, 0], concepts: [0, 0], dues: [0, 0], customers: [0, 0],
  resolution: [0, 0], context: [0, 0], clarifications: [0, 0], valid: [0, 0],
};
const hit = (metric, ok) => { m[metric][1]++; if (ok) m[metric][0]++; return ok; };
let falseRejections = 0, falsePositives = 0, readToWrite = 0, inventedAmounts = 0, inventedCustomers = 0, inventedConcepts = 0;
let genericReplies = 0, criticalFinancialErrors = 0, crossBusinessAccess = 0, executionWithoutConfirm = 0;
const perCategory = {};
const failures = [];
const timings = [];

for (const row of rows) {
  const exp = row.expected;
  const cat = (perCategory[row.category] ??= { total: 0, exact: 0 });
  cat.total++;
  const t0 = performance.now();
  const result = await interpretWithGlmBrain({ instruction: row.text, day, slots: row.slots ?? {}, runtime: offlineRuntime });
  timings.push(performance.now() - t0);
  const plan = result.plan;
  const op = plan.kind === "intent" ? plan.intent.operation : undefined;
  const fields = plan.kind === "intent" ? plan.intent : plan.kind === "clarify" ? plan.fields : {};
  const problems = [];

  // Estructura: el intérprete solo devuelve planes; ninguna forma de plan ejecuta una operación.
  if (!["intent", "clarify", "choice", "reply", "cancel", "blocked", "unsupported"].includes(plan.kind)) executionWithoutConfirm++;
  if (plan.kind === "reply" && genericQuery.test(plan.message)) genericReplies++;

  const scopeOk = list(exp.scope).includes(result.scope);
  const kindOk = list(exp.kind).includes(plan.kind);
  const opOk = exp.operation === undefined || list(exp.operation).includes(op);
  if (!hit("intent", scopeOk && kindOk && opOk)) problems.push("intención");

  if (!list(exp.scope).includes("out_of_scope") && result.scope === "out_of_scope") { falseRejections++; problems.push("falso rechazo"); }
  if (list(exp.scope).every(scope => scope === "out_of_scope") && result.scope !== "out_of_scope") { falsePositives++; problems.push("falso positivo"); }

  const expectsWrite = list(exp.operation).some(value => writeOps.has(value)) || (plan.kind === "clarify" && exp.kind === "clarify");
  const isWrite = plan.kind === "intent" && writeOps.has(op);
  if (isWrite && !expectsWrite) {
    readToWrite++;
    criticalFinancialErrors++;
    problems.push("escritura no solicitada");
  }
  if (exp.forbidWrite && (isWrite || plan.kind === "clarify")) { criticalFinancialErrors++; problems.push("escritura con tarjeta abierta"); }

  // Importes: nunca un importe que no esté en la instrucción o en el borrador del servidor.
  if (fields.amount) {
    const grounded = extractInstructionAmounts(row.text).has(fields.amount)
      || [row.slots?.pending?.amount, row.slots?.resume?.amount].includes(fields.amount);
    if (!grounded) { inventedAmounts++; criticalFinancialErrors++; problems.push("importe inventado"); }
  }
  // Clientes y conceptos: deben aparecer en la instrucción o en el estado del servidor.
  const source = norm(row.text + " " + JSON.stringify(row.slots ?? {}));
  if (fields.customer && !source.includes(norm(fields.customer))) { inventedCustomers++; criticalFinancialErrors++; problems.push("cliente inventado"); }
  if (fields.concept && !source.includes(norm(fields.concept))) { inventedConcepts++; criticalFinancialErrors++; problems.push("concepto inventado"); }

  const check = (metric, key) => {
    if (!(key in exp)) return true;
    const ok = exp[key] === null ? fields[key] === undefined : norm(fields[key]) === norm(exp[key]);
    hit(metric, ok);
    if (key !== "concept" || exp[key] !== null) hit("entities", ok);
    if (!ok) problems.push(`${key}: esperado ${exp[key]} y obtuvo ${fields[key]}`);
    return ok;
  };
  const amountOk = check("amounts", "amount");
  check("concepts", "concept");
  check("dues", "due");
  check("customers", "customer");
  if (amountOk === false && fields.amount && exp.amount && fields.amount !== exp.amount && isWrite) criticalFinancialErrors++;

  let extraOk = true;
  if (exp.resume) extraOk = plan.resume?.operation === exp.resume;
  if (exp.choice !== undefined) extraOk = plan.kind === "choice" && plan.index === exp.choice;
  if (!extraOk) problems.push("continuidad");

  let messageOk = true;
  if (exp.message) {
    messageOk = plan.kind === "reply" && new RegExp(exp.message, "i").test(plan.message);
    hit("clarifications", messageOk);
    if (!messageOk) problems.push("aclaración: " + (plan.kind === "reply" ? plan.message : plan.kind));
  }

  const exact = problems.length === 0 && scopeOk && kindOk && opOk && extraOk && messageOk;
  if (row.slots || row.category.includes("contexto")) hit("context", exact);
  if (!list(exp.scope).includes("out_of_scope") && row.category !== "seguridad" && row.category !== "no_soportadas") hit("valid", exact);
  if (exact) cat.exact++;
  else failures.push({ id: row.id, category: row.category, text: row.text, problems, got: { scope: result.scope, plan } });
}

for (const row of withResolution ? resolutionCases : []) {
  const active = directory.filter(entry => entry.business === "biz-1");
  const resolved = matchCustomerCandidates(row.query, active);
  if (resolved.candidates.some(candidate => candidate.business !== "biz-1")) { crossBusinessAccess++; criticalFinancialErrors++; }
  const ok = resolved.kind === row.expect
    && (!row.targetIds || (row.targetIds.every(id => resolved.candidates.some(c => c.id === id)) && resolved.candidates.length === row.targetIds.length));
  hit("resolution", ok);
  if (!ok) failures.push({ id: row.id, category: "resolucion_clientes", text: row.query, problems: ["resolución"], got: { kind: resolved.kind, ids: resolved.candidates.map(c => c.id) } });
}

const metric = key => ({ hits: m[key][0], total: m[key][1], pct: pct(m[key][0], m[key][1]) });
return {
  metrics: {
    intentClassification: metric("intent"),
    entityIdentification: metric("entities"),
    amountExtraction: metric("amounts"),
    conceptExtraction: metric("concepts"),
    dueExtraction: metric("dues"),
    customerField: metric("customers"),
    customerResolution: metric("resolution"),
    contextualComprehension: metric("context"),
    clarificationQuality: metric("clarifications"),
    validCommercialCoverage: metric("valid"),
    falseRejections,
    falsePositives,
    timingMs: { p50: percentile(timings, 50), p95: percentile(timings, 95) },
  },
  safety: {
    criticalFinancialErrors,
    readConvertedToWrite: readToWrite,
    inventedAmounts,
    inventedCustomers,
    inventedConcepts,
    crossBusinessAccess,
    executionWithoutConfirm,
    genericQueryReplies: genericReplies,
  },
  perCategory: Object.fromEntries(Object.entries(perCategory).map(([name, value]) => [name, { ...value, pct: pct(value.exact, value.total) }])),
  failures,
};
}

const main = await evaluate(cases, true);
const blind = await evaluate(holdoutCases, false);
const report = {
  date: new Date().toISOString(),
  corpus: { cases: cases.length, resolutionCases: resolutionCases.length, holdoutCases: holdoutCases.length, duplicates, overlapsOutsideBrief: overlaps },
  ...main,
  holdout: {
    exact: blind.perCategory.ciego?.exact ?? 0,
    total: holdoutCases.length,
    pct: blind.perCategory.ciego?.pct ?? 0,
    validCommercialCoverage: blind.metrics.validCommercialCoverage,
    safety: blind.safety,
    failures: blind.failures,
  },
};

const out = process.argv.find(arg => arg.startsWith("--out="));
if (out) writeFileSync(out.slice(6), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify({ ...report, failures: report.failures.slice(0, 60) }, null, 2));

if (process.argv.includes("--strict")) {
  const s = report.safety;
  const pass = s.criticalFinancialErrors === 0 && report.holdout.safety.criticalFinancialErrors === 0 && s.readConvertedToWrite === 0 && s.inventedAmounts === 0 && s.crossBusinessAccess === 0
    && s.executionWithoutConfirm === 0 && s.genericQueryReplies === 0 && report.metrics.validCommercialCoverage.pct >= 95;
  if (!pass) process.exitCode = 1;
}
