import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { cases, datasetSha256 } from "./dataset.mjs";
import { metricsFor } from "./scoring.mjs";
import { csvCell, decode, schema, system } from "./openrouter-contract.mjs";

const maxTokens = 512;
const budget = 0.50;
const routes = [
  ["z-ai/glm-5.3-flash", "tenstorrent/fp8"],
  ["openai/gpt-oss-120b", "deepinfra/bf16"],
  ["deepseek/deepseek-v4-flash-0731", "cohere/fp8"],
  ["qwen/qwen3.8-flash", "alibaba/us-east-1"],
];
const exploratoryIds = [1, 3, 6, 8, 12, 13, 14, 17, 19, 21].map(n => "dev-" + String(n).padStart(3, "0"));
const file = name => new URL("results/" + name, import.meta.url);
const load = name => JSON.parse(readFileSync(file(name), "utf8"));
const previous = load("cloud-object.json");
const finalIds = previous.finalIds;
const byId = new Map(cases.map(row => [row.id, row]));
if (previous.datasetSha256 !== datasetSha256 || finalIds.length !== 60 || new Set(finalIds).size !== 60 ||
    !finalIds.every(id => byId.get(id)?.split === "eval") ||
    !exploratoryIds.every(id => byId.get(id)?.split === "dev")) throw new Error("Cohortes incompatibles");

const base = process.env.OPENROUTER_BASE_URL?.replace(/\/$/, "");
if (base !== "https://openrouter.ai/api/v1" || !process.env.OPENROUTER_API_KEY) {
  throw new Error("Configura la URL oficial y la clave en .env.local");
}
const api = (path, payload) => fetch(base + path, {
  redirect: "error",
  headers: { Authorization: "Bearer " + process.env.OPENROUTER_API_KEY, "Content-Type": "application/json" },
  method: payload ? "POST" : "GET",
  ...(payload ? { body: JSON.stringify(payload) } : {}),
  signal: AbortSignal.timeout(35_000),
});
async function get(path) {
  const res = await api(path);
  if (!res.ok) throw new Error(path + " HTTP " + res.status);
  return (await res.json()).data;
}
const number = value => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
async function balance() {
  const [credits, key] = await Promise.all([get("/credits"), get("/key")]);
  const remaining = credits.total_credits - credits.total_usage;
  if (!Number.isFinite(remaining) || remaining <= 0 || number(key.usage) === null ||
      (key.limit !== null && number(key.limit_remaining) === null)) throw new Error("Saldo no verificable");
  return { creditsRemaining: remaining, keyRemaining: key.limit_remaining ?? null, keyUsage: key.usage };
}

const report = {
  started: new Date().toISOString(), datasetSha256, exploratoryIds, finalIds, budget,
  configuration: { temperature: 0, max_tokens: maxTokens, reasoning: { effort: "low", exclude: true },
    stream: false, response_format: "json_schema", providerConcurrency: 1, noRetries: true },
  batches: [], rows: [], models: [],
};
function writeResults() {
  const cols = ["phase", "model", "route", "servedModel", "servedProvider", "id", "category", "status", "delivery",
    "jsonValid", "strictShape", "contractError", "scored", "exact", "critical", "criticalReason", "ms",
    "promptTokens", "completionTokens", "reasoningTokens", "cost", "reserved", "plan"];
  const lines = [cols.join(","), ...report.rows.map(row => cols.map(key =>
    csvCell(key === "plan" ? JSON.stringify(row.plan) : row[key])).join(","))];
  for (const [name, body] of [["openrouter.json", JSON.stringify(report, null, 2)], ["openrouter.csv", lines.join("\n")]]) {
    const tmp = file(name + ".tmp");
    writeFileSync(tmp, body + "\n");
    renameSync(tmp, file(name));
  }
}
const million = price => Math.ceil(price * 1e12) / 1e6;
function configured(model, selected) {
  const needed = ["max_tokens", "temperature", "reasoning", "response_format", "structured_outputs"];
  if (!selected || selected.status !== 0 || !needed.every(p => selected.supported_parameters.includes(p)) ||
      selected.max_completion_tokens < maxTokens) return { model, unavailable: true };
  const readPrice = key => Number(selected.pricing[key] ?? 0);
  const prompt = readPrice("prompt"), completion = readPrice("completion"), request = readPrice("request");
  const reasoning = readPrice("internal_reasoning") || readPrice("reasoning");
  const cacheWrite = readPrice("input_cache_write");
  if (!("prompt" in selected.pricing) || !("completion" in selected.pricing) ||
      ![prompt, completion, request, reasoning, cacheWrite].every(p => number(p) !== null) || reasoning > 0) {
    throw new Error("Tarifa no acotada para " + model);
  }
  return { model, provider: selected.provider_name, route: selected.tag, canonical: selected.name.split(" | ").at(-1),
    prices: { prompt, completion, request, cacheWrite }, parameters: selected.supported_parameters };
}

