import assert from "node:assert/strict";

const local = new URL(process.env.VARK_TEST_SUPABASE_URL ?? "http://127.0.0.1:54321");
assert.ok(local.protocol === "http:" && local.hostname === "127.0.0.1" && local.href === local.origin + "/",
  "La prueba requiere una URL base HTTP en 127.0.0.1");

export const supabaseTestOrigin = local.origin;
