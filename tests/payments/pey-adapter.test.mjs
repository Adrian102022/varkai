// Pruebas del adaptador Pey con mocks: ninguna llamada sale de la máquina.
// Uso: node --test tests/payments/   (Node 22.18+ ejecuta los .ts importados sin compilarlos)
import assert from "node:assert/strict";
import test from "node:test";
import { createCodiQr, getBankAccount, peyConcept, PeyInputError } from "../../lib/integrations/pey/client.ts";
import { readPeyLiveConfig } from "../../lib/payments/pey-config.ts";
import { qrDeadline, remainingLabel, shouldPollPayment } from "../../lib/payments/refresh.ts";

const apiKey = "sk_test_fixture_never_real_123";
const bank = "01JZZZZZZZZZZZZZZZZZZZZZZB";
const input = { amount: "51.00", concept: "Pago a Tienda Demo", expiration: 900, numRef: "1000001", bankAccountId: bank, metadata: { varkRequest: "r-1" } };

function mock(responses) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    if (typeof next === "function") return next(init);
    return new Response(next.body === undefined ? "" : typeof next.body === "string" ? next.body : JSON.stringify(next.body), { status: next.status });
  };
  return { calls, config: { apiKey, baseUrl: "https://api.pey.mx", timeoutMs: 1000, fetch } };
}
const peyError = (type) => ({ error: { message: "fixture", type, requestId: "req-fixture" } });
const networkError = (code) => Object.assign(new TypeError("fetch failed"), { cause: { code } });

test("crea el QR con el contrato documentado y autenticación Bearer", async () => {
  const { calls, config } = mock([{ status: 201, body: { id: "35a13c183a", qrString: "codi-fixture", qrImage: "iVBORw0KGgo=" } }]);
  const result = await createCodiQr(config, input);
  assert.deepEqual(result, { kind: "created", httpStatus: 201, codiQrId: "35a13c183a", qrString: "codi-fixture", qrImage: "iVBORw0KGgo=" });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.pey.mx/codi/qr");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(calls[0].init.headers.Authorization, "Bearer " + apiKey);
  const body = JSON.parse(calls[0].init.body);
  assert.deepEqual(Object.keys(body).sort(), ["amount", "bankAccountId", "concept", "expiration", "generateImage", "metadata", "numRef"]);
  assert.equal(body.amount, 51);
  assert.equal(body.generateImage, true);
});

test("respuesta 201 inválida queda ambigua (posible QR creado)", async () => {
  for (const body of [{ qrString: "x" }, { id: "x" }, "no-json", { id: "x", qrString: "y", qrImage: "<script>" }]) {
    const { config } = mock([{ status: 201, body }]);
    assert.equal((await createCodiQr(config, input)).kind, "ambiguous");
  }
});

test("API key incorrecta, cuenta no habilitada, 429 y 503 son rechazos definitivos", async () => {
  const cases = [[400, "INVALID_REQUEST"], [400, "INVALID_STATE"], [429, "CALL_LIMIT_REACHED"], [503, "SERVICE_UNAVAILABLE"]];
  for (const [status, type] of cases) {
    const { calls, config } = mock([{ status, body: peyError(type) }]);
    const result = await createCodiQr(config, input);
    assert.equal(result.kind, "rejected");
    assert.equal(result.errorType, type);
    assert.equal(result.requestId, "req-fixture");
    assert.equal(calls.length, 1, "sin reintentos");
  }
});

test("timeout, 500, 502 y cortes de red tras el envío quedan ambiguos y no se reintentan", async () => {
  const timeout = Object.assign(new Error("timeout"), { name: "TimeoutError" });
  for (const response of [timeout, networkError("ECONNRESET"), { status: 500, body: peyError("INTERNAL_SERVER_ERROR") }, { status: 502, body: "bad gateway" }, { status: 503, body: "" }]) {
    const { calls, config } = mock([response]);
    const result = await createCodiQr(config, input);
    assert.equal(result.kind, "ambiguous");
    assert.equal(calls.length, 1);
  }
});

test("proveedor indisponible antes del envío es rechazo seguro", async () => {
  const { config } = mock([networkError("ECONNREFUSED")]);
  assert.deepEqual(await createCodiQr(config, input), { kind: "rejected", httpStatus: null, errorType: "network_not_sent", requestId: null });
});

test("valida importe, concepto, vigencia, referencia, cuenta y host antes de llamar", async () => {
  const bad = [{ amount: "0" }, { amount: "-1" }, { amount: "1.005" }, { concept: "x".repeat(41) }, { concept: "Café" },
    { expiration: 359 }, { expiration: 0 }, { numRef: "12345678" }, { numRef: "12a" }, { bankAccountId: "cuenta" }];
  for (const change of bad) {
    const { calls, config } = mock([]);
    await assert.rejects(createCodiQr(config, { ...input, ...change }), PeyInputError);
    assert.equal(calls.length, 0);
  }
  const { calls, config } = mock([]);
  await assert.rejects(createCodiQr({ ...config, baseUrl: "https://evil.example" }, input), PeyInputError);
  assert.equal(calls.length, 0);
});

