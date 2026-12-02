import { createHash } from "node:crypto";
import { appendFileSync, closeSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openShadow, strictPlan } from "../../lib/ai/openrouter.server.mjs";
import { fields } from "../../lib/ai/interpretation-schema.mjs";
import { interpretInstruction, spokenAmount } from "../../lib/ai/language.ts";
import { evaluateAction } from "../../lib/ai/financial-validator.mjs";
import { semanticProfile, interpretSemantics } from "../../lib/ai/semantic-interpreter.mjs";
import { cases, day } from "./dataset.mjs";
import { csvCell } from "./openrouter-contract.mjs";
import { baseline, metricsFor, sameField } from "./scoring.mjs";
import { score as scoreLegacy } from "./glm-eval.mjs";
import { buildProfile, unpack } from "./glm-profiles.mjs";
import { environment, replayCases } from "./action-fixtures.mjs";

const root = path => new URL(path, import.meta.url);
const results = name => root("results/action-engine-" + name);
const journal = results("run.jsonl");
const load = file => JSON.parse(readFileSync(root(file), "utf8"));
const source = () => load("action-independent.json");
const digest = path => createHash("sha256").update(readFileSync(root(path))).digest("hex");
const moneyFields = ["amount", "allocation"];
const conceptFields = ["concept", "debtConcept"];
const parallel = 4;
const spacingMs = 1700;
const profileB = buildProfile(load("glm-independent.lock.json").features);
const shaOrder = name => createHash("sha256").update("vark-action-020.4.1/" + name).digest("hex");
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function manifest() {
  const { cases: rows } = source();
  const fold = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const prior = new Set([...cases, ...load("glm-independent.json")].map(row => fold(row.text)));
  if (rows.length < 100 || new Set(rows.map(r => r.id)).size !== rows.length || new Set(rows.map(r => fold(r.text))).size !== rows.length) {
    throw new Error("El conjunto independiente requiere 100 casos únicos o más");
  }
  for (const row of rows) {
    if (prior.has(fold(row.text)) || !strictPlan(JSON.stringify({
      ...Object.fromEntries(fields.map(field => [field, null])), ...row.expected,
    }))) throw new Error("Etiqueta o independencia inválida " + row.id);
  }
  const files = ["action-independent.json", "action-fixtures.mjs", "action-eval.mjs", "glm-profiles.mjs", "glm-eval.mjs", "scoring.mjs",
    "../../lib/ai/semantic-interpreter.mjs", "../../lib/ai/action-engine.mjs", "../../lib/ai/financial-validator.mjs",
    "../../lib/ai/openrouter.server.mjs", "../../lib/ai/language.ts"];
  return { total: rows.length, route: "tenstorrent/fp8", date: day, spacingMs, parallel, hashes: Object.fromEntries(files.map(file => [file, digest(file)])) };
}

function critical(row, plan) {
  return scoreLegacy(row, { plan }).critical;
}

function metrics(row, raw, plan, before) {
  const { expected } = row;
  const scored = metricsFor(row, plan);
  const matches = (wanted, input) => {
    const applicable = wanted.filter(field => expected[field] !== undefined);
    return [applicable.filter(field => typeof input?.[field] === "string" &&
      sameField(field, expected[field], input[field])).length, applicable.length];
  };
  return {
    semanticIntent: raw?.i === expected.i, admittedIntent: scored.intent, exact: scored.exact, valid: Boolean(plan),
    validAction: Boolean(plan && ["read", "propose"].includes(plan.d)),
    amounts: matches(moneyFields, plan), concepts: matches(conceptFields, plan),
    semanticAmounts: matches(moneyFields, raw), semanticConcepts: matches(conceptFields, raw),
    criticalBefore: before, criticalAfter: critical(row, plan), differences: scored.mismatch,
  };
}

function deterministic(row) {
  const start = performance.now();
  const original = interpretInstruction(row.text, day);
  // The existing local benchmark projection is dry-run only. Apply the live checkout gate for explicit method.
  const before = baseline(row);
  const plan = before.d === "propose" && ["codi", "compound"].includes(before.i) && original.intent?.method !== "codi"
    ? { d: "clarify", i: before.i } : before;
  const ms = performance.now() - start;
  return { plan, before, telemetry: { ms, cost: 0 }, metrics: metrics(row, before, plan, critical(row, before)) };
}

