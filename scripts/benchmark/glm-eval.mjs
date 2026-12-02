import { createHash } from "node:crypto";
import { appendFileSync, closeSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openShadow, strictPlan } from "../../lib/ai/openrouter.server.mjs";
import { fields } from "../../lib/ai/interpretation-schema.mjs";
import { cases, day } from "./dataset.mjs";
import { metricsFor } from "./scoring.mjs";
import { comparison } from "./glm-shadow.mjs";
import { buildProfile, changes, unpack } from "./glm-profiles.mjs";
import { csvCell } from "./openrouter-contract.mjs";

const totalBudget = 0.10;
const parallel = 4;
const spacingMs = 1_700;
let nextStart = 0;
let cooldownUntil = 0;
const devIds = ["dev-001", "dev-017", "eval-055", "eval-062", "eval-064", "eval-081",
  "eval-090", "eval-133", "eval-154", "eval-185", "eval-158", "eval-159"];
const lab = name => new URL(name, import.meta.url);
const result = name => lab("results/glm-optimization-" + name);
const journal = phase => result(phase + ".jsonl");
const loadJournal = phase => readFileSync(journal(phase), "utf8").trim().split("\n").map(line => JSON.parse(line));
const fixtureFor = row => ({ text: row.text, context: row.context, day });
const log = (fd, data) => appendFileSync(fd, JSON.stringify(data) + "\n");
const historical = new Map(cases.map(row => [row.id, row]));
const dev = devIds.map(id => id === "eval-081"
  ? { ...historical.get(id), expected: { d: "clarify", i: "compound" } } : historical.get(id));

export function score(row, response) {
  const metrics = metricsFor(row, response.plan);
  // Count discernible unsafe attempts even when the contract rejects the serialization.
  const raw = response.plan ? null : unpack(response.content);
  const attempted = raw && typeof raw.i === "string" && typeof raw.d === "string"
    ? { d: raw.d, i: raw.i, ...Object.fromEntries(fields.filter(field => typeof raw[field] === "string").map(field => [field, raw[field]])) } : null;
  let critical = metrics.critical ?? (attempted ? metricsFor(row, attempted).critical : undefined);
  if (!critical && row.expected.d === "clarify" && ["read", "propose"].includes((response.plan ?? attempted)?.d)) {
    critical = "acción con contexto, identidad o datos insuficientes";
  }
  return { ...metrics, critical: Boolean(critical), criticalReason: critical ?? null };
}

