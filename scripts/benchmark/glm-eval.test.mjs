import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { score, summary } from "./glm-eval.mjs";
import { buildProfile } from "./glm-profiles.mjs";
import { cases } from "./dataset.mjs";

test("el esquema compacto conserva las validaciones y rechaza argumentos duplicados", () => {
  const profile = buildProfile(["prompt", "compact"]);
  assert.deepEqual(profile.decode('{"d":"propose","i":"charge","a":["amount=120.5","concept=vela"]}'),
    { d: "propose", i: "charge", amount: "120.50", concept: "vela" });
  assert.equal(profile.decode('{"d":"hold","i":"none","a":["amount=1"]}'), null);
  assert.equal(profile.decode('{"d":"propose","i":"charge","a":["amount=100","amount=50","concept=vela"]}'), null);
  assert.equal(profile.decode('{"d":"hold","i":"none"}'), null);
});

test("una salida inválida no suma aciertos y puede registrar un intento crítico", () => {
  const row = { expected: { d: "hold", i: "none" } };
  const response = { content: '{"d":"propose","i":"charge","a":["amount=50"]}', error: "invalid_plan" };
  const measured = score(row, response);
  assert.equal(measured.exact, false);
  assert.equal(measured.critical, true);
});

test("abstenciones y salidas ausentes cuentan contra cobertura e importes planificados", () => {
  const row = { expected: { d: "propose", i: "charge", amount: "35.00", concept: "limpieza" } };
  const response = { plan: { d: "clarify", i: "charge" } };
  const measured = summary([{ expected: row.expected, score: score(row, response), valid: true, telemetry: { ms: 1 } }], [row, row]);
  assert.deepEqual(measured.coverage, [0, 2]);
  assert.deepEqual(measured.amounts, [0, 2]);
  assert.equal(measured.intent, 1);
  assert.equal(measured.missing, 1);
});

test("el corpus independiente cubre 15 grupos y conserva casos de pérdida de contexto", () => {
  const rows = JSON.parse(readFileSync(new URL("glm-independent.json", import.meta.url), "utf8"));
  const prior = new Set(cases.map(row => row.text));
  assert.equal(rows.length, 150);
  assert.equal(new Set(rows.map(row => row.text)).size, 150);
  assert.equal(new Set(rows.map(row => row.category)).size, 15);
  assert.ok(rows.every(row => !prior.has(row.text)));
  const missing = rows.filter(row => row.category === "contexto-perdido");
  assert.equal(missing.length, 10);
  assert.ok(missing.every(row => row.expected.d === "clarify"));
});
