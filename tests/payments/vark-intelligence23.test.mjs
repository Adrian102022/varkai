// VARK Intelligence 2.3: datos desde el primer mensaje, campos faltantes, continuidad, voz y trazabilidad.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { interpretWithGlmBrain } from "../../lib/ai/glm-brain.ts";
import { checkoutFollowUp, missingFields } from "../../lib/ai/clarifications.ts";
import { matchCustomerCandidates } from "../../lib/ai/customer-match.ts";
import { normalizeSpeech, spokenAmount } from "../../lib/ai/language.ts";

const day = "2026-12-05";
const offline = { status: () => ({ enabled: false, reason: "test" }), completeStructured: () => { throw new Error("GLM no debe llamarse"); } };
const run = (instruction, slots = {}) => interpretWithGlmBrain({ instruction, day, slots, runtime: offline });
const writes = new Set(["customers", "debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"]);

test("regresión obligatoria (problema B): el cobro de 0.01 con CoDi trae importe, método y concepto desde el primer mensaje", async () => {
  const { plan, trace } = await run("Puedes realizar un cobro por 0.01 pesos con CoDi con concepto reparación");
  assert.equal(plan.kind, "intent");
  assert.equal(plan.intent.operation, "checkout");
  assert.equal(plan.intent.amount, "0.01");
  assert.equal(plan.intent.method, "codi");
  assert.equal(plan.intent.concept, "reparación");
  assert.deepEqual(missingFields(plan.intent), [], "no queda nada que preguntar");
  assert.equal(trace.stage, "completion");
});

test("regresión obligatoria (problema A): «Registra a Juan con un adeudo de 200 pesos» sigue preparando un adeudo", async () => {
  const { plan } = await run("Registra a Juan con un adeudo de 200 pesos");
  assert.equal(plan.intent.operation, "debt");
  assert.equal(plan.intent.amount, "200.00");
});

test("«Me puedes generar un cobro de 350 por reparación con CoDi» identifica todo en un turno", async () => {
  const { plan } = await run("Me puedes generar un cobro de 350 por reparación con CoDi");
  const defined = Object.fromEntries(Object.entries(plan.intent).filter(([, value]) => value !== undefined && value !== false));
  assert.deepEqual(defined, { operation: "checkout", amount: "350.00", concept: "reparación", method: "codi" });
});

test("«con CoDi» es método, «por reparación» concepto, «para Juan» cliente y «por 350» importe, en cualquier orden", async () => {
  for (const text of [
    "Cóbrale a Juan 350 por reparación con CoDi",
    "Con CoDi cóbrale 350 a Juan por reparación",
    "Hazme un cobro con CoDi para Juan de 350 por reparación",
  ]) {
    const { plan } = await run(text);
    assert.equal(plan.intent.operation, "checkout", text);
    assert.equal(plan.intent.amount, "350.00", text);
    assert.equal(plan.intent.method, "codi", text);
    assert.equal(plan.intent.concept, "reparación", text);
    assert.equal(plan.intent.customer, "Juan", text);
  }
});

test("pregunta de capacidad frente a pregunta que es una orden", async () => {
  const capability = await run("¿VARK puede generar cobros mediante CoDi?");
  assert.equal(capability.plan.kind, "reply");
  const order = await run("¿Puedes generar un cobro de 350 mediante CoDi?");
  assert.equal(order.plan.intent.operation, "checkout");
  assert.equal(order.plan.intent.amount, "350.00");
});

test("importes: precisión decimal, millares con coma y palabras, sin redondeo ni invención", async () => {
  const cases = [["Cobra 0.10 por prueba", "0.10"], ["Cobra 1.50 por chicle", "1.50"], ["Cobra 1,500 por la renta", "1500.00"], ["Cobra 2,500 por pintura", "2500.00"],
    ["Cobra cero punto cero uno por prueba", "0.01"], ["Cobra mil quinientos por servicio", "1500.00"], ["Cobra dos mil quinientos por motor", "2500.00"],
    ["Cobra trescientos cincuenta pesos por lavado", "350.00"]];
  for (const [text, amount] of cases) assert.equal((await run(text)).plan.intent.amount, amount, text);
  assert.equal((await run("Juan me debe 1,50")).plan.intent.amount, undefined, "«1,50» es ambiguo");
  assert.equal(spokenAmount("1,200"), undefined, "el analizador histórico conserva su regla");
  assert.equal((await run("Juana se llevó dos cajas de huevo y me quedó a deber 340")).plan.intent.amount, "340.00", "«dos cajas» son piezas");
});

test("solo se pregunta lo que falta y el cobro con cliente pide primero el importe", () => {
  assert.deepEqual(missingFields({ operation: "checkout", amount: "350.00", concept: "reparación", method: "codi" }), []);
  assert.deepEqual(missingFields({ operation: "checkout", customer: "Juan" }), ["amount"]);
  assert.deepEqual(missingFields({ operation: "checkout", amount: "350.00", method: "codi" }), []);
  assert.deepEqual(missingFields({ operation: "debt", amount: "500.00" }, true), ["concept", "due"]);
  assert.equal(checkoutFollowUp("Juan", { amount: true, concept: true }, false), "¿Qué importe quieres cobrarle a Juan?");
  assert.equal(checkoutFollowUp(undefined, { amount: false, concept: true }, true), "¿Qué concepto le ponemos al cobro?");
});