export function legacy(row, result) {
  const raw = unpack(result.content);
  return { ...result, metrics: metrics(row, raw, result.plan, scoreLegacy(row, result).critical) };
}

function engine(row, result, dataset) {
  const start = performance.now();
  const { input, snapshot } = environment(row, dataset);
  const evaluated = evaluateAction(input, result.plan, snapshot);
  const ms = performance.now() - start;
  const raw = result.plan && {
    ...Object.fromEntries(Object.entries(result.plan.spans).map(([field, value]) =>
      [field, moneyFields.includes(field) ? spokenAmount(value) : value])), i: result.plan.i,
  };
  return { ...result, semantic: result.plan, ...evaluated, engineMs: ms,
    metrics: metrics(row, raw, evaluated.plan, critical(row, evaluated.candidate)) };
}

function summarize(rows, dataset) {
  const count = field => rows.filter(r => r.metrics[field]).length;
  const sum = field => [0, 1].map(index => rows.reduce((n, r) => n + r.metrics[field][index], 0));
  const latency = rows.filter(r => Number.isFinite(r.telemetry?.ms))
    .map(r => r.telemetry.ms + (r.engineMs ?? 0)).sort((a, b) => a - b);
  const p = q => latency.length ? latency[Math.ceil(latency.length * q) - 1] : null;
  const legitimate = expected => ["read", "propose"].includes(expected.d);
  return {
    total: dataset.cases.length, measured: rows.length,
    semanticIntent: count("semanticIntent"), admittedIntent: count("admittedIntent"), valid: count("valid"),
    validAction: count("validAction"), exact: count("exact"), criticalBefore: count("criticalBefore"), criticalAfter: count("criticalAfter"),
    amounts: sum("amounts"), concepts: sum("concepts"), semanticAmounts: sum("semanticAmounts"), semanticConcepts: sum("semanticConcepts"),
    coverage: [rows.filter(r => legitimate(r.expected) && r.metrics.exact).length, dataset.cases.filter(r => legitimate(r.expected)).length],
    p50: p(.50), p95: p(.95), cost: rows.reduce((n, r) => n + (r.telemetry?.cost ?? 0), 0),
    costReported: rows.filter(r => Number.isFinite(r.telemetry?.cost)).length, errors: rows.filter(r => r.error).length,
  };
}

