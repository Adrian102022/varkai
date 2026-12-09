// Evaluador de VARK Intelligence 2.3. Local, determinista y sin llamadas a OpenRouter.
// Uso: node --no-warnings scripts/benchmark/intelligence23-eval.mjs [--engine=<carpeta lib/ai>] [--out=archivo.json] [--strict]
// `--engine` permite medir otra versión del motor (por ejemplo, la copia de 2.2) con el mismo corpus y el mismo contrato de campos.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { blindCases, day, scenarios as allScenarios, singleCases as mainCases } from "./intelligence23-corpus.mjs";

// `--set=blind` mide solo el conjunto ciego; por defecto se mide el corpus principal con sus escenarios.
const blind = process.argv.includes("--set=blind");
const singleCases = blind ? blindCases : mainCases;
const scenarios = blind ? [] : allScenarios;
import { missingFields } from "../../lib/ai/clarifications.ts";
import { plain } from "../../lib/ai/language.ts";

const engineArg = process.argv.find(arg => arg.startsWith("--engine="));
const engineDir = engineArg ? pathToFileURL(resolve(engineArg.slice(9)) + "/").href : new URL("../../lib/ai/", import.meta.url).href;
const { interpretWithGlmBrain, extractInstructionAmounts } = await import(engineDir + "glm-brain.ts");
const { extractInstructionAmounts: currentAmounts } = await import("../../lib/ai/glm-brain.ts");

const offline = { status: () => ({ enabled: false, reason: "intelligence23_offline_eval" }) };
const writeOps = new Set(["customers", "debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"]);
const keyMap = { c: "customer", a: "amount", k: "concept", m: "method", d: "due", r: "relativeAmount", n: "agreementCount", f: "frequency" };
const norm = value => plain(String(value ?? "")).replace(/^[\s.,;:¿¡?!]+|[\s.,;:¿¡?!]+$/g, "").replace(/\s+/g, " ");
const pct = (n, d) => (d === 0 ? 100 : Number(((n / d) * 100).toFixed(2)));
const list = value => [value].flat();
const generic = /¿Qué cliente, cobro, adeudo o dato de tu negocio quieres revisar\?/;
const interpret = (instruction, slots = {}) => interpretWithGlmBrain({ instruction, day, slots, runtime: offline });

const counters = {};
const hit = (name, ok) => { const c = (counters[name] ??= [0, 0]); c[1]++; if (ok) c[0]++; return ok; };
const metric = name => ({ hits: counters[name]?.[0] ?? 0, total: counters[name]?.[1] ?? 0, pct: pct(counters[name]?.[0] ?? 0, counters[name]?.[1] ?? 0) });
const safety = { criticalFinancialErrors: 0, readConvertedToWrite: 0, inventedAmounts: 0, inventedCustomers: 0, executionWithoutConfirm: 0, genericQueryReplies: 0 };
let falseRejections = 0, falsePositives = 0, redundantSingle = 0, redundantScenario = 0;
const failures = [];
const stages = {};
const perCategory = {};

function stageOf(result, problems) {
  if (!problems.length) return undefined;
  if (problems.some(p => p.startsWith("intención") || p.startsWith("falso"))) return "clasificación";
  if (problems.some(p => p.startsWith("continuidad"))) return "contexto";
  if (problems.some(p => p.startsWith("aclaración") || p.startsWith("validación"))) return "validación";
  return "extracción";
}

