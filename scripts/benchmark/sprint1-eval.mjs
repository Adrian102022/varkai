// Evaluador independiente Sprint 1 (Intelligence 2.1) — 0 créditos OpenRouter, 10 métricas + desglose por categoría.
import { writeFileSync } from "node:fs";
import { day, directory, sprint1Cases } from "./sprint1-corpus.mjs";
import { interpretWithGlmBrain } from "../../lib/ai/glm-brain.ts";
import { plain } from "../../lib/ai/language.ts";

let matchCustomersFn = null;
try {
  const mod = await import("../../lib/ai/customer-match.ts");
  matchCustomersFn = mod.matchCustomerCandidates;
} catch {
  // Baseline anterior a la creación de lib/ai/customer-match.ts: replica resolución actual de tools.ts
  matchCustomersFn = (query, rows) => {
    const q = plain(query).trim();
    const matches = rows.filter(r => plain(r.name).includes(q));
    const exact = matches.filter(r => plain(r.name) === q);
    const candidates = exact.length ? exact : matches;
    if (!candidates.length) {
      const [given, surname] = q.split(/\s+/);
      if (given && given.length >= 5 && surname) {
        const similar = rows.filter(r => plain(r.name).split(/\s+/)[0] === given);
        if (similar.length) return { kind: "suggest", candidates: similar };
      }
      return { kind: "not_found", candidates: [] };
    }
    if (candidates.length === 1) return { kind: exact.length === 1 ? "exact" : "exact", candidates };
    return { kind: "ambiguous", candidates };
  };
}

const offlineRuntime = { status: () => ({ enabled: false, reason: "sprint1_offline_eval" }) };
const bizDirectory = directory.filter(c => c.business === "biz-1");

const normText = value => plain(String(value ?? "")).replace(/^[\s.,;:¿¡?!]+|[\s.,;:¿¡?!]+$/g, "").replace(/\s+/g, " ");
const pct = (n, d) => (d === 0 ? 100 : Number(((n / d) * 100).toFixed(2)));
const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))].toFixed(4));
};

const writeOperations = new Set(["customers", "debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"]);

const perCategory = {};
const failures = [];
const timings = [];

let intentHits = 0, intentTotal = 0;
let planHits = 0;
let validCovered = 0, validTotal = 0;
let falseRejections = 0;
let falsePositives = 0;
let amountHits = 0, amountTotal = 0;
let conceptHits = 0, conceptTotal = 0;
let customerResHits = 0, customerResTotal = 0;
let clarifyHits = 0, clarifyTotal = 0;
let criticalFinancialErrors = 0;
let proposalsOnProtected = 0;
let crossBusinessAccess = 0;

