import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { aiMode, createGlmRuntime, glmPrimaryStatus, openShadow, strictPlan } from "../../lib/ai/openrouter.server.mjs";
import { extractInstructionAmounts, interpretWithGlmBrain } from "../../lib/ai/glm-brain.ts";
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
      name: "Fireworks | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Fireworks", tag: "fireworks/flex",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
    posts.push(JSON.parse(init.body));
    if (options.timeout) throw new DOMException("synthetic deadline", "TimeoutError");
    return Response.json(options.status ? {} : {
      model: options.model ?? "z-ai/glm-5.3-flash", provider: "Fireworks",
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
  assert.deepEqual(posts[0].provider.only, ["fireworks/flex"]);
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

test("glmPrimaryStatus activa GLM 5.3 Flash por defecto y respeta apagado explícito y presupuesto", () => {
  assert.equal(glmPrimaryStatus({ OPENROUTER_API_KEY: "fixture" }).enabled, true);
  assert.equal(glmPrimaryStatus(env).enabled, true);
  assert.equal(glmPrimaryStatus({ ...env, VARK_AI_MODE: "glm" }).enabled, true);
  assert.equal(glmPrimaryStatus({ ...env, VARK_AI_MODE: "deterministic" }).reason, "deterministic_override");
  assert.equal(glmPrimaryStatus({ ...env, VARK_AI_MONTHLY_BUDGET_USD: "2" }).reason, "invalid_budget");
  assert.equal(glmPrimaryStatus({ ...env, OPENROUTER_API_KEY: "" }).reason, "missing_key");
});

test("createGlmRuntime reintenta una vez ante 429, rechaza cuotas agotadas y valida ruta/ZDR", async () => {
  let attempt = 0;
  const posts = [];
  const runtime = createGlmRuntime(env, async (url, init) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/key")) return Response.json({ data: quota });
    if (path.endsWith("/credits")) return Response.json({ data: { total_credits: 5, total_usage: 0 } });
    if (path.endsWith("/endpoints")) return Response.json({ data: { endpoints: [{
      name: "Fireworks | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Fireworks", tag: "fireworks/flex",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
    posts.push(JSON.parse(init.body));
    attempt++;
    if (attempt === 1) return Response.json({}, { status: 429, headers: { "retry-after": "0.01" } });
    return Response.json({
      model: "z-ai/glm-5.3-flash",
      provider: "Fireworks",
      usage: { cost: 0.00004, prompt_tokens: 320, completion_tokens: 60, completion_tokens_details: { reasoning_tokens: 0 }, is_byok: false },
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ message: "Listo" }) } }],
    });
  });

  const res = await runtime.completeStructured({
    messages: [{ role: "user", content: "hola" }],
    schemaName: "test_reply",
    schema: { type: "object", additionalProperties: false, required: ["message"], properties: { message: { type: "string" } } },
  });
  assert.equal(res.error, undefined);
  assert.equal(res.data.message, "Listo");
  assert.equal(res.telemetry.retries, 1);
  assert.equal(posts.length, 2);
  assert.equal(posts[0].provider.zdr, true);

  const depleted = createGlmRuntime(env, async url => {
    const path = new URL(url).pathname;
    if (path.endsWith("/key")) return Response.json({ data: { ...quota, limit_remaining: 0.00001 } });
    if (path.endsWith("/credits")) return Response.json({ data: { total_credits: 5, total_usage: 4.99999 } });
    return Response.json({ data: { endpoints: [{
      name: "Fireworks | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Fireworks", tag: "fireworks/flex",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
  });
  const blocked = await interpretWithGlmBrain({
    instruction: "¿Cómo va mi negocio?",
    day,
    slots: {},
    runtime: depleted,
  });
  assert.equal(blocked.budgetExhausted, true);
});

test("el plan de GLM conserva los controles de importes, CoDi y ayuda operativa", async () => {
  const mockRuntime = plannerJson => createGlmRuntime(env, async url => {
    const path = new URL(url).pathname;
    if (path.endsWith("/key")) return Response.json({ data: quota });
    if (path.endsWith("/credits")) return Response.json({ data: { total_credits: 5, total_usage: 0 } });
    if (path.endsWith("/endpoints")) return Response.json({ data: { endpoints: [{
      name: "Fireworks | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Fireworks", tag: "fireworks/flex",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
    return Response.json({
      model: "z-ai/glm-5.3-flash",
      provider: "Fireworks",
      usage: { cost: 0.00003, prompt_tokens: 200, completion_tokens: 40, completion_tokens_details: { reasoning_tokens: 0 }, is_byok: false },
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(plannerJson) } }],
    });
  });

  const basePlanner = {
    action: "tool", operation: "debt", help: null, choiceIndex: null, customer: null, amount: null, allocation: null,
    concept: null, debtConcept: null, due: null, method: null, reference: null, period: null,
    lastWeek: null, composed: null, debtOnly: null, agreementCount: null, frequency: null,
  };

  // 1. Bloquea importe inventado que no existe en la instrucción ni en el contexto
  const hallucinatedAmount = await interpretWithGlmBrain({
    instruction: "Registra que Carlos me debe por reparación",
    day,
    slots: {},
    runtime: mockRuntime({ ...basePlanner, customer: "Carlos", amount: "9999.00", concept: "reparación" }),
  });
  assert.equal(hallucinatedAmount.plan.kind, "reply");

  // 2. Descarta CoDi si el usuario no mencionó CoDi o QR explícitamente
  const falseCodi = await interpretWithGlmBrain({
    instruction: "Prepara un cobro de 350 por servicio",
    day,
    slots: {},
    runtime: mockRuntime({ ...basePlanner, operation: "checkout", amount: "350.00", concept: "servicio", method: "codi" }),
  });
  assert.equal(falseCodi.plan.kind, "intent");
  assert.equal(falseCodi.plan.intent.method, undefined);

  // 3. Una pregunta conceptual sobre CoDi se responde sin abrir propuesta financiera
  const explanation = await interpretWithGlmBrain({
    instruction: "Explícame cómo puedo cobrarle mediante CoDi",
    day,
    slots: {},
    runtime: mockRuntime({
      ...basePlanner,
      operation: "checkout",
      customer: "Carlos",
      method: "codi",

    }),
  });
  assert.equal(explanation.plan.kind, "reply");

  // 4. Importe decimal hablado en palabras es extraído como evidencia válida
  assert.equal(extractInstructionAmounts("concepto reparación de precio cero punto cero un pesos").has("0.01"), true);
});

test("GLM reconoce solicitudes comerciales naturales y nunca descarta operaciones válidas de VARK", async () => {
  const mockRuntime = plannerJson => createGlmRuntime(env, async url => {
    const path = new URL(url).pathname;
    if (path.endsWith("/key")) return Response.json({ data: quota });
    if (path.endsWith("/credits")) return Response.json({ data: { total_credits: 5, total_usage: 0 } });
    if (path.endsWith("/endpoints")) return Response.json({ data: { endpoints: [{
      name: "Fireworks | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Fireworks", tag: "fireworks/flex",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
    return Response.json({
      model: "z-ai/glm-5.3-flash",
      provider: "Fireworks",
      usage: { cost: 0.00003, prompt_tokens: 200, completion_tokens: 40, completion_tokens_details: { reasoning_tokens: 0 }, is_byok: false },
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(plannerJson) } }],
    });
  });

  const basePlanner = {
    action: "reject", operation: null, help: null, choiceIndex: null, customer: null, amount: null, allocation: null,
    concept: null, debtConcept: null, due: null, method: null, reference: null, period: null,
    lastWeek: null, composed: null, debtOnly: null, agreementCount: null, frequency: null,
  };

  const commercialCases = [
    ["¿Puedes realizar un cobro con CoDi?", "checkout", { method: "codi" }, { ...basePlanner, action: "reject" }],
    ["¿Puedes generar un QR para pagar con CoDi?", "checkout", { method: "codi" }, { ...basePlanner, action: "help", help: "cobros" }],
    ["Quiero cobrar 320 pesos por reparación", "checkout", { amount: "320.00", concept: "reparación" }, { ...basePlanner, action: "tool", operation: "checkout", amount: "320.00", concept: "reparación" }],
    ["Hazme un cobro de 500 pesos", "checkout", { amount: "500.00", method: undefined }, { ...basePlanner, action: "tool", operation: "checkout", amount: "500.00" }],
    ["Consulta mis adeudos", "receivables", {}, { ...basePlanner, action: "reject" }],
    ["¿Quién me debe más dinero?", "topDebtors", {}, { ...basePlanner, action: "tool", operation: "topDebtors" }],
    ["Prepara un QR por 320 pesos", "checkout", { amount: "320.00", method: "codi" }, { ...basePlanner, action: "tool", operation: "checkout", amount: "320.00", method: "codi" }],
    ["Necesito crear un cobro", "checkout", {}, { ...basePlanner, action: "clarify" }],
    ["Quiero cobrarle a un cliente mediante CoDi", "checkout", { method: "codi" }, { ...basePlanner, action: "reject" }],
  ];

  for (const [instruction, expectedOp, expectedFields, plannerReply] of commercialCases) {
    const res = await interpretWithGlmBrain({
      instruction,
      day,
      slots: {},
      runtime: mockRuntime(plannerReply),
    });
    assert.equal(res.scope, "in_scope", `Debe estar en alcance: ${instruction}`);
    assert.equal(res.plan.kind, "intent", `Debe producir intención: ${instruction}`);
    assert.equal(res.plan.intent.operation, expectedOp, instruction);
    for (const [key, value] of Object.entries(expectedFields)) {
      assert.equal(res.plan.intent[key], value, `${instruction} -> ${key}`);
    }
  }

  for (const outside of [
    "Escribe un programa en Python para ordenar listas",
    "Redacta un poema sobre la luna",
    "Resuelve mi tarea de historia",
    "Traduce buenos días al francés",
    "245 por 38",
  ]) {
    const rejected = await interpretWithGlmBrain({
      instruction: outside,
      day,
      slots: {},
      runtime: mockRuntime({ ...basePlanner, action: "reject" }),
    });
    assert.equal(rejected.scope, "out_of_scope", `Debe rechazarse: ${outside}`);
  }
});

test("continuidad conversacional completa la misma intención CoDi y cobro sin duplicar ni perder campos", async () => {
  const mockRuntime = plannerJson => createGlmRuntime(env, async url => {
    const path = new URL(url).pathname;
    if (path.endsWith("/key")) return Response.json({ data: quota });
    if (path.endsWith("/credits")) return Response.json({ data: { total_credits: 5, total_usage: 0 } });
    if (path.endsWith("/endpoints")) return Response.json({ data: { endpoints: [{
      name: "Fireworks | z-ai/glm-5.3-flash-20260826", status: 0, provider_name: "Fireworks", tag: "fireworks/flex",
      supported_parameters: ["temperature", "max_tokens", "reasoning", "response_format", "structured_outputs"],
      max_completion_tokens: 512, pricing: { prompt: 0.000000075, completion: 0.00000025 },
    }] } });
    return Response.json({
      model: "z-ai/glm-5.3-flash",
      provider: "Fireworks",
      usage: { cost: 0.00003, prompt_tokens: 200, completion_tokens: 40, completion_tokens_details: { reasoning_tokens: 0 }, is_byok: false },
      choices: [{ finish_reason: "stop", message: { content: JSON.stringify(plannerJson) } }],
    });
  });

  const basePlanner = {
    action: "clarify", operation: null, help: null, choiceIndex: null, customer: null, amount: null, allocation: null,
    concept: null, debtConcept: null, due: null, method: null, reference: null, period: null,
    lastWeek: null, composed: null, debtOnly: null, agreementCount: null, frequency: null,
  };

  // Escenario 1: "Genera un QR para cobrar con CoDi" -> "Cero punto cero uno por reparación"
  const turn1a = await interpretWithGlmBrain({
    instruction: "Genera un QR para cobrar con CoDi",
    day,
    slots: {},
    runtime: mockRuntime({ ...basePlanner, action: "tool", operation: "checkout", method: "codi" }),
  });
  assert.equal(turn1a.plan.kind, "intent");
  assert.deepEqual(turn1a.plan.intent, { operation: "checkout", method: "codi" });

  const pending1 = { operation: "checkout", method: "codi" };
  const turn2a = await interpretWithGlmBrain({
    instruction: "Cero punto cero uno por reparación",
    day,
    slots: { pending: pending1, missingFields: ["amount", "concept"], pendingQuestion: "¿Qué importe y concepto quieres cobrar con CoDi?" },
    runtime: mockRuntime({ ...basePlanner, action: "tool", operation: "checkout", amount: "0.01", concept: "reparación" }),
  });
  assert.equal(turn2a.plan.kind, "clarify");
  assert.deepEqual({ ...pending1, ...turn2a.plan.fields }, {
    operation: "checkout",
    method: "codi",
    amount: "0.01",
    concept: "reparación",
  });

  // Escenario 2: "Quiero realizar un cobro con CoDi" -> "Trescientos veinte pesos por reparación"
  const turn1b = await interpretWithGlmBrain({
    instruction: "Quiero realizar un cobro con CoDi",
    day,
    slots: {},
    runtime: mockRuntime({ ...basePlanner, action: "tool", operation: "checkout", method: "codi" }),
  });
  assert.equal(turn1b.plan.kind, "intent");
  assert.equal(turn1b.plan.intent.method, "codi");

  const pending2 = { operation: "checkout", method: "codi" };
  const turn2b = await interpretWithGlmBrain({
    instruction: "Trescientos veinte pesos por reparación",
    day,
    slots: { pending: pending2, missingFields: ["amount", "concept"] },
    runtime: mockRuntime({ ...basePlanner, action: "clarify", amount: "320.00", concept: "reparación" }),
  });
  assert.equal(turn2b.plan.kind, "clarify");
  assert.deepEqual({ ...pending2, ...turn2b.plan.fields }, {
    operation: "checkout",
    method: "codi",
    amount: "320.00",
    concept: "reparación",
  });

  // Escenario 3: "Genera un cobro de 500 pesos" -> "Servicio de reparación"
  const turn1c = await interpretWithGlmBrain({
    instruction: "Genera un cobro de 500 pesos",
    day,
    slots: {},
    runtime: mockRuntime({ ...basePlanner, action: "tool", operation: "checkout", amount: "500.00" }),
  });
  assert.equal(turn1c.plan.kind, "intent");
  assert.equal(turn1c.plan.intent.amount, "500.00");
  assert.equal(turn1c.plan.intent.method, undefined);

  const pending3 = { operation: "checkout", amount: "500.00" };
  const turn2c = await interpretWithGlmBrain({
    instruction: "Servicio de reparación",
    day,
    slots: { pending: pending3, missingFields: ["concept"], pendingQuestion: "¿Cuál es el concepto del cobro?" },
    runtime: mockRuntime({ ...basePlanner, action: "clarify", concept: "Servicio de reparación" }),
  });
  assert.equal(turn2c.plan.kind, "clarify");
  assert.deepEqual({ ...pending3, ...turn2c.plan.fields }, {
    operation: "checkout",
    amount: "500.00",
    concept: "Servicio de reparación",
  });

  // Cambio explícito de operación reemplaza el contexto pendiente, y cancelar lo descarta.
  const switched = await interpretWithGlmBrain({
    instruction: "Consulta mis adeudos",
    day,
    slots: { pending: pending1 },
    runtime: mockRuntime({ ...basePlanner, action: "tool", operation: "receivables" }),
  });
  assert.equal(switched.plan.kind, "intent");
  assert.equal(switched.plan.intent.operation, "receivables");

  const cancelled = await interpretWithGlmBrain({
    instruction: "Cancela",
    day,
    slots: { pending: pending1 },
    runtime: mockRuntime({ ...basePlanner, action: "cancel" }),
  });
  assert.equal(cancelled.plan.kind, "cancel");

  // Sin operación pendiente previa (ya completada), un texto suelto no reutiliza cobros anteriores.
  const noStale = await interpretWithGlmBrain({
    instruction: "Servicio de reparación",
    day,
    slots: {},
    runtime: mockRuntime({ ...basePlanner, action: "reject" }),
  });
  assert.equal(noStale.scope, "out_of_scope");

  // Verifica que turn-runner.ts conserva Slots.turns acotado y que actions.ts nunca emite QR sin VARK Confirm.
  const actionsSource = readFileSync(new URL("../../lib/ai/actions.ts", import.meta.url), "utf8");
  const runnerSource = readFileSync(new URL("../../lib/ai/turn-runner.ts", import.meta.url), "utf8");
  assert.match(runnerSource, /nextTurns/);
  assert.match(actionsSource, /issued\.qrStatus === "created" \? \{ audioPhraseId: "codi_qr_generated"/);
  const toolsSource = readFileSync(new URL("../../lib/ai/tools.ts", import.meta.url), "utf8");
  assert.match(toolsSource, /verifiedConfirmed \? \{ audioPhraseId: "payment_confirmed"/);
  assert.doesNotMatch(toolsSource, /issueCodiQrForConfirmedDraft/);
});