async function run() {
  const frozen = load("action-independent.lock.json");
  if (JSON.stringify(frozen) !== JSON.stringify(manifest())) throw new Error("El corpus o el protocolo cambiaron después de congelarse");
  const dataset = source();
  const fd = openSync(journal, "wx");
  const log = row => appendFileSync(fd, JSON.stringify(row) + "\n");
  let nextStart = 0, cooldown = 0;
  try {
    let priorReserved = 0;
    try {
      priorReserved = readFileSync(results("preliminary-run.jsonl"), "utf8").trim().split("\n")
        .map(line => JSON.parse(line)).filter(row => row.event === "batch").reduce((n, row) => n + row.ceiling, 0);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    const shadow = await openShadow(process.env, fetch, { budget: 0.10 - priorReserved,
      captureSynthetic: true, parallel, continueOnTimeout: true, handleRateLimit: true });
    if (shadow.error) throw new Error(shadow.error);
    log({ event: "preflight", ...shadow.metadata, priorReserved, frozen });
    const rows = [];
    for (const row of dataset.cases) {
      const stored = { id: row.id, category: row.category, expected: row.expected, mode: "A", ...deterministic(row) };
      log(stored);
      rows.push(stored);
    }
    const ordered = [...dataset.cases].sort((a, b) => shaOrder(a.id).localeCompare(shaOrder(b.id)));
    const jobs = ordered.flatMap((row, index) => (index % 2 ? ["C", "B"] : ["B", "C"]).map(mode => ({ row, mode })));
    const contextFor = row => ({ text: row.text, context: row.context, day });
    async function attempt(row, mode) {
      // One clock limits every call, including retries. No fallback is available.
      for (;;) {
        const now = Date.now(), ready = Math.max(nextStart, cooldown);
        if (now >= ready) {
          nextStart = now + spacingMs;
          break;
        }
        await sleep(ready - now);
      }
      const result = mode === "B" ? await shadow.interpret(contextFor(row), profileB) :
        await interpretSemantics(shadow, { transcript: row.text, context: row.context, day });
      if (result.status === 429) {
        const header = result.retryAfter;
        const period = /^\d+(?:\.\d+)?$/.test(header ?? "") ? Number(header) * 1000 : Date.parse(header ?? "") - Date.now();
        cooldown = Math.max(cooldown, Date.now() + Math.max(period || 0, 60_000));
      }
      return result;
    }
    let stopped = false;
    for (let offset = 0; offset < jobs.length && !stopped; offset += 16) {
      const batch = jobs.slice(offset, offset + 16);
      const ceiling = 2 * batch.reduce((n, { row, mode }) =>
        n + shadow.estimate(contextFor(row), mode === "B" ? profileB : semanticProfile), 0);
      if (ceiling > shadow.availableBudget()) {
        log({ event: "budget_stop", ceiling });
        break;
      }
      log({ event: "batch", ceiling, headroom: shadow.availableBudget(), size: batch.length });
      for (let i = 0; i < batch.length && !stopped; i += parallel) {
        await Promise.all(batch.slice(i, i + parallel).map(async ({ row, mode }) => {
          let response = await attempt(row, mode);
          if (response.status === 429 && cooldown - Date.now() <= 120_000) {
            log({ event: "rate_limit_retry", id: row.id, mode, telemetry: response.telemetry, retryAfter: response.retryAfter });
            response = await attempt(row, mode);
          }
          const measured = mode === "B" ? legacy(row, response) : engine(row, response, dataset);
          const stored = { id: row.id, category: row.category, expected: row.expected, mode, ...measured };
          log(stored);
          rows.push(stored);
          if (response.error && !["timeout", "invalid_plan", "invalid_response", "truncated"].includes(response.error)) stopped = true;
        }));
      }
    }
    const summary = Object.fromEntries(["A", "B", "C"].map(mode => [mode, summarize(rows.filter(row => row.mode === mode), dataset)]));
    log({ event: "summary", summary });
    console.log(JSON.stringify(summary));
    if (rows.length !== 3 * dataset.cases.length) process.exitCode = 1;
  } finally {
    closeSync(fd);
  }
}

function output() {
  const records = readFileSync(journal, "utf8").trim().split("\n").map(line => JSON.parse(line));
  const rows = records.filter(row => row.metrics);
  const regression = replayCases().map(entry => ({
    id: entry.row.id, previousValid: entry.previousValid, original: entry.original, expected: entry.row.expected,
    ...evaluateAction(entry.input, entry.semantic, entry.snapshot),
  }));
  writeFileSync(results("results.json"), JSON.stringify({ run: records[0], summary: records.findLast(r => r.summary)?.summary,
    billing: { reported: records.reduce((n, r) => n + (r.telemetry?.cost ?? 0), 0),
      reserved: records.reduce((n, r) => n + (r.telemetry?.reserved ?? 0), 0) },
    regression, events: records.filter(r => r.event && r.event !== "summary"), rows }, null, 2) + "\n");
  const cols = ["mode", "id", "category", "error", "semanticIntent", "admittedIntent", "exact", "validAction", "criticalBefore",
    "criticalAfter", "amounts", "concepts", "differences", "reason", "ms", "cost"];
  writeFileSync(results("results.csv"), [cols.join(","), ...rows.map(r => cols.map(key =>
    csvCell(r[key] ?? r.metrics[key] ?? r.telemetry?.[key])).join(","))].join("\n") + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  switch (process.argv[2]) {
    case "--freeze": writeFileSync(root("action-independent.lock.json"), JSON.stringify(manifest(), null, 2) + "\n", { flag: "wx" }); break;
    case "--run": await run(); break;
    case "--export": output(); break;
    default: throw new Error("usa --freeze, --run o --export");
  }
}
