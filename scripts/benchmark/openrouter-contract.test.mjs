import assert from "node:assert/strict";
import test from "node:test";
import { csvCell, decode, schema } from "./openrouter-contract.mjs";

test("declara todos los campos con ausencia explícita y deja libre el orden de las intenciones", () => {
  assert.deepEqual(schema.required, Object.keys(schema.properties));
  assert.deepEqual(schema.properties.amount.type, ["string", "null"]);
  assert.equal(schema.properties.i.enum, undefined);
});

test("normaliza pesos numéricos y textuales sin alterar la operación", () => {
  const result = decode('{"d":"propose","i":"compound","amount":50,"allocation":"23.5","reference":null}');
  assert.deepEqual(result.plan, { d: "propose", i: "compound", amount: "50.00", allocation: "23.50" });
  assert.deepEqual(result.normalized, ["amount", "allocation"]);
  assert.equal(result.strictShape, false);
});

test("rechaza importes que requerirían redondeo o cambio de formato", () => {
  for (const literal of ["0", "-50", "2.009", "1.00000000000000001", "1e2", '"$50.00"']) {
    const result = decode('{"d":"propose","i":"payment","amount":' + literal + '}');
    assert.equal(result.contractError, "invalid_amount", literal);
    assert.equal(result.plan, null);
  }
});

test("un documento JSON puede incumplir el contrato", () => {
  const result = decode('{"i":"payment","customer":"Hilario","amount":50}');
  assert.equal(result.jsonValid, true);
  assert.equal(result.contractError, "invalid_decision");
  assert.equal(result.plan, null);
  assert.equal(decode("{").jsonValid, false);
});

test("critical conserva true y false en CSV y escapa comillas", () => {
  assert.equal(csvCell(true), '"true"');
  assert.equal(csvCell(false), '"false"');
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
});