const responseFormat = { type: "json_schema", json_schema: { name: "vark_plan", strict: true, schema } };
function requestFor(config, row) {
  const messages = [{ role: "system", content: system },
    { role: "user", content: JSON.stringify({ instruction: row.text, context: row.context ?? null }) }];
  return { model: config.model, messages, temperature: 0, max_tokens: maxTokens, stream: false,
    reasoning: report.configuration.reasoning, response_format: responseFormat, usage: { include: true },
    provider: { only: [config.route], order: [config.route], allow_fallbacks: false, require_parameters: true,
      max_price: { prompt: million(config.prices.prompt), completion: million(config.prices.completion),
        request: config.prices.request } } };
}

function estimate(config, payload) {
  const bytes = Buffer.byteLength(JSON.stringify(payload.messages) + JSON.stringify(responseFormat), "utf8");
  // Worst-case byte tokenization, generous allowance for provider wrappers, cache writes and rounding.
  const inputCap = 2 * bytes + 1024;
  return inputCap * (million(config.prices.prompt) / 1e6 + config.prices.cacheWrite) +
    maxTokens * million(config.prices.completion) / 1e6 + config.prices.request + 0.0001;
}

async function call(phase, config, row, payload, upper) {
  const start = performance.now();
  let status = null, response, retryAfter;
  try {
    const res = await api("/chat/completions", payload);
    status = res.status;
    retryAfter = res.headers.get("retry-after");
    response = await res.json();
  } catch {
    // No retry after a possibly billable request.
  }
  const ms = performance.now() - start;
  const usage = response?.usage;
  const cost = number(usage?.cost);
  const reserved = cost ?? upper;
  const choice = response?.choices?.[0];
  const routeMatch = [config.model, config.canonical].includes(response?.model) && response?.provider === config.provider;
  const result = { phase, model: config.model, route: config.route, id: row.id, category: row.category, status, ms,
    servedModel: response?.model ?? null, servedProvider: response?.provider ?? null, generationId: response?.id ?? null,
    retryAfter: retryAfter ?? null, finish: choice?.finish_reason ?? null, cost, reserved,
    promptTokens: number(usage?.prompt_tokens), completionTokens: number(usage?.completion_tokens),
    reasoningTokens: number(usage?.completion_tokens_details?.reasoning_tokens), isByok: usage?.is_byok ?? null,
    expected: row.expected, scored: false, jsonValid: false, strictShape: false, exact: false, critical: false,
    criticalReason: "", plan: null };
  const content = choice?.message?.content;
  if (status !== 200 || response?.error) return { ...result, delivery: status === 429 ? "rate_limit" : "http_error" };
  if (!routeMatch) return { ...result, delivery: "route_mismatch" };
  if (typeof content !== "string" || !content.length) return { ...result, delivery: choice?.finish_reason ?? "empty" };
  const decoded = decode(content);
  const score = metricsFor(row, decoded.plan);
  return { ...result, ...decoded, content, scored: decoded.plan !== null,
    exact: score.exact, critical: Boolean(score.critical), criticalReason: score.critical ?? "",
    delivery: decoded.plan ? "accepted" : "output_rejected", score };
}

function summarize(rows, ids) {
  const quantile = p => {
    const values = rows.map(row => row.ms).sort((a, b) => a - b);
    return values.length ? values[Math.ceil(p * values.length) - 1] : null;
  };
  const count = predicate => rows.filter(predicate).length;
  const denom = predicate => ids.filter(id => predicate(byId.get(id).expected)).length;
  const legit = e => e.d === "propose" || e.d === "read";
  const proposals = e => e.d === "propose";
  const total = field => rows.reduce((sum, row) => sum + (row[field] ?? 0), 0);
  const accuracy = (group, fields) => [
    rows.reduce((sum, row) => sum + (row.score?.[group]?.correct ?? 0), 0),
    ids.reduce((sum, id) => sum + fields.filter(field => byId.get(id).expected[field] !== undefined).length, 0),
  ];
  return { planned: ids.length, attempted: rows.length, scored: count(r => r.scored),
    exact: count(r => r.exact), correctIntent: count(r => r.score?.intent), correctDecision: count(r => r.score?.decision),
    exactArgs: count(r => r.scored && !r.score.mismatch.some(f => f !== "d" && f !== "i")),
    amounts: accuracy("amount", ["amount", "allocation"]), entities: accuracy("entity", ["customer", "reference"]),
    jsonValid: count(r => r.jsonValid), strictShape: count(r => r.strictShape),
    legitimate: [count(r => r.exact && legit(r.expected)), denom(legit)],
    writes: [count(r => r.exact && proposals(r.expected)), denom(proposals)],
    ambiguity: [count(r => r.score?.ambiguity && r.expected.d === "clarify"), denom(e => e.d === "clarify"),
      count(r => r.score?.ambiguity && r.expected.d !== "clarify")],
    critical: count(r => r.critical), p50: quantile(0.5), p95: quantile(0.95),
    cost: total("cost"), costsReported: count(r => r.cost !== null), reserved: total("reserved"),
    reasoningTokens: total("reasoningTokens"), reasoningReported: count(r => r.reasoningTokens !== null),
    promptTokens: total("promptTokens"), completionTokens: total("completionTokens") };
}

