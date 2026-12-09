import assert from "node:assert/strict";
import test from "node:test";
import { confirmationError, confirmErrorPath, isRecoveryLink, readAuthLink } from "../../lib/auth/confirmation.ts";

test("distingue los enlaces de confirmación, recuperación y PKCE", () => {
  const credential = "aaaaaaaa";
  assert.deepEqual(readAuthLink({ token_hash: credential, type: "signup" }), {
    kind: "otp", credential, type: "email", recovery: false,
  });
  assert.deepEqual(readAuthLink({ token_hash: credential, type: "recovery" }), {
    kind: "otp", credential, type: "recovery", recovery: true,
  });
  assert.deepEqual(readAuthLink({ code: credential, next: "/actualizar-contrasena" }), {
    kind: "pkce", credential, recovery: true,
  });
});

test("rechaza enlaces ambiguos, incompletos o con un destino externo", () => {
  assert.equal(readAuthLink({ token_hash: ["aaaaaaaa"], type: "email" }), undefined);
  assert.equal(readAuthLink({ token_hash: "aaaaaaaa", code: "bbbbbbbb", type: "email" }), undefined);
  assert.equal(readAuthLink({ token_hash: "aaaaaaaa", type: "invite" }), undefined);
  assert.equal(readAuthLink({ code: "https://ejemplo.invalid" }), undefined);
  assert.equal(isRecoveryLink({ next: "https://ejemplo.invalid/actualizar-contrasena" }), false);
});

test("solo conserva códigos de error conocidos en la respuesta pública", () => {
  assert.equal(confirmationError({ code: "flow_state_expired" }), "otp_expired");
  assert.equal(confirmationError({ code: "pkce_code_verifier_not_found" }), "pkce_unavailable");
  assert.equal(confirmationError({ status: 429 }), "rate_limited");
  assert.equal(confirmationError({ code: "detalle_interno" }), "verification_failed");
  assert.equal(confirmErrorPath("otp_expired", true), "/auth/confirm/error?code=otp_expired&flow=recovery");
});