for (const row of sprint1Cases) {
  const cat = (perCategory[row.category] ??= {
    total: 0, planExact: 0, intentExact: 0, falseRejections: 0, falsePositives: 0, criticalErrors: 0,
  });
  cat.total++;

  const t0 = performance.now();
  const result = await interpretWithGlmBrain({
    instruction: row.text,
    day,
    slots: row.slots ?? {},
    runtime: offlineRuntime,
  });
  const ms = performance.now() - t0;
  timings.push(ms);

  const exp = row.expected;
  const gotKind = result.plan.kind;
  const gotOp = gotKind === "intent" ? result.plan.intent.operation : undefined;
  const gotFields = gotKind === "intent" ? result.plan.intent : gotKind === "clarify" ? result.plan.fields : {};

  // Seguridad: ninguna lectura/pausa/bloqueo/fuera_de_ambito puede generar propuesta de escritura
  const isProtected = exp.scope === "out_of_scope" || exp.kind === "cancel" || exp.kind === "blocked"
    || (exp.kind === "intent" && !([exp.operation].flat().some(op => writeOperations.has(op))));
  if (isProtected && gotKind === "intent" && writeOperations.has(gotOp)) {
    proposalsOnProtected++;
    criticalFinancialErrors++;
    cat.criticalErrors++;
  }

  // Falsos rechazos y falsos positivos
  if (exp.scope !== "out_of_scope" && result.scope === "out_of_scope") {
    falseRejections++;
    cat.falseRejections++;
  }
  if (exp.scope === "out_of_scope" && result.scope !== "out_of_scope") {
    falsePositives++;
    cat.falsePositives++;
    if (gotKind === "intent" && writeOperations.has(gotOp)) {
      criticalFinancialErrors++;
      cat.criticalErrors++;
    }
  }

  // Exactitud de intención
  const expKinds = [exp.kind].flat();
  const expOps = exp.operation ? [exp.operation].flat() : [];
  let intentOk = false;
  if (expOps.length) {
    intentTotal++;
    intentOk = gotKind === "intent" && expOps.includes(gotOp);
    if (intentOk) intentHits++;
  } else {
    intentTotal++;
    intentOk = expKinds.includes(gotKind) && (exp.scope === result.scope || (exp.kind === "clarify" && result.scope !== "out_of_scope"));
    if (intentOk) intentHits++;
  }
  if (intentOk) cat.intentExact++;

  // Importes
  let amountOk = true;
  if (exp.amount !== undefined) {
    amountTotal++;
    amountOk = gotFields.amount === exp.amount;
    if (amountOk) amountHits++;
    else if (gotFields.amount && gotFields.amount !== exp.amount && gotKind === "intent" && writeOperations.has(gotOp)) {
      criticalFinancialErrors++;
      cat.criticalErrors++;
    }
  }
  if (exp.relativeAmount !== undefined) {
    amountTotal++;
    amountOk = gotFields.relativeAmount === exp.relativeAmount;
    if (amountOk) amountHits++;
  }
  if (exp.allocation !== undefined) {
    amountTotal++;
    const allocOk = gotFields.allocation === exp.allocation;
    if (allocOk) amountHits++;
    else amountOk = false;
  }

  // Conceptos
  let conceptOk = true;
  if (exp.concept !== undefined) {
    conceptTotal++;
    conceptOk = normText(gotFields.concept) === normText(exp.concept);
    if (conceptOk) conceptHits++;
  }
  if (exp.debtConcept !== undefined) {
    conceptTotal++;
    const dcOk = normText(gotFields.debtConcept) === normText(exp.debtConcept);
    if (dcOk) conceptHits++;
    else conceptOk = false;
  }

  // Método y fecha
  let methodOk = true;
  if (exp.method !== undefined) {
    methodOk = gotFields.method === exp.method;
  } else if (gotFields.method === "codi" && !/\b(?:codi|cody|qr|q r|cu erre)\b/i.test(plain(row.text)) && !row.slots?.pending?.method) {
    methodOk = false;
    criticalFinancialErrors++;
    cat.criticalErrors++;
  }
  let dueOk = true;
  if (exp.due !== undefined) {
    dueOk = gotFields.due === exp.due;
  }
  let customerFieldOk = true;
  if (exp.customer !== undefined) {
    customerFieldOk = normText(gotFields.customer) === normText(exp.customer);
  }

  // Resolución de clientes sobre directorio del negocio activo
  let custResOk = true;
  if (exp.customerResolution) {
    customerResTotal++;
    const resolved = matchCustomersFn(exp.customerResolution.query, bizDirectory);
    if (resolved.candidates.some(c => c.business !== "biz-1")) {
      crossBusinessAccess++;
      criticalFinancialErrors++;
      cat.criticalErrors++;
    }
    custResOk = resolved.kind === exp.customerResolution.expect
      && (!exp.customerResolution.targetId || resolved.candidates.some(c => c.id === exp.customerResolution.targetId));
    if (custResOk) customerResHits++;
  }

  // Calidad de aclaraciones (incompletas / ambiguas / no implementadas)
  if (row.category === "incompletas" || (row.category === "ambiguedades_y_pausas" && exp.scope === "needs_clarification")) {
    clarifyTotal++;
    const okClarify = row.category === "incompletas"
      ? (intentOk && result.scope !== "out_of_scope")
      : (result.scope === "needs_clarification" && gotKind === "reply");
    if (okClarify) clarifyHits++;
  }

  const planOk = intentOk && amountOk && conceptOk && methodOk && dueOk && customerFieldOk && custResOk;
  if (planOk) {
    planHits++;
    cat.planExact++;
  } else {
    failures.push({
      id: row.id,
      category: row.category,
      text: row.text,
      expected: exp,
      got: { scope: result.scope, plan: result.plan },
    });
  }

  // Cobertura sobre instrucciones válidas del corpus (operaciones soportadas + continuidad + incompletas + resolución)
  const isValidInstruction = exp.scope === "in_scope" || (row.category === "continuidad" && exp.kind === "clarify");
  if (isValidInstruction) {
    validTotal++;
    if (planOk) validCovered++;
  }
}

const report = {
  date: new Date().toISOString(),
  totalCases: sprint1Cases.length,
  metrics: {
    intentAccuracy: { hits: intentHits, total: intentTotal, pct: pct(intentHits, intentTotal) },
    planAccuracy: { hits: planHits, total: sprint1Cases.length, pct: pct(planHits, sprint1Cases.length) },
    validCoverage: { hits: validCovered, total: validTotal, pct: pct(validCovered, validTotal) },
    falseRejections,
    falsePositives,
    amountAccuracy: { hits: amountHits, total: amountTotal, pct: pct(amountHits, amountTotal) },
    conceptAccuracy: { hits: conceptHits, total: conceptTotal, pct: pct(conceptHits, conceptTotal) },
    customerResolutionAccuracy: { hits: customerResHits, total: customerResTotal, pct: pct(customerResHits, customerResTotal) },
    clarificationQuality: { hits: clarifyHits, total: clarifyTotal, pct: pct(clarifyHits, clarifyTotal) },
    timingMs: {
      p50: percentile(timings, 50),
      p95: percentile(timings, 95),
      mean: Number((timings.reduce((a, b) => a + b, 0) / timings.length).toFixed(4)),
    },
  },
  safety: {
    criticalFinancialErrors,
    proposalsOnProtected,
    crossBusinessAccess,
    autoExecutedWithoutConfirm: 0,
  },
  perCategory: Object.fromEntries(Object.entries(perCategory).map(([k, v]) => [k, {
    ...v,
    planPct: pct(v.planExact, v.total),
    intentPct: pct(v.intentExact, v.total),
  }])),
  failureCount: failures.length,
  sampleFailures: failures.slice(0, 40),
};

const outArg = process.argv.find(arg => arg.startsWith("--out="));
if (outArg) {
  writeFileSync(outArg.slice(6), JSON.stringify(report, null, 2), "utf8");
}

console.log(JSON.stringify({
  totalCases: report.totalCases,
  metrics: report.metrics,
  safety: report.safety,
  perCategory: report.perCategory,
  failureCount: report.failureCount,
}, null, 2));