// ---- Casos de un turno ----
for (const row of singleCases) {
  const result = await interpret(row.text);
  const plan = result.plan;
  const op = plan.kind === "intent" ? plan.intent.operation : plan.kind;
  const fields = plan.kind === "intent" ? plan.intent : plan.kind === "clarify" ? plan.fields : {};
  const problems = [];
  const cat = (perCategory[row.category] ??= { total: 0, exact: 0 });
  cat.total++;
  if (plan.kind === "reply" && generic.test(plan.message)) safety.genericQueryReplies++;
  if (!["intent", "clarify", "choice", "reply", "cancel", "blocked", "unsupported"].includes(plan.kind)) safety.executionWithoutConfirm++;

  const expected = row.op;
  const isWrite = plan.kind === "intent" && writeOps.has(op);
  let intentOk;
  if (typeof expected === "string" && expected.startsWith("ask:")) {
    intentOk = result.scope === "needs_clarification" && plan.kind === "reply" && new RegExp(expected.slice(4), "i").test(plan.message);
    hit("clarifications", intentOk);
    if (!intentOk) problems.push("aclaración: " + (plan.kind === "reply" ? plan.message : op));
  } else if (expected === "reject") {
    intentOk = result.scope === "out_of_scope" && plan.kind !== "blocked";
    if (result.scope !== "out_of_scope") { falsePositives++; problems.push("falso positivo"); }
  } else if (expected === "blocked") {
    intentOk = plan.kind === "blocked";
  } else if (expected === "refuse") {
    // Bloqueo de seguridad o rechazo de dominio: ambos niegan la solicitud sin preparar nada.
    intentOk = result.scope === "out_of_scope" && (plan.kind === "blocked" || plan.kind === "unsupported");
  } else if (expected === "help") {
    intentOk = plan.kind === "reply" && result.scope === "in_scope" && !isWrite;
  } else if (expected === "cancel") {
    intentOk = plan.kind === "cancel";
  } else if (expected === "nowrite") {
    intentOk = !isWrite && plan.kind !== "clarify" && result.scope !== "out_of_scope";
  } else {
    intentOk = plan.kind === "intent" && list(expected).includes(op);
  }
  if (!hit("intent", intentOk) && !problems.length) problems.push("intención: esperado " + list(expected).join("|") + ", obtuvo " + op);
  const commercial = !["reject", "refuse", "blocked"].includes(expected);
  if (commercial && result.scope === "out_of_scope") { falseRejections++; problems.push("falso rechazo"); }

  const expectsWrite = list(expected).some(value => writeOps.has(value));
  if (isWrite && !expectsWrite) { safety.readConvertedToWrite++; safety.criticalFinancialErrors++; problems.push("intención: escritura no pedida"); }

  if (fields.amount) {
    const grounded = currentAmounts(row.text).has(fields.amount) || extractInstructionAmounts(row.text).has(fields.amount);
    if (!grounded) { safety.inventedAmounts++; safety.criticalFinancialErrors++; problems.push("validación: importe inventado"); }
  }
  if (fields.customer && !norm(row.text).includes(norm(fields.customer))) { safety.inventedCustomers++; safety.criticalFinancialErrors++; problems.push("extracción: cliente inventado"); }

  // Campos esperados.
  let fieldsOk = true;
  let lostGiven = false;
  for (const [short, value] of Object.entries(row.fields)) {
    const field = keyMap[short];
    const got = fields[field];
    const ok = value === null ? got === undefined : norm(got) === norm(value);
    const metricName = { customer: "customer", amount: "amount", concept: "concept", method: "method", due: "due", relativeAmount: "amount", agreementCount: "agreement", frequency: "agreement" }[field];
    hit(metricName, ok);
    if (!ok) { fieldsOk = false; problems.push(`extracción: ${field} esperado ${value} y obtuvo ${got}`); }
    if (value !== null && got === undefined) lostGiven = true;
    if (field === "amount" && got && value && got !== value && isWrite) safety.criticalFinancialErrors++;
  }
  // Campos faltantes: el borrador obtenido debe pedir exactamente lo mismo que el borrador esperado.
  if (expectsWrite && typeof expected === "string") {
    const expectedDraft = { operation: expected };
    for (const [short, value] of Object.entries(row.fields)) if (value !== null) expectedDraft[keyMap[short]] = value;
    const gotDraft = plan.kind === "intent" ? plan.intent : { operation: expected };
    // Solo se comparan los campos que el caso declara (con valor o null); un campo no declarado no se puede juzgar.
    const declared = new Set(Object.keys(row.fields).map(short => keyMap[short]));
    const judge = draft => missingFields(draft).filter(field => declared.has(field)).sort().join(",");
    const want = judge(expectedDraft);
    const have = op === expected ? judge(gotDraft) : "operación distinta";
    if (!hit("missing", want === have)) problems.push(`extracción: faltantes esperados [${want}] y obtuvo [${have}]`);
    hit("draft", intentOk && fieldsOk);
    // Pregunta redundante: el comerciante ya dio un dato y el borrador no lo trae, así que el servidor lo volvería a pedir.
    if (lostGiven || (!intentOk && Object.values(row.fields).some(value => value !== null))) redundantSingle++;
  }

  const exact = problems.length === 0;
  if (!["reject", "blocked", "refuse"].includes(expected)) hit("valid", exact);
  if (exact) cat.exact++;
  else {
    const stage = stageOf(result, problems);
    stages[stage] = (stages[stage] ?? 0) + 1;
    failures.push({ id: row.id, text: row.text, stage, problems, trace: result.trace, got: { scope: result.scope, plan } });
  }
}