test("continuidad: «Quiero cobrarle a Juan» → «Son 350 pesos por reparación» completa el mismo cobro", async () => {
  const first = await run("Quiero cobrarle a Juan");
  assert.equal(first.plan.intent.customer, "Juan");
  const second = await run("Son 350 pesos por reparación", { customer: "c-juan", pending: { operation: "checkout" }, missingFields: ["amount"] });
  assert.deepEqual(second.plan, { kind: "clarify", fields: { amount: "350.00", concept: "reparación" } });
  // El servidor conserva la ficha del borrador de cobro (corrección en tools.ts: `linkedCustomer`).
  const tools = readFileSync(new URL("../../lib/ai/tools.ts", import.meta.url), "utf8");
  assert.match(tools, /linkedCustomer/);
});

test("continuidad: referencias cortas modifican el borrador sin perder datos", async () => {
  const pending = { operation: "debt", amount: "300.00", concept: "llantas" };
  const more = await run("Agrégale otros 100", { pending, customer: "c-pedro" });
  assert.deepEqual(more.plan, { kind: "clarify", fields: { amount: "400.00" } });
  const friday = await run("Que sea para el viernes", { pending, customer: "c-pedro" });
  assert.equal(friday.plan.fields.due, "2026-12-11");
  const andDue = await run("Y que venza el viernes", { pending, customer: "c-pedro" });
  assert.equal(andDue.plan.fields.due, "2026-12-11");
  const concept = await run("Cambia el concepto a rines", { pending, customer: "c-pedro" });
  assert.deepEqual(concept.plan, { kind: "clarify", fields: { concept: "rines" } });
  const maria = await run("Ahora para María", { pending });
  assert.equal(maria.plan.fields.customer, "María");
  const bare = await run("De 400", { pending: { operation: "checkout", method: "codi" } });
  assert.deepEqual(bare.plan.fields, { amount: "400.00" });
  const ofCustomer = await run("De Beto", { pending: { operation: "payment", amount: "100.00" }, missingFields: ["customer"] });
  assert.equal(ofCustomer.plan.fields.customer, "Beto");
});

test("una corrección sobre la tarjeta abierta vuelve a preparar la propuesta y nunca la autoriza", async () => {
  const review = { operation: "checkout", amount: "250.00", concept: "pintura" };
  const change = await run("Cambia el concepto a barniz", { review });
  assert.deepEqual(change.plan, { kind: "clarify", fields: { concept: "barniz" } });
  assert.equal((await run("Sí", { review })).plan.kind, "blocked");
  assert.equal((await run("Continúa", { review })).plan.kind === "intent", false);
});

test("negaciones y alternativas nunca producen escrituras", async () => {
  for (const text of ["Juan no me debe nada", "No me ha pagado Pedro", "Rocío no me ha pagado nada", "Ya no quiero cobrar"]) {
    const { plan } = await run(text);
    assert.ok(!(plan.kind === "intent" && writes.has(plan.intent.operation)), text + " → " + JSON.stringify(plan));
  }
  const alternatives = await run("Cobra a Karen o a Kevin 100");
  assert.equal(alternatives.plan.kind, "reply");
  assert.match(alternatives.plan.message, /más de un cliente/);
});

test("normalización de voz conservadora: cifras y CoDi sí, nombres y frases comunes no", () => {
  assert.match(normalizeSpeech("cobra siento veinte"), /ciento veinte/);
  assert.match(normalizeSpeech("lo siento mucho"), /lo siento mucho/);
  assert.match(normalizeSpeech("registra quiniento"), /quinientos/);
  assert.match(normalizeSpeech("me dio un a bono"), /un abono/);
  assert.match(normalizeSpeech("cobra 300 con código"), /con codi/);
  assert.match(normalizeSpeech("mi código postal"), /código postal/);
  assert.match(normalizeSpeech("Johan me debe 200"), /Johan/, "los nombres no se reescriben");
  const directory = [{ id: "1", name: "Juan López" }, { id: "2", name: "María Ruiz" }];
  assert.equal(matchCustomerCandidates("Johan", directory).kind, "suggest", "Johan solo se sugiere como Juan");
  assert.equal(matchCustomerCandidates("Marilla", directory).kind, "suggest");
});

test("la traza explica la etapa y no contiene importes, nombres ni conceptos", async () => {
  const { trace } = await run("Cóbrale a Juan 350 por reparación con CoDi");
  assert.deepEqual(Object.keys(trace).sort(), ["classification", "context", "fields", "intent", "missing", "reason", "stage"].sort());
  const serialized = JSON.stringify(trace);
  for (const secret of ["Juan", "350", "reparación"]) assert.ok(!serialized.includes(secret), "la traza no lleva " + secret);
  const runner = readFileSync(new URL("../../lib/ai/turn-runner.ts", import.meta.url), "utf8");
  assert.match(runner, /stage: trace\?\.stage/);
  assert.doesNotMatch(runner, /instruction(?:\.trim\(\))?\s*[,}]\s*\/\/?.*log|console\.\w+\([^)]*instruction/);
  const rejected = await run("Escribe un poema");
  assert.equal(rejected.trace.reason, "out_of_domain");
});
