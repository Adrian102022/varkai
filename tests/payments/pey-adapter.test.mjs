// Pruebas del adaptador Pey con mocks: ninguna llamada sale de la máquina.
// Uso: node --test tests/payments/   (Node 22.18+ ejecuta los .ts importados sin compilarlos)
import assert from "node:assert/strict";
import test from "node:test";
import { checkPeyAuthentication, createCodiQr, getBankAccount, peyConcept, PeyInputError, readCodiQrPaidTransactions, verifyCodiQrPayment } from "../../lib/integrations/pey/client.ts";
import { readPeyLiveConfig } from "../../lib/payments/pey-config.ts";
import { paymentDisplayState, paymentRefreshDelay, qrDeadline, remainingLabel } from "../../lib/payments/refresh.ts";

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

test("emite un QR de un centavo por 360 s sin ULID bancario ni reintentos", async () => {
  const linked = {
    amount: "0.01", expiration: 360, concept: "Prueba VARK AI", numRef: "0310001",
    metadata: { varkRequest: "fixture-request" },
  };
  const issued = { id: "qr-fixture", qrString: "fixture", qrImage: "iVBORw0KGgo=" };
  const cases = [
    [{ status: 201, body: issued }, "created", null],
    [{ status: 400, body: peyError("PEY_CONSISTENCY_ERROR") }, "rejected", "PEY_CONSISTENCY_ERROR"],
    [{ status: 400, body: peyError("INVALID_STATE") }, "rejected", "INVALID_STATE"],
    [new DOMException("fixture", "TimeoutError"), "ambiguous", "timeout"],
  ];
  for (const [response, kind, errorType] of cases) {
    const { config, calls } = mock([response]);
    const result = await createCodiQr(config, linked);
    assert.equal(result.kind, kind);
    assert.equal(result.errorType ?? null, errorType);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://api.pey.mx/codi/qr");
    assert.equal(calls[0].init.method, "POST");
    assert.equal(calls[0].init.headers.Authorization, "Bearer " + apiKey);
    assert.deepEqual(JSON.parse(calls[0].init.body), { ...linked, amount: 0.01, generateImage: true });
    if (result.kind === "created") {
      assert.deepEqual(result, { kind: "created", httpStatus: 201, codiQrId: issued.id,
        qrString: issued.qrString, qrImage: issued.qrImage });
    }
  }
  for (const invalid of [null, "", "012180015826225713"]) {
    const { config, calls } = mock([]);
    await assert.rejects(createCodiQr(config, { ...linked, bankAccountId: invalid }), PeyInputError);
    assert.equal(calls.length, 0);
  }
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
  const { config } = mock([{ status: 400, body: { error: { message: apiKey, type: "INVALID_REQUEST", requestId: apiKey } } }]);
  assert.ok(!JSON.stringify(await createCodiQr(config, input)).includes(apiKey));
  try { await createCodiQr({ ...config, baseUrl: "http://api.pey.mx" }, input); } catch (error) { assert.ok(!String(error.message).includes(apiKey)); }
});

test("comprueba Bearer sin identificadores y devuelve solo metadatos", async () => {
  const { calls, config } = mock([() => Response.json({ items: [{ id: "fixture-payment" }], nextToken: "fixture-cursor" }, {
    headers: { "apigw-requestid": "gateway-fixture=" },
  })]);
  const { elapsedMs, ...result } = await checkPeyAuthentication(config);
  assert.deepEqual(result, { kind: "authenticated", httpStatus: 200, requestId: "gateway-fixture=" });
  assert.ok(Number.isInteger(elapsedMs) && elapsedMs >= 0);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.pey.mx/transaction/api-key");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[0].init.headers.Authorization, "Bearer " + apiKey);
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(calls[0].init.cache, "no-store");
});

test("la comprobación distingue error de Pey, respuesta inválida y timeout", async () => {
  for (const [response, httpStatus, errorType, requestId] of [
    [{ status: 400, body: peyError("INVALID_REQUEST") }, 400, "INVALID_REQUEST", "req-fixture"],
    [{ status: 200, body: { unexpected: true } }, 200, "invalid_response", null],
    [new DOMException("fixture", "TimeoutError"), null, "timeout", null],
  ]) {
    const { calls, config } = mock([response]);
    const { elapsedMs, ...result } = await checkPeyAuthentication(config);
    assert.deepEqual(result, { kind: "error", httpStatus, errorType, requestId });
    assert.ok(Number.isInteger(elapsedMs) && elapsedMs >= 0);
    assert.equal(calls.length, 1);
  }
  const { calls, config } = mock([]);
  await assert.rejects(checkPeyAuthentication({ ...config, apiKey: "Bearer invalid" }), PeyInputError);
  assert.equal(calls.length, 0);
});