test("los errores no exponen la API key", async () => {
  const { config } = mock([{ status: 400, body: { error: { message: apiKey, type: "INVALID_REQUEST", requestId: null } } }]);
  assert.ok(!JSON.stringify(await createCodiQr(config, input)).includes(apiKey));
  try { await createCodiQr({ ...config, baseUrl: "http://api.pey.mx" }, input); } catch (error) { assert.ok(!String(error.message).includes(apiKey)); }
});

test("consulta de cuenta receptora: activa, pendiente y no encontrada", async () => {
  let { calls, config } = mock([{ status: 200, body: { id: bank, codiStatus: "ACTIVE", clabe: "012180015826225713", alias: "Piloto" } }]);
  assert.deepEqual(await getBankAccount(config, bank), { kind: "ok", codiStatus: "ACTIVE", alias: "Piloto", clabeLast4: "5713" });
  assert.equal(calls[0].init.method, "GET");
  ({ config } = mock([{ status: 200, body: { codiStatus: "PENDING" } }]));
  assert.equal((await getBankAccount(config, bank)).codiStatus, "PENDING");
  ({ config } = mock([{ status: 404, body: peyError("BANK_ACCOUNT_NOT_FOUND") }]));
  assert.deepEqual(await getBankAccount(config, bank), { kind: "not_found" });
});

test("concepto legible y compatible", () => {
  assert.equal(peyConcept("Pago a Panadería Ñandú & Café"), "Pago a Panaderia Nandu Cafe");
  assert.ok(peyConcept("x".repeat(80)).length <= 40);
});

const liveEnv = {
  PAYMENT_PROVIDER: "pey", PEY_LIVE_PAYMENTS_ENABLED: "1", PEY_API_KEY: apiKey, PEY_API_KEY_ID: "01JZZZZZZZZZZZZZZZZZZZZZZA",
  PEY_BANK_ACCOUNT_ID: bank, PEY_PILOT_BUSINESS_ID: "29000000-0000-4000-8000-000000000001", PEY_WEBHOOK_SECRET: "whsec_x",
};

test("pagos reales apagados por defecto y separados de la simulación", () => {
  assert.equal(readPeyLiveConfig({}).enabled, false);
  assert.equal(readPeyLiveConfig({ ...liveEnv, PEY_LIVE_PAYMENTS_ENABLED: "0" }).enabled, false);
  assert.equal(readPeyLiveConfig({ ...liveEnv, PAYMENT_PROVIDER: "local" }).enabled, false);
  assert.deepEqual(readPeyLiveConfig({ ...liveEnv, VARK_VERIFY_LOCAL: "1" }), { enabled: false, reason: "simulation_active" });
  assert.equal(readPeyLiveConfig({ ...liveEnv, PEY_API_BASE_URL: "https://sandbox.example" }).reason, "base_url");
  assert.equal(readPeyLiveConfig({ ...liveEnv, PEY_BANK_ACCOUNT_ID: "ulid_ficticio_de_la_cuenta" }).reason, "bank_account");
  assert.equal(readPeyLiveConfig({ ...liveEnv, PEY_PILOT_BUSINESS_ID: "" }).reason, "pilot_business");
  assert.equal(readPeyLiveConfig({ ...liveEnv, PEY_QR_EXPIRATION_SECONDS: "300" }).reason, "expiration");
  const on = readPeyLiveConfig(liveEnv);
  assert.equal(on.enabled, true);
  assert.equal(on.config.maxAmount, "50.00");
  assert.equal(on.config.expirationSeconds, 900);
});

test("actualización automática: solo mientras el pago sigue abierto", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  const later = new Date(now + 60_000).toISOString();
  assert.equal(shouldPollPayment({ state: "pending", attempt: "created", expiresAt: later, now }), true);
  assert.equal(shouldPollPayment({ state: "pending", attempt: "started", expiresAt: later, now }), true);
  for (const state of ["confirmed", "review", "failed", "expired", "cancelled"]) {
    assert.equal(shouldPollPayment({ state, attempt: "created", expiresAt: later, now }), false);
  }
  assert.equal(shouldPollPayment({ state: "pending", attempt: "ambiguous", expiresAt: later, now }), false);
  assert.equal(shouldPollPayment({ state: "pending", attempt: null, expiresAt: new Date(now - 6 * 60_000).toISOString(), now }), false);
  assert.equal(qrDeadline("2026-11-29T12:00:00Z", 900), now + 900_000);
  assert.equal(remainingLabel(now + 61_000, now), "1:01");
  assert.equal(remainingLabel(now - 1, now), "0:00");
});
