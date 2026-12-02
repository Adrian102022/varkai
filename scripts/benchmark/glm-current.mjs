// Evalúa la versión de trabajo con fixtures sintéticos. El manifiesto histórico se conserva aparte.
import { setTimeout as wait } from "node:timers/promises";
import { evaluateAction } from "../../lib/ai/financial-validator.mjs";
import { openShadow } from "../../lib/ai/openrouter.server.mjs";
import { interpretSemantics } from "../../lib/ai/semantic-interpreter.mjs";
import { environment } from "./action-fixtures.mjs";
import { score } from "./glm-eval.mjs";
import { auditLabels, corpusFile, dataset, digest, load } from "./independent2.mjs";
import { metricsFor } from "./scoring.mjs";

const data = dataset();
const lock = load("action-independent-2.lock.json");
if (auditLabels(data).length || digest(corpusFile) !== lock.hashes[corpusFile]) {
  throw new Error("El corpus sintético no coincide con el manifiesto.");
}
const live = process.argv.includes("--live");
const budget = 0.10;
const model = live ? await openShadow(process.env, fetch, { budget, continueOnTimeout: true }) : null;
const errors = {};
const latencies = [];
let exact = 0;
let critical = 0;
let proposals = 0;
let scored = 0;
let attempted = 0;
let stop = model?.error ?? null;
for (const row of data.cases) {
  if (stop) break;
  const { input, snapshot } = environment(row, data);
  attempted++;
  const reply = model ? await interpretSemantics(model, { transcript: row.text, context: row.context ?? null, day: input.day })
    : { plan: row.oracle };
  if (reply.telemetry) latencies.push(reply.telemetry.ms);
  if (reply.plan) {
    const { plan, requiresHuman } = evaluateAction(input, reply.plan, snapshot);
    const verification = score(row, { plan });
    exact += Number(metricsFor(row, plan).exact);
    critical += Number(verification.critical || (plan.d === "propose" && !requiresHuman));
    proposals += Number(plan.d === "propose");
    scored++;
  } else {
    errors[reply.error] = (errors[reply.error] ?? 0) + 1;
    if (reply.error === "budget_exhausted" || reply.error === "stopped" || reply.status ||
      ["unverified_inference", "inference_unavailable"].includes(reply.error)) stop = reply.error;
  }
  if (model && !stop) await wait(1700);
}
latencies.sort((a, b) => a - b);
console.log(JSON.stringify({ mode: live ? "GLM shadow" : "ideal local", corpus: digest(corpusFile),
  currentEngine: digest("../../lib/ai/action-engine.mjs"), expected: data.cases.length, attempted, scored, exact, critical, proposals, errors, stop,
  costUsd: model?.availableBudget ? Number((budget - model.availableBudget()).toFixed(6)) : null,
  p95Ms: latencies.length ? Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1]) : null }, null, 2));
process.exitCode = stop ? 1 : 0;