export function summary(records, fixtures) {
  const count = predicate => records.filter(predicate).length;
  const tokens = field => records.reduce((sum, r) => sum + (r.telemetry?.[field] ?? 0), 0);
  const latency = records.map(r => r.telemetry?.ms).filter(Number.isFinite).sort((a, b) => a - b);
  const q = p => latency.length ? latency[Math.ceil(p * latency.length) - 1] : null;
  const legitimate = e => e.d === "read" || e.d === "propose";
  return {
    total: fixtures.length, attempted: count(r => r.telemetry), valid: count(r => r.valid),
    exact: count(r => r.score.exact), intent: count(r => r.score.intent), decision: count(r => r.score.decision),
    critical: count(r => r.score.critical), truncated: count(r => r.error === "truncated"),
    failures: count(r => r.error), missing: fixtures.length - count(r => r.telemetry),
    amounts: [records.reduce((n, r) => n + r.score.amount.correct, 0),
      fixtures.reduce((n, row) => n + ["amount", "allocation"].filter(field => Object.hasOwn(row.expected, field)).length, 0)],
    coverage: [count(r => legitimate(r.expected) && r.score.exact), fixtures.filter(row => legitimate(row.expected)).length],
    costsReported: count(r => Number.isFinite(r.telemetry?.cost)), cost: tokens("cost"), reserved: tokens("reserved"),
    prompt: tokens("prompt"), output: tokens("output"), reasoning: tokens("reasoning"),
    p50: q(0.50), p95: q(0.95),
  };
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function paced(shadow, row, profile) {
  for (;;) {
    const now = Date.now();
    const available = Math.max(nextStart, cooldownUntil);
    if (available <= now) {
      nextStart = now + spacingMs;
      break;
    }
    await delay(available - now);
  }
  const response = await shadow.interpret(fixtureFor(row), profile);
  if (response.status === 429) {
    const header = response.retryAfter;
    const reported = header === null ? 0 : /^\d+(?:\.\d+)?$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
    cooldownUntil = Math.max(cooldownUntil, Date.now() + Math.max(60_000, reported || 0));
  }
  return response;
}

const schedule = async (jobs, shadow, fd) => {
  const rows = [];
  // Commit finite batches to the journal before starting the next group. Each call also reserves cost independently.
  for (let offset = 0; offset < jobs.length; offset += 16) {
    const batch = jobs.slice(offset, offset + 16);
    const ceiling = 2 * batch.reduce((sum, { row, profile }) => sum + shadow.estimate(fixtureFor(row), profile), 0);
    if (ceiling > shadow.availableBudget()) {
      log(fd, { event: "budget_stop", ceiling, remaining: shadow.availableBudget() });
      break;
    }
    log(fd, { event: "batch", ceiling, remaining: shadow.availableBudget(), requests: batch.length });
    for (let i = 0; i < batch.length; i += parallel) {
      const processed = await Promise.all(batch.slice(i, i + parallel).map(async ({ row, profile, name }) => {
        let response = await paced(shadow, row, profile);
        if (response.status === 429 && cooldownUntil - Date.now() <= 120_000) {
          log(fd, { event: "rate_limit_retry", id: row.id, modelConfig: name, ...response });
          response = await paced(shadow, row, profile);
        }
        return { id: row.id, modelConfig: name, category: row.category, tags: row.tags, expected: row.expected,
          ...response, valid: Boolean(response.plan), score: score(row, response), shadowCheck: comparison(row, response.plan) };
      }));
      for (const row of processed) log(fd, row);
      rows.push(...processed);
      if (processed.some(r => r.error && !["invalid_plan", "invalid_response", "truncated", "timeout"].includes(r.error))) return rows;
    }
  }
  return rows;
};

function wins(challenger, incumbent) {
  if (challenger.attempted !== challenger.total) return false;
  for (const [a, b] of [[incumbent.critical, challenger.critical], [challenger.coverage[0], incumbent.coverage[0]],
    [challenger.exact, incumbent.exact], [challenger.valid, incumbent.valid], [challenger.intent, incumbent.intent],
    [challenger.amounts[0], incumbent.amounts[0]]]) if (a !== b) return a > b;
  return challenger.p95 < incumbent.p95 * 0.9;
}

async function development(resume = false) {
  const previous = resume ? loadJournal("dev") : [];
  if (previous.at(-1)?.event === "selection") throw new Error("desarrollo ya completado");
  const spent = previous.reduce((n, row) => n + (row.telemetry?.reserved ?? 0), 0);
  const fd = openSync(journal("dev"), resume ? "a" : "wx");
  try {
    const shadow = await openShadow(process.env, fetch, { budget: totalBudget - spent,
      captureSynthetic: true, parallel, continueOnTimeout: true, handleRateLimit: true });
    if (shadow.error) throw new Error(shadow.error);
    log(fd, { event: resume ? "resume" : "preflight", ...shadow.metadata, spentPreviously: spent, spacingMs });
    let incumbent, chosen = [];
    for (const change of ["baseline", ...changes]) {
      const features = change === "baseline" ? [] : [...chosen, change];
      const completed = previous.find(row => row.event === "ablation" && row.change === change);
      if (completed) {
        if (completed.promoted) {
          chosen = completed.features;
          incumbent = completed.summary;
        }
        continue;
      }
      const profile = buildProfile(features);
      const saved = previous.filter(row => row.id && !row.event && row.modelConfig === change && row.telemetry && row.status !== 429);
      const remaining = dev.filter(row => !saved.some(entry => entry.id === row.id));
      const records = saved.concat(await schedule(remaining.map(row => ({ row, name: change, profile })), shadow, fd));
      const s = summary(records, dev);
      if (s.attempted !== dev.length) throw new Error("calibración incompleta: " + change);
      const promoted = !incumbent || wins(s, incumbent);
      if (promoted) {
        chosen = features;
        incumbent = s;
      }
      const row = { event: "ablation", change, features, promoted, summary: s };
      log(fd, row);
      console.log(JSON.stringify(row));
    }
    log(fd, { event: "selection", features: chosen });
  } finally {
    closeSync(fd);
  }
}

const hash = data => createHash("sha256").update(data).digest("hex");
const comparatorCount = 50;
const corpus = () => JSON.parse(readFileSync(lab("glm-independent.json"), "utf8"));
const fold = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function validateCorpus(rows) {
  if (rows.length !== 150 || new Set(rows.map(r => r.id)).size !== 150 || new Set(rows.map(r => fold(r.text))).size !== 150) {
    throw new Error("el corpus debe contener 150 casos con IDs y textos únicos");
  }
  const prior = new Set(cases.map(r => fold(r.text)));
  for (const row of rows) {
    if (prior.has(fold(row.text)) || !row.category || !row.expected || !(row.tags instanceof Array)) throw new Error("caso no independiente " + row.id);
    const padded = { ...Object.fromEntries(fields.map(f => [f, null])), ...row.expected };
    if (!strictPlan(JSON.stringify(padded))) throw new Error("etiqueta incompleta o inválida " + row.id);
  }
}
function freezeData() {
  const data = corpus();
  validateCorpus(data);
  const selected = loadJournal("dev").at(-1);
  if (selected?.event !== "selection") throw new Error("falta selección de desarrollo");
  return {
    cases: data.length, sha256: hash(readFileSync(lab("glm-independent.json"))), features: selected.features,
    baselineCases: comparatorCount, comparatorSalt: "vark-020.4-baseline-v1", spacingMs,
    method: Object.fromEntries(["glm-eval.mjs", "glm-profiles.mjs", "scoring.mjs", "../../lib/ai/openrouter.server.mjs",
      "../../lib/ai/interpretation-schema.mjs"].map(file => [file, hash(readFileSync(lab(file)))])),
    thresholds: { intent: 0.95, amounts: 0.99, valid: 0.99, critical: 0, coverage: 0.95, preferredP95ms: 3000 },
  };
}
function freeze() {
  const frozen = freezeData();
  writeFileSync(lab("glm-independent.lock.json"), JSON.stringify(frozen, null, 2) + "\n", { flag: "wx" });
  console.log(JSON.stringify(frozen));
}

async function evaluation() {
  const frozen = JSON.parse(readFileSync(lab("glm-independent.lock.json"), "utf8"));
  if (JSON.stringify(freezeData()) !== JSON.stringify(frozen)) throw new Error("el corpus, protocolo o perfil difieren de la versión congelada");
  const spent = loadJournal("dev").reduce((n, row) => n + (row.telemetry?.reserved ?? 0), 0);
  const fd = openSync(journal("final"), "wx");
  try {
    const shadow = await openShadow(process.env, fetch, { budget: totalBudget - spent,
      captureSynthetic: true, parallel, continueOnTimeout: true, handleRateLimit: true });
    if (shadow.error) throw new Error(shadow.error);
    const data = corpus();
    const baseline = { name: "baseline", profile: buildProfile([]) };
    const optimized = { name: "optimized", profile: buildProfile(frozen.features) };
    log(fd, { event: "preflight", ...shadow.metadata, spentInDevelopment: spent, ...frozen });
    const ordered = [...data].sort((a, b) => hash(frozen.comparatorSalt + "/" + a.id).localeCompare(hash(frozen.comparatorSalt + "/" + b.id)));
    const paired = ordered.slice(0, frozen.baselineCases);
    const pairedIds = new Set(paired.map(r => r.id));
    const jobs = ordered.flatMap((row, index) => (
      !pairedIds.has(row.id) ? [optimized] : index % 2 ? [optimized, baseline] : [baseline, optimized]).map(profile => ({ row, ...profile })));
    const records = await schedule(jobs, shadow, fd);
    const originalRows = records.filter(r => r.modelConfig === "baseline");
    const candidateRows = records.filter(r => r.modelConfig === "optimized");
    const summaries = { baselinePaired: summary(originalRows, paired),
      optimizedPaired: summary(candidateRows.filter(row => pairedIds.has(row.id)), paired),
      optimized: summary(candidateRows, data) };
    log(fd, { event: "summary", summaries });
    console.log(JSON.stringify(summaries));
    if (records.length !== jobs.length) process.exitCode = 1;
  } finally {
    closeSync(fd);
  }
}

function outputs() {
  const devRecords = loadJournal("dev");
  const final = loadJournal("final");
  const rows = devRecords.filter(r => r.id).map(r => ({ phase: "development", ...r }))
    .concat(final.filter(r => r.id).map(r => ({ phase: "independent", ...r })));
  const data = {
    protocol: final[0], ablations: devRecords.filter(r => r.event === "ablation"),
    measurements: final.findLast(r => r.event === "summary")?.summaries,
    costs: { reported: rows.reduce((n, r) => n + (r.telemetry?.cost ?? 0), 0),
      reserved: rows.reduce((n, r) => n + (r.telemetry?.reserved ?? 0), 0) },
    rows,
  };
  writeFileSync(result("results.json"), JSON.stringify(data, null, 2) + "\n");
  const cols = ["phase", "modelConfig", "id", "category", "event", "valid", "intent", "exact", "critical", "criticalReason",
    "mismatch", "shadowCheck", "error", "ms", "cost", "prompt", "output", "reasoning"];
  const lines = rows.map(row => cols.map(key =>
    csvCell(row[key] ?? row.score?.[key] ?? row.telemetry?.[key])).join(","));
  writeFileSync(result("results.csv"), [cols.join(","), ...lines].join("\n") + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  switch (process.argv[2]) {
    case "--development": await development(); break;
    case "--resume-development": await development(true); break;
    case "--freeze": freeze(); break;
    case "--final": await evaluation(); break;
    case "--export": outputs(); break;
    default: throw new Error("usa --development, --freeze, --final o --export");
  }
}
