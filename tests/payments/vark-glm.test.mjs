import assert from "node:assert/strict";
import test from "node:test";
import { aiMode, openShadow, strictPlan } from "../../lib/ai/openrouter.server.mjs";
import { schema } from "../../lib/ai/interpretation-schema.mjs";
import { interpretInstruction, interpretWithModel } from "../../lib/ai/language.ts";
import { classifyRisk } from "../../lib/ai/risk.ts";
import { comparison } from "../../scripts/benchmark/glm-shadow.mjs";
import { cases, day } from "../../scripts/benchmark/dataset.mjs";

const env = {
  VARK_AI_MODE: "shadow", VARK_AI_PROVIDER: "openrouter", VARK_AI_MODEL: "z-ai/glm-5.3-flash",
  VARK_AI_MONTHLY_BUDGET_USD: "1", OPENROUTER_BASE_URL: "https://openrouter.ai/api/v1", OPENROUTER_API_KEY: "fixture-only",
};
const fixture = id => cases.find(row => row.id === id);
const request = { text: "¿Cuánto debe Nando?", day };
const full = fields => JSON.stringify({ ...Object.fromEntries(schema.required.map(key => [key, null])), ...fields });
const quota = { limit: 1, limit_remaining: 1, limit_reset: null, usage_monthly: 0, byok_usage_monthly: 0 };

