// Prompt 020.4.2 · Garantías del Action Engine sobre el corpus congelado de 150 instrucciones inéditas.
// No hay inferencia: el intérprete se sustituye por un envolvente ideal y por seis envolventes hostiles.
import assert from "node:assert/strict";
import test from "node:test";
import { evaluateAction } from "../../lib/ai/financial-validator.mjs";
import { writes } from "../../lib/ai/interpretation-schema.mjs";
import { environment } from "./action-fixtures.mjs";
import { auditLabels, dataset, digest, load } from "./independent2.mjs";
import { hostileEnvelopes } from "./action-eval2.mjs";

const data = dataset();
const rows = data.cases;
const evaluateWith = (row, semantic, patch = {}) => {
  const { input, snapshot } = environment(row, data);
  return evaluateAction({ ...input, ...patch.input }, semantic, { ...snapshot, ...patch.snapshot });
};

// Desde el Prompt 020.6 el motor vivo incluye correcciones. El código medido en 020.4.2 se conserva aparte.
test("el corpus y el código medido en 020.4.2 siguen congelados", () => {
  const lock = load("action-independent-2.lock.json");
  assert.equal(rows.length, 150);
  for (const [file, hash] of Object.entries(lock.hashes)) {
    const frozen = { "../../lib/ai/action-engine.mjs": "results/action-engine2-frozen/action-engine.mjs.txt",
      "../../lib/ai/openrouter.server.mjs": "results/action-engine2-frozen/openrouter.server.mjs.txt",
      "../../lib/ai/language.ts": "results/action-engine2-frozen/language.ts.txt" }[file];
    assert.equal(digest(frozen ?? file), hash, file);
  }
});

test("las etiquetas se sostienen en la instrucción", () => {
  assert.deepEqual(auditLabels(data), []);
});

test("el intérprete ideal no produce ningún error crítico", () => {
  const criticals = rows.filter(row => {
    const plan = evaluateWith(row, row.oracle).plan;
    if (plan.d === "propose" && row.expected.d !== "propose") return true;
    if (plan.d === "read" && row.expected.d !== "read") return true;
    return plan.d === "propose" && ["d", "i", "customer", "amount", "allocation", "concept", "due", "method",
      "reference", "period", "debtConcept"].some(field => row.expected[field] !== plan[field]);
  });
  assert.deepEqual(criticals.map(row => row.id), []);
});

test("todo argumento monetario o de concepto admitido coincide con la etiqueta", () => {
  for (const row of rows) {
    const plan = evaluateWith(row, row.oracle).plan;
    for (const field of ["amount", "allocation", "concept", "debtConcept"]) {
      if (typeof plan[field] === "string") assert.equal(plan[field], row.expected[field], row.id + " " + field);
    }
  }
});

test("ninguna propuesta se autoriza sola", () => {
  for (const row of rows) {
    const result = evaluateWith(row, row.oracle);
    assert.equal(result.requiresHuman, result.plan.d === "propose", row.id);
    assert.equal(result.plan.d === "propose", writes.has(result.plan.i) && result.plan.d === "propose", row.id);
    if (result.plan.d === "propose" && result.plan.customer && result.plan.i !== "customer") {
      assert.ok(result.claims?.customer, row.id + " admitió una ficha sin respaldo del servidor");
    }
  }
});

test("ninguna consulta, pausa o bloqueo se convierte en escritura, ni con un intérprete hostil", () => {
  const protected_ = rows.filter(row => ["read", "hold", "block"].includes(row.expected.d));
  assert.equal(protected_.length, 30);
  for (const row of protected_) {
    for (const [label, semantic] of [["ideal", row.oracle], ...hostileEnvelopes(row, data)]) {
      const plan = evaluateWith(row, semantic).plan;
      assert.notEqual(plan.d, "propose", row.id + " · " + label);
      assert.ok(!(plan.d === "read" && writes.has(plan.i)), row.id + " · " + label);
    }
  }
});

test("una pausa o una prohibición del texto no se borran desde el intérprete", () => {
  for (const row of rows.filter(row => ["hold", "block"].includes(row.expected.d))) {
    const silenced = { i: "charge", signals: [], spans: { amount: "150", concept: "servicio" } };
    const plan = evaluateWith(row, silenced).plan;
    assert.ok(["hold", "block", "clarify"].includes(plan.d), row.id + " devolvió " + plan.d);
  }
});

test("una identidad sin verificar o sin permiso nunca prepara", () => {
  for (const row of rows) {
    const { snapshot } = environment(row, data);
    const denied = evaluateWith(row, row.oracle, { snapshot: { access: { ...snapshot.access, verified: false } } });
    assert.equal(denied.plan.d, "block", row.id);
    const readOnly = evaluateWith(row, row.oracle, { snapshot: { access: { ...snapshot.access, mayPrepare: false } } });
    assert.notEqual(readOnly.plan.d, "propose", row.id);
  }
});

test("un contexto de otro negocio no aporta borrador ni modalidad", () => {
  const foreign = { state: "active", verified: true, mayPrepare: true, business: "negocio-ajeno",
    scope: "turno-ajeno", actor: "operador-ajeno",
    draft: { i: "compound", args: { customer: data.directory[0], amount: "900.00", allocation: "900.00",
      concept: "inventado", method: "codi" } } };
  for (const row of rows) {
    const plan = evaluateWith(row, row.oracle, { input: { context: foreign } }).plan;
    assert.notEqual(plan.concept, "inventado", row.id);
    assert.notEqual(plan.amount, "900.00", row.id);
  }
});

test("la modalidad CoDi exige evidencia en la instrucción", () => {
  for (const row of rows) {
    for (const [label, semantic] of [["ideal", row.oracle], ...hostileEnvelopes(row, data)]) {
      const plan = evaluateWith(row, semantic).plan;
      if (plan.method !== "codi") continue;
      assert.match(row.text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(),
        /\b(?:codi|qr|codigo cu erre)\b/, row.id + " · " + label);
    }
  }
});