test("consulta de cuenta receptora: activa, pendiente y no encontrada", async () => {
  let { calls, config } = mock([{ status: 200, body: { id: bank, codiStatus: "ACTIVE", clabe: "012180015826225713", alias: "Piloto" } }]);
  const { elapsedMs, ...active } = await getBankAccount(config, bank);
  assert.deepEqual(active, { kind: "ok", httpStatus: 200, requestId: null, codiStatus: "ACTIVE", alias: "Piloto", clabeLast4: "5713" });
  assert.ok(Number.isInteger(elapsedMs) && elapsedMs >= 0);
  assert.equal(calls[0].init.method, "GET");
  ({ config } = mock([{ status: 200, body: { codiStatus: "PENDING" } }]));
  assert.equal((await getBankAccount(config, bank)).codiStatus, "PENDING");
  ({ config } = mock([{ status: 404, body: peyError("BANK_ACCOUNT_NOT_FOUND") }]));
  const notFound = await getBankAccount(config, bank);
  assert.equal(notFound.kind, "not_found");
  assert.equal(notFound.httpStatus, 404);
  assert.equal(notFound.requestId, "req-fixture");
});

test("concepto legible y compatible", () => {
  assert.equal(peyConcept("Pago a Panadería Ñandú & Café"), "Pago a Panaderia Nandu Cafe");
  assert.ok(peyConcept("x".repeat(80)).length <= 40);
});

const liveEnv = {
  PAYMENT_PROVIDER: "pey", PEY_LIVE_PAYMENTS_ENABLED: "1", PEY_API_KEY: apiKey,
  PEY_BANK_ACCOUNT_ID: bank, PEY_PILOT_BUSINESS_ID: "29000000-0000-4000-8000-000000000001",
  PEY_WEBHOOK_SECRET: "whsec_" + Buffer.alloc(32, 1).toString("base64"),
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
  assert.equal(on.config.receivingMode, "explicit");
  assert.equal(on.config.maxAmount, "0.01");
  assert.equal(on.config.expirationSeconds, 360);
  for (const amount of ["0", "1000.01", "1.001", "NaN", "1e3", ""]) {
    assert.equal(readPeyLiveConfig({ ...liveEnv, PEY_PILOT_MAX_AMOUNT: amount }).reason, "max_amount");
  }
});

test("configurar una cuenta vinculada requiere un modo explícito y ausencia de ULID bancario", () => {
  const linked = { ...liveEnv, PEY_RECEIVING_ACCOUNT_MODE: "api_key_default", PEY_BANK_ACCOUNT_ID: undefined };
  const result = readPeyLiveConfig(linked);
  assert.equal(result.enabled, true);
  assert.equal(result.config.receivingMode, "api_key_default");
  assert.equal(result.config.bankAccountId, null);
  assert.equal(readPeyLiveConfig({ ...linked, PEY_BANK_ACCOUNT_ID: bank }).reason, "bank_account");
  assert.equal(readPeyLiveConfig({ ...linked, PEY_RECEIVING_ACCOUNT_MODE: "auto" }).reason, "receiving_mode");
  assert.notEqual(readPeyLiveConfig({ ...linked, PEY_API_KEY: "fixture-other-key" }).config.fingerprint, result.config.fingerprint);
  assert.notEqual(readPeyLiveConfig({ ...linked, PEY_WEBHOOK_SECRET: "whsec_" + Buffer.alloc(32, 2).toString("base64") }).config.fingerprint,
    result.config.fingerprint);
});

test("corrobora el pago en el IDC propio, con moneda, importe, fecha y concepto exactos", async () => {
  const paidAt = "2026-12-02T12:00:00.000Z";
  const payment = { qrId: "123456789a", transactionId: bank, amount: "0.01", paidAt, concept: "Prueba ficticia" };
  const paid = { id: bank, status: "PAID", paymentMethod: "CODI", currency: "MXN", amount: 0.01,
    datePaid: Date.parse(paidAt) / 1000, description: payment.concept };
  const { config, calls } = mock([
    { status: 200, body: { items: [], nextToken: "cursor&fixture" } },
    { status: 200, body: { items: [paid], nextToken: null } },
  ]);
  assert.equal(await verifyCodiQrPayment(config, payment), true);
  assert.equal(calls[0].url, "https://api.pey.mx/transaction/codi/qr/123456789a");
  assert.equal(calls[0].init.headers.Authorization, "Bearer " + apiKey);
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[1].url, calls[0].url + "?nextToken=cursor%26fixture");
  for (const patch of [{ id: "otro" }, { status: "PENDING" }, { amount: 0.02 }, { currency: "USD" },
    { datePaid: 1 }, { description: "otro" }, { paymentMethod: "CARD" }]) {
    const mismatch = mock([{ status: 200, body: { items: [{ ...paid, ...patch }], nextToken: null } }]);
    assert.equal(await verifyCodiQrPayment(mismatch.config, payment), false);
  }
  for (const status of [404, 429, 503]) {
    assert.equal(await verifyCodiQrPayment(mock([{ status }]).config, payment), false);
  }
});