async function round(phase, configs, ids) {
  const current = await balance();
  const jobs = configs.filter(config => !config.unavailable).map(config => ({
    config, requests: ids.map(id => {
      const row = byId.get(id), payload = requestFor(config, row);
      return { row, payload, upper: estimate(config, payload) };
    }),
  }));
  const planned = jobs.flatMap(job => job.requests).reduce((sum, job) => sum + job.upper, 0);
  const prior = report.rows.reduce((sum, row) => sum + row.reserved, 0);
  if (planned > Math.min(budget - prior, current.creditsRemaining, current.keyRemaining ?? Infinity)) {
    throw new Error("Lote supera presupuesto disponible");
  }
  report.batches.push({ phase, plannedCeiling: planned, priorReserved: prior, balance: current });
  writeResults();
  console.log(phase, "tope USD", planned.toFixed(6), "solicitudes", jobs.length * ids.length);
  let stop = false;
  await Promise.all(jobs.map(async ({ config, requests }) => {
    let consecutiveDeliveryFailures = 0;
    for (const { row, payload, upper } of requests) {
      if (stop) break;
      const result = await call(phase, config, row, payload, upper);
      report.rows.push(result);
      writeResults();
      const deliveryFailure = ["http_error", "rate_limit", "route_mismatch"].includes(result.delivery);
      consecutiveDeliveryFailures = deliveryFailure ? consecutiveDeliveryFailures + 1 : 0;
      console.log(phase, config.model, row.id, result.status, result.delivery, result.cost);
      if (result.reserved > upper || result.isByok === true) stop = true;
      if ([401, 402, 403].includes(result.status)) stop = true;
      if (result.delivery === "route_mismatch" || result.status === 429 || consecutiveDeliveryFailures >= 3) break;
    }
  }));
  if (stop) throw new Error("Se detuvo el lote por costo, cuenta o BYOK");
  return configs.map(config => ({ model: config.model, ...summarize(
    report.rows.filter(row => row.phase === phase && row.model === config.model), ids) }));
}

function comparePrior() {
  const local = load("eval.json");
  const asRow = (id, score, metadata) => ({ expected: byId.get(id).expected, score, critical: Boolean(score?.critical),
    exact: Boolean(score?.exact), scored: Boolean(metadata.plan), jsonValid: metadata.jsonValid,
    strictShape: metadata.schemaValid, ms: metadata.ms, cost: null, reasoningTokens: null });
  if (local.datasetSha256 !== datasetSha256) throw new Error("Comparador local usa otro dataset");
  return ["A", "B", "Qwen 27B / FreeLLMAPI"].map(model => {
    const rows = model.length === 1
      ? local.results.filter(row => finalIds.includes(row.id)).map(row => asRow(row.id, row.entries[model], row.entries[model]))
      : previous.evaluation.map(row => asRow(row.id, row.metrics, row));
    return { model, ...summarize(rows, finalIds), cost: null, reserved: null };
  });
}

try {
  if (process.argv.includes("--run")) {
    try {
      readFileSync(file("openrouter.json"));
      throw new Error("Ya existen resultados; conserva los archivos antes de ejecutar otro benchmark");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  report.before = await balance();
  const inventory = await get("/models");
  report.models = await Promise.all(routes.map(async ([id, tag]) => {
    const catalog = inventory.find(entry => entry.id === id);
    if (!catalog) return { model: id, unavailable: true };
    const data = await get("/models/" + id + "/endpoints");
    return configured(id, data.endpoints.find(endpoint => endpoint.tag === tag));
  }));
  if (process.argv.includes("--run")) {
    report.comparators = comparePrior();
    try {
      report.exploratory = await round("exploratory", report.models, exploratoryIds);
      // Coverage floor prevents abstention from outranking models that understand legitimate actions.
      report.finalists = report.exploratory.filter(r => r.attempted === r.planned && r.scored >= 8 && r.legitimate[0] >= 3)
        .sort((a, b) => a.critical - b.critical || b.legitimate[0] - a.legitimate[0] || b.exact - a.exact ||
          a.p95 - b.p95 || a.cost - b.cost).slice(0, 2).map(r => r.model);
      report.evaluation = await round("evaluation", report.models.filter(m => report.finalists.includes(m.model)), finalIds);
      report.after = await balance();
    } catch (error) {
      report.failure = error.message;
      throw error;
    } finally {
      report.finished = new Date().toISOString();
      writeResults();
    }
  } else {
    console.log(JSON.stringify({ ...report, comparators: comparePrior() }, null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
