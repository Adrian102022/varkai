import assert from "node:assert/strict";
import test from "node:test";
import { safeNextPath } from "../../lib/auth/redirects.ts";

test("conserva la ruta interna, el negocio activo y los parámetros", () => {
  assert.equal(safeNextPath("/app/adeudos?negocio=local#saldo"), "/app/adeudos?negocio=local#saldo");
  assert.equal(safeNextPath("/invitaciones"), "/invitaciones");
  assert.equal(safeNextPath(null), "/app");
});

test("descarta orígenes externos incluso después de normalizar la ruta", () => {
  for (const next of ["https://otra.invalid/", "//otra.invalid/", "/\\otra.invalid/", "/\t/otra.invalid/", "/.//otra.invalid/"]) {
    assert.equal(safeNextPath(next), "/app");
  }
});