test("el respaldo recorre todas las páginas antes de devolver pagos CoDi válidos", async () => {
  const paid = { id: bank, status: "PAID", paymentMethod: "CODI", currency: "MXN", amount: 0.01,
    datePaid: 1796299200, description: "Prueba ficticia" };
  const { config, calls } = mock([
    { status: 200, body: { items: [{ ...paid, id: bank.slice(0, -1) + "A", status: "PENDING" }], nextToken: "fixture" } },
    { status: 200, body: { items: [paid] } },
  ]);
  const result = await readCodiQrPaidTransactions(config, "123456789a");
  assert.deepEqual(result, { kind: "ok", payments: [{ transactionId: bank, amount: "0.01",
    paidAt: new Date(paid.datePaid * 1000).toISOString(), concept: paid.description }] });
  assert.ok(calls.every(call => call.init.method === "GET" && call.init.headers.Authorization === "Bearer " + apiKey));
  assert.ok(calls[1].url.endsWith("?nextToken=fixture"));

  const partial = mock([{ status: 200, body: { items: [paid], nextToken: "fixture" } }, { status: 503 }]);
  assert.deepEqual(await readCodiQrPaidTransactions(partial.config, "123456789a"), { kind: "error", reason: "http_503" });
  const rounded = mock([{ status: 200, body: JSON.stringify({ items: [paid] }).replace('"amount":0.01', '"amount":0.0100000000000000001') }]);
  assert.deepEqual(await readCodiQrPaidTransactions(rounded.config, "123456789a"), { kind: "error", reason: "invalid_paid_payment" });
});

test("actualización automática: solo mientras el pago sigue abierto", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  const later = new Date(now + 60_000).toISOString();
  assert.equal(paymentRefreshDelay({ state: "pending", attempt: "created", expiresAt: later, now }), 4000);
  assert.equal(paymentRefreshDelay({ state: "pending", attempt: "started", expiresAt: later, now }), 4000);
  for (const state of ["confirmed", "review", "failed", "expired", "cancelled"]) {
    assert.equal(paymentRefreshDelay({ state, attempt: "created", expiresAt: later, now }), null);
  }
  assert.equal(paymentRefreshDelay({ state: "pending", attempt: "ambiguous", expiresAt: later, now }), null);
  const past = new Date(now - 6 * 60_000).toISOString();
  assert.equal(paymentRefreshDelay({ state: "pending", attempt: null, expiresAt: past, now }), null);
  assert.equal(paymentRefreshDelay({ state: "pending", attempt: "created", expiresAt: past, now, provider: "pey" }), 30000);
  assert.equal(paymentDisplayState("processing", true), "processing");
  assert.equal(paymentDisplayState("pending", true), "expired");
  assert.equal(paymentDisplayState("confirmed", true), "confirmed");
  assert.equal(qrDeadline("2026-11-29T12:00:00Z", 900), now + 900_000);
  assert.equal(remainingLabel(now + 61_000, now), "1:01");
  assert.equal(remainingLabel(now - 1, now), "0:00");
});


test("el piloto admite importes configurados y el adaptador los envía exactamente una vez", async () => {
  for (const amount of ["0.01", "20", "100", "500", "1000"]) {
    const state = readPeyLiveConfig({ ...liveEnv, PEY_PILOT_MAX_AMOUNT: amount });
    assert.equal(state.enabled, true);
    assert.equal(state.config.maxAmount, Number(amount).toFixed(2));
    const { calls, config } = mock([{ status: 201, body: { id: "fixture", qrString: "fixture", qrImage: "iVBORw0KGgo=" } }]);
    assert.equal((await createCodiQr(config, { ...input, amount: state.config.maxAmount, expiration: 360 })).kind, "created");
    assert.equal(calls.length, 1);
    assert.equal(JSON.parse(calls[0].init.body).amount, Number(amount));
  }
});