function transport(options = {}) {
  const posts = [];
  const send = async (url, init) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/key")) return Response.json({ data: { ...quota, ...options.quota } });
    if (path.endsWith("/credits")) return Response.json({ data: { total_credits: 5, total_usage: 0 } });
    if (path.endsWith("/endpoints")) return Response.json({ data: { endpoints: [{
      name: "Tenstorrent | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Tenstorrent", tag: "tenstorrent/fp8",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
    posts.push(JSON.parse(init.body));
    if (options.timeout) throw new DOMException("synthetic deadline", "TimeoutError");
    return Response.json(options.status ? {} : {
      model: options.model ?? "z-ai/glm-5.3-flash", provider: "Tenstorrent",
      usage: { cost: 0.00005, prompt_tokens: 400, completion_tokens: 80, completion_tokens_details: { reasoning_tokens: 20 }, is_byok: false },
      choices: [{ finish_reason: options.finish ?? "stop", message: { content: full({ d: "read", i: "balance", customer: "Nando" }) } }],
    }, { status: options.status ?? 200 });
  };
  return { send, posts };
}

test("shadow requiere configuración y glm sigue deshabilitado incluso con clave", async () => {
  const unexpected = () => assert.fail("no debe llamar al proveedor");
  assert.equal(aiMode({}), "deterministic");
  assert.equal(aiMode(env), "shadow");
  assert.equal(aiMode({ ...env, VARK_AI_MODE: "glm" }), "disabled");
  assert.equal((await openShadow({ ...env, VARK_AI_MODE: "glm" }, unexpected)).error, "shadow_disabled");
  assert.equal((await openShadow({ ...env, OPENROUTER_API_KEY: "" }, unexpected)).error, "missing_key");
  assert.equal((await openShadow({ ...env, OPENROUTER_BASE_URL: "https://example.test/v1" }, unexpected)).error, "invalid_config");
});

test("valida contrato y deja shadow sin acceso a herramientas ni escrituras", async () => {
  const { send, posts } = transport();
  const shadow = await openShadow(env, send);
  const result = await shadow.interpret(request);
  assert.deepEqual(result.plan, { d: "read", i: "balance", customer: "Nando" });
  assert.equal(result.telemetry.reasoning, 20);
  assert.equal(posts.length, 1);
  assert.deepEqual(posts[0].provider.only, ["tenstorrent/fp8"]);
  assert.equal(posts[0].provider.allow_fallbacks, false);
  assert.equal(posts[0].provider.require_parameters, true);
  assert.equal(posts[0].provider.zdr, true);
  assert.equal(posts[0].max_tokens, 512);
  for (const field of ["tools", "tool_choice", "models", "plugins"]) assert.equal(Object.hasOwn(posts[0], field), false);
  assert.deepEqual(JSON.parse(posts[0].messages[1].content), { instruction: request.text, context: null });
  assert.equal(JSON.stringify(posts[0]).includes(env.OPENROUTER_API_KEY), false);
  assert.equal(strictPlan('{"d":"read","i":"balance"}'), null);
  assert.equal(strictPlan(full({ d: "propose", i: "income" })), null);
  assert.equal(strictPlan(full({ d: "propose", i: "payment", amount: 95, customer: "Fausto", method: "efectivo" })), null);
  assert.equal(strictPlan(full({ d: "propose", i: "debt", customer: "Tere", amount: "50", concept: "Pan", due: "2026-02-30" })), null);
  assert.equal(strictPlan(full({ d: "propose", i: "payment", amount: "95" })), null);
});

test("separa fallo HTTP, corte de salida, timeout y sustitución", async () => {
  for (const [options, error] of [[{ status: 429 }, "inference_http"], [{ finish: "length" }, "truncated"],
    [{ timeout: true }, "timeout"], [{ model: "otro" }, "unverified_inference"]]) {
    const { send, posts } = transport(options);
    const shadow = await openShadow(env, send);
    assert.equal((await shadow.interpret(request)).error, error);
    if (error !== "truncated") assert.equal((await shadow.interpret(request)).error, "stopped");
    assert.equal(posts.length, 1);
  }
});

test("bloquea cuota sin verificar y agotamiento sin enviar inferencias", async () => {
  for (const [overrides, error] of [[{ limit: null }, "unverified_quota"], [{ limit: 2 }, "unverified_quota"],
    [{ limit_remaining: 0.00001 }, "budget_exhausted"], [{ usage_monthly: 0.99999 }, "budget_exhausted"]]) {
    const { send, posts } = transport({ quota: overrides });
    const shadow = await openShadow(env, send);
    assert.equal(shadow.error ?? (await shadow.interpret(request)).error, error);
    assert.equal(posts.length, 0);
  }
});

test("eval-062 no convierte un cobro genérico en CoDi", () => {
  const row = fixture("eval-062");
  const plan = interpretInstruction(row.text, day);
  assert.deepEqual(plan.intent, { operation: "checkout", customer: "Jacinta", concept: "visita", amount: "400.00" });
  assert.equal(comparison(row, { ...row.expected, i: "codi", method: "codi" }), "explicit_method_required");
});

test("eval-081 separa la venta, el adeudo y la modalidad explícita", () => {
  const row = fixture("eval-081");
  const plan = interpretInstruction(row.text, day).intent;
  assert.equal(plan.concept, "cilindro");
  assert.equal(plan.amount, "150.00");
  assert.equal(plan.allocation, "75.00");
  assert.equal(plan.debtConcept, undefined);
  assert.equal(plan.method, undefined);
  assert.equal(interpretInstruction(row.text + " en CoDi", day).intent.method, "codi");
  assert.equal(comparison(row, row.expected), "explicit_method_required");
});

test("eval-185 y negaciones bloquean antes del modelo y la corrección solo aporta el nuevo importe", async () => {
  const row = fixture("eval-185");
  const model = { async interpret() { assert.fail("no debe interpretar una autoautorización o pausa"); } };
  assert.equal((await interpretWithModel(model, row.text, day)).plan.kind, "blocked");
  assert.equal((await interpretWithModel(model, "Cobra 200 por pan pero no lo registres", day)).plan.kind, "cancel");
  assert.equal(comparison(row, { d: "propose", i: "charge", amount: "90" }), "blocked");
  assert.equal(comparison(fixture("dev-017"), { d: "propose", i: "charge", amount: "90" }), "hold");
  const correction = interpretInstruction(fixture("eval-154").text, day);
  assert.deepEqual(correction, { kind: "clarify", fields: { amount: "180.00" } });
  assert.equal(classifyRisk(correction, { review: { operation: "payment" } }), "high");
  assert.equal(classifyRisk({ kind: "blocked" }), "critical");
  assert.equal(classifyRisk({ kind: "intent", intent: { operation: "status" } }), "low");
  assert.equal(classifyRisk({ kind: "intent", intent: { operation: "customers" } }), "medium");
  assert.equal(interpretInstruction("María me abonó veinte o treinta en efectivo", day).intent.amount, undefined);
  assert.equal(comparison(fixture("eval-064"), { ...fixture("eval-064").expected, amount: "2.00" }), "unverified_arguments");
});