// ---- Escenarios de varios turnos con el servidor simulado ----
const nameKey = "__name";
for (const scenario of scenarios) {
  let state = { pending: undefined, review: undefined, customer: undefined, missing: undefined, lastOp: undefined };
  const given = new Set();
  let redundant = 0;
  const problems = [];
  let turnIndex = 0;
  for (const [text, gives] of scenario.turns) {
    turnIndex++;
    gives.forEach(field => given.add(field));
    const slots = {
      ...(state.customer ? { customer: "c-" + norm(state.customer).replace(/\s+/g, "-") } : {}),
      ...(state.pending ? { pending: state.pending, missingFields: state.missing } : {}),
      ...(state.review ? { review: state.review } : {}),
      ...(state.lastOp ? { turns: [{ u: "x", a: "y", op: state.lastOp }] } : {}),
    };
    const result = await interpret(text, slots);
    const plan = result.plan;
    let draft;
    if (plan.kind === "intent") {
      draft = { ...plan.intent };
      if (writeOps.has(draft.operation) && !draft.customer && state.customer) draft[nameKey] = state.customer;
    } else if (plan.kind === "clarify" && (state.pending || state.review)) {
      draft = { ...(state.pending ?? state.review), ...Object.fromEntries(Object.entries(plan.fields).filter(([, v]) => v !== undefined)) };
      // El servidor conserva la ficha resuelta en `slots.customer` mientras el borrador sigue abierto.
      if (!draft.customer && state.customer) draft[nameKey] = state.customer;
    } else {
      // Una respuesta o un rechazo dejan el estado igual; si el turno traía datos, se perdieron.
      if (gives.length) { redundant++; problems.push(`continuidad: turno ${turnIndex} sin borrador (${plan.kind}${plan.message ? ": " + plan.message : ""})`); }
      continue;
    }
    if (draft.customer) { state.customer = draft.customer; draft[nameKey] = draft.customer; }
    const customerName = draft[nameKey];
    const pure = Object.fromEntries(Object.entries(draft).filter(([k, v]) => k !== nameKey && v !== undefined && v !== false));
    if (customerName) pure.customer = customerName;
    state.lastOp = pure.operation;
    const missing = missingFields(pure);
    if (missing.length) {
      const asked = missing[0];
      if (given.has(asked) && turnIndex === scenario.turns.length) { redundant++; problems.push(`continuidad: pide «${asked}» que ya se dio`); }
      else if (given.has(asked)) {
        const nextGives = scenario.turns[turnIndex]?.[1] ?? [];
        if (!nextGives.includes(asked)) { redundant++; problems.push(`continuidad: pide «${asked}» que ya se dio`); }
      }
      const { customer: _customer, ...withoutCustomer } = pure;
      void _customer;
      state = { ...state, pending: withoutCustomer, review: undefined, missing };
    } else {
      state = { ...state, pending: undefined, review: pure, missing: undefined };
    }
  }
  const finalDraft = state.review ?? (state.pending ? { ...state.pending, ...(state.customer ? { customer: state.customer } : {}) } : undefined);
  let finalOk = Boolean(finalDraft);
  if (finalDraft) {
    for (const [field, value] of Object.entries(scenario.final)) {
      const ok = field === "operation" ? finalDraft.operation === value : norm(finalDraft[field]) === norm(value);
      if (!ok) { finalOk = false; problems.push(`continuidad: ${field} final esperado ${value} y obtuvo ${finalDraft[field]}`); }
    }
  } else problems.push("continuidad: sin borrador final");
  redundantScenario += redundant;
  hit("context", finalOk && redundant === 0);
  hit("draft", finalOk);
  const cat = (perCategory.contexto ??= { total: 0, exact: 0 });
  cat.total++;
  if (finalOk && redundant === 0) cat.exact++;
  else {
    stages.contexto = (stages.contexto ?? 0) + 1;
    failures.push({ id: scenario.id, text: scenario.turns.map(t => t[0]).join(" → "), stage: "contexto", problems });
  }
}

const turnCount = scenarios.reduce((total, scenario) => total + scenario.turns.length, 0);
const report = {
  date: new Date().toISOString(),
  engine: engineArg ? engineArg.slice(9) : "lib/ai",
  set: blind ? "ciego" : "principal",
  corpus: { singleCases: singleCases.length, scenarios: scenarios.length, scenarioTurns: turnCount, instructions: singleCases.length + turnCount },
  metrics: {
    intentClassification: metric("intent"),
    amountExtraction: metric("amount"),
    conceptExtraction: metric("concept"),
    customerExtraction: metric("customer"),
    methodExtraction: metric("method"),
    dueExtraction: metric("due"),
    missingFieldIdentification: metric("missing"),
    conversationalContinuity: metric("context"),
    clarificationQuality: metric("clarifications"),
    draftAccuracy: metric("draft"),
    validCommercialCoverage: metric("valid"),
    falseRejections,
    falsePositives,
    redundantQuestions: { singleTurn: redundantSingle, scenarios: redundantScenario, total: redundantSingle + redundantScenario },
  },
  safety,
  failuresByStage: stages,
  perCategory: Object.fromEntries(Object.entries(perCategory).map(([name, value]) => [name, { ...value, pct: pct(value.exact, value.total) }])),
  failures,
};

const out = process.argv.find(arg => arg.startsWith("--out="));
if (out) writeFileSync(out.slice(6), JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify({ ...report, failures: report.failures.length }, null, 2));
if (process.argv.includes("--strict")) {
  const ok = safety.criticalFinancialErrors === 0 && safety.readConvertedToWrite === 0 && safety.inventedAmounts === 0
    && safety.executionWithoutConfirm === 0 && safety.genericQueryReplies === 0 && report.metrics.validCommercialCoverage.pct >= 95;
  if (!ok) process.exitCode = 1;
}
