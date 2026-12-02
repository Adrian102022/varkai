import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { Webhook } from "standardwebhooks";

const supabaseUrl = "http://127.0.0.1:54321";
const serviceKey = process.env.VARK_TEST_SUPABASE_SERVICE_ROLE_KEY;
const next = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const secret = "whsec_" + randomBytes(32).toString("base64");
const verifier = new Webhook(secret);

function transactionId() {
  return "0" + [...randomBytes(25)].map((byte) => alphabet[byte % alphabet.length]).join("");
}

function fixture(type = "codi.qr.payment_received") {
  const event = {
    type,
    transactionId: transactionId(),
    amount: 125.3,
    datePaid: Math.floor(Date.now() / 1000) - 30,
    numRef: "0001234",
    apiKeyId: transactionId(),
    concept: "Prueba ficticia",
    metadata: { externalMetadata: { ignored: "fixture-only" } },
    ...(type === "codi.qr.payment_received" ? { codiQrId: "fixture-qr-id" } : {}),
  };
  return { id: "msg_vark_test_" + randomUUID(), event };
}

function delivery(item, { body = JSON.stringify(item.event), offset = 0 } = {}) {
  const timestamp = new Date(Date.now() + offset * 1000);
  return {
    body,
    headers: {
      "content-type": "application/json",
      "webhook-id": item.id,
      "webhook-timestamp": String(Math.floor(timestamp.getTime() / 1000)),
      "webhook-signature": verifier.sign(item.id, timestamp, body),
    },
  };
}

function post(origin, request) {
  return fetch(origin + "/api/webhooks/pey", {
    method: "POST",
    ...request,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
}

async function startEndpoint(signingKey, adminKey) {
  const child = spawn(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", "0"], {
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    windowsHide: true,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
      PEY_WEBHOOK_SECRET: signingKey,
      SUPABASE_SERVICE_ROLE_KEY: adminKey,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const closed = new Promise((resolve) => child.once("close", resolve));
  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
  };
  child.stderr.resume();
  try {
    const origin = await new Promise((resolve, reject) => {
      let output = "";
      const timer = setTimeout(() => reject(new Error("Next.js no abrió un puerto local de prueba")), 20_000);
      child.on("error", () => {
        clearTimeout(timer);
        reject(new Error("No se pudo iniciar Next.js"));
      });
      child.once("close", () => {
        clearTimeout(timer);
        reject(new Error("Next.js terminó antes de abrir el puerto de prueba"));
      });
      child.stdout.setEncoding("utf8").on("data", (chunk) => {
        output = (output + chunk).slice(-4096);
        const address = output.match(/http:\/\/127\.0\.0\.1:([1-9]\d*)/);
        if (address && /Ready in/.test(output)) {
          clearTimeout(timer);
          resolve("http://127.0.0.1:" + address[1]);
        }
      });
    });
    return { origin, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}

test("Receptor Pey en Next.js y Supabase Local", { timeout: 90_000 }, async (t) => {
  assert.ok(serviceKey, "Configura VARK_TEST_SUPABASE_SERVICE_ROLE_KEY con la clave local");
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const server = await startEndpoint(secret, serviceKey);
  t.after(server.stop);
  const { origin } = server;

  async function rows(filters) {
    const result = await filters(admin.from("pey_webhook_events").select("*,amount_text:amount::text"));
    assert.equal(result.error?.code, undefined, "La consulta privilegiada de test debe funcionar");
    return result.data;
  }

  const byId = (id) => rows((query) => query.eq("webhook_id", id));
  const byTransaction = (id) => rows((query) => query.eq("transaction_id", id));
  const expectAbsent = async (item) => {
    const found = await Promise.all([byId(item.id), byTransaction(item.event.transactionId)]);
    assert.deepEqual(found, [[], []]);
  };

  await t.test("firma válida sobre cuerpo original y pago CoDi QR", async () => {
    const item = fixture();
    const body = JSON.stringify(item.event, null, 2).replace("125.3", "125.30");
    const response = await post(origin, delivery(item, { body }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "queued" });
    const [row] = await byId(item.id);
    assert.equal(row.transaction_id, item.event.transactionId);
    assert.equal(row.event_type, item.event.type);
    assert.equal(row.processing_status, "pending");
    assert.equal(row.amount_text, "125.30");
    assert.equal(row.bank_reference, item.event.numRef);
    assert.equal(Date.parse(row.paid_at), item.event.datePaid * 1000);
    assert.deepEqual(Object.keys(row).sort(), [
      "amount", "amount_text", "bank_reference", "event_type", "paid_at",
      "processing_status", "received_at", "transaction_id", "webhook_id",
    ]);
  });

  await t.test("rechaza firma inválida y cuerpo reserializado", async () => {
    const wrong = fixture();
    const bad = delivery(wrong);
    bad.headers["webhook-signature"] = "v1,invalid";
    assert.equal((await post(origin, bad)).status, 401);
    await expectAbsent(wrong);

    const changed = fixture();
    const valid = delivery(changed);
    valid.body = JSON.stringify(changed.event, null, 2);
    assert.equal((await post(origin, valid)).status, 401);
    await expectAbsent(changed);
  });

  await t.test("rechaza cada encabezado de firma faltante", async () => {
    for (const header of ["webhook-id", "webhook-timestamp", "webhook-signature"]) {
      const item = fixture();
      const request = delivery(item);
      delete request.headers[header];
      assert.equal((await post(origin, request)).status, 400);
      await expectAbsent(item);
    }
  });

  await t.test("rechaza timestamps vencidos y futuros aun con firma correcta", async () => {
    for (const offset of [-600, 600]) {
      const item = fixture();
      assert.equal((await post(origin, delivery(item, { offset }))).status, 401);
      await expectAbsent(item);
    }
  });

  await t.test("rechaza JSON y estructura inválidos sin persistir", async () => {
    const item = fixture();
    const malformed = JSON.stringify(item.event).slice(0, -1);
    assert.equal((await post(origin, delivery(item, { body: malformed }))).status, 400);
    await expectAbsent(item);

    for (const patch of [
      { amount: "125.30" }, { amount: 0 }, { amount: -1 },
      { datePaid: 1.25 }, { metadata: [] }, { codiQrId: undefined },
      { apiKeyId: undefined }, { numRef: "" }, { bankAccountId: "not-a-ulid" },
    ]) {
      const invalid = fixture();
      invalid.event = { ...invalid.event, ...patch };
      assert.equal((await post(origin, delivery(invalid))).status, 400);
      await expectAbsent(invalid);
    }
    const precise = fixture();
    const subcent = JSON.stringify(precise.event).replace("125.3", "125.300000000000000001");
    assert.equal((await post(origin, delivery(precise, { body: subcent }))).status, 400);
    await expectAbsent(precise);
  });

  await t.test("deduplica entregas concurrentes con el mismo webhook-id", async () => {
    const item = fixture();
    const responses = await Promise.all([post(origin, delivery(item)), post(origin, delivery(item))]);
    assert.deepEqual(responses.map(({ status }) => status), [200, 200]);
    const payloads = await Promise.all(responses.map((response) => response.json()));
    assert.deepEqual(payloads.map(({ status }) => status).sort(), ["duplicate", "queued"]);
    assert.equal((await byId(item.id)).length, 1);
  });

  await t.test("deduplica transacciones concurrentes con identificadores de entrega distintos", async () => {
    const first = fixture();
    const second = { ...first, id: fixture().id };
    const responses = await Promise.all([post(origin, delivery(first)), post(origin, delivery(second))]);
    assert.deepEqual(responses.map(({ status }) => status), [200, 200]);
    const payloads = await Promise.all(responses.map((response) => response.json()));
    assert.deepEqual(payloads.map(({ status }) => status).sort(), ["duplicate", "queued"]);
    assert.equal((await byTransaction(first.event.transactionId)).length, 1);
  });

  await t.test("acepta un pago CoDi push con cuenta bancaria opcional", async () => {
    const item = fixture("codi.pn.payment_received");
    item.event.bankAccountId = transactionId();
    const body = JSON.stringify(item.event).replace("125.3", "1.253e2");
    assert.equal((await post(origin, delivery(item, { body }))).status, 200);
    const [row] = await byId(item.id);
    assert.equal(row.event_type, item.event.type);
    assert.equal(row.amount_text, "125.30");
  });

  await t.test("ignora otros eventos firmados y limita el tamaño del cuerpo", async () => {
    const item = fixture("codi.pn.status_updated");
    assert.equal((await post(origin, delivery(item))).status, 204);
    await expectAbsent(item);
    const large = fixture();
    const body = " ".repeat(64 * 1024) + JSON.stringify(large.event);
    assert.equal((await post(origin, delivery(large, { body }))).status, 413);
    await expectAbsent(large);
  });

  await t.test("responde con error si PostgREST rechaza la inserción y permite reintentar", async () => {
    const broken = await startEndpoint(secret, "invalid-test-key");
    const item = fixture();
    try {
      const response = await post(broken.origin, delivery(item));
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: "persistence_unavailable" });
      await expectAbsent(item);
    } finally {
      await broken.stop();
    }
    assert.equal((await post(origin, delivery(item))).status, 200);
    assert.equal((await byId(item.id)).length, 1);
  });

  await t.test("sin configuración administrativa o de firma no reconoce una entrega", async () => {
    for (const [signing, admin] of [[secret, ""], ["", serviceKey]]) {
      const unavailable = await startEndpoint(signing, admin);
      const item = fixture();
      try {
        assert.equal((await post(unavailable.origin, delivery(item))).status, 503);
        await expectAbsent(item);
      } finally {
        await unavailable.stop();
      }
    }
  });

  await t.test("VARK Verify concilia QR firmado y serializa un abono manual concurrente", async () => {
    const key = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;
    assert.ok(key?.startsWith("sb_publishable_"));
    const email = "verify-" + randomUUID() + "@example.test";
    const password = randomUUID() + "!A4";
    const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    assert.ifError(createError);
    const actor = createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
    assert.ifError((await actor.auth.signInWithPassword({ email, password })).error);
    const value = result => { assert.ifError(result.error); return result.data; };
    const business = value(await actor.rpc("create_business", { p_name: "Pey Verify de prueba" }));
    const customer = value(await actor.from("customers").insert({ business_id: business, name: "Ana de prueba" }).select("id").single());
    const debt = value(await actor.from("debts").insert({
      business_id: business, client_id: customer.id, concept: "Saldo ficticio", original_amount: "600", due_date: "2099-01-01",
    }).select("id").single());
    const event = () => {
      const item = fixture();
      item.event.bankAccountId = transactionId();
      item.event.codiQrId = transactionId();
      item.event.numRef = randomUUID();
      return item;
    };
    const pending = async ({ event }, serviceAmount, debtAmount, requestKey = randomUUID()) => value(await admin.rpc("create_verify_request", {
      p_business: business, p_actor: created.user.id, p_key: requestKey,
      p_items: serviceAmount ? [{ concept: "Reparación de prueba", unit_price: serviceAmount, quantity: "1" }] : [],
      p_client: null, p_debt: debtAmount ? debt.id : null, p_debt_amount: debtAmount, p_notes: null,
      p_provider: "pey", p_reference: event.numRef, p_provider_key: event.apiKeyId,
      p_external: event.codiQrId, p_recipient: event.bankAccountId, p_expires: new Date(Date.now() + 60_000).toISOString(),
    }));
    const status = async id => value(await actor.from("payment_requests").select("state,operation_id").eq("id", id).single());
    const service = event();
    service.event.amount = 450;
    const requestKey = randomUUID();
    const [serviceId, retryId] = await Promise.all([pending(service, "450", null, requestKey), pending(service, "450", null, requestKey)]);
    assert.equal(retryId, serviceId);
    service.event.datePaid = Math.floor(Date.now() / 1000);
    const invalid = delivery(service);
    invalid.headers["webhook-signature"] = "v1,invalid";
    assert.equal((await post(origin, invalid)).status, 401);
    assert.equal((await status(serviceId)).state, "pending");
    const deliveries = await Promise.all([
      post(origin, delivery(service)), post(origin, delivery({ ...service, id: fixture().id })),
    ]);
    assert.deepEqual((await Promise.all(deliveries.map(r => r.json()))).map(r => r.status).sort(), ["duplicate", "queued"]);
    const serviceState = await status(serviceId);
    assert.equal(serviceState.state, "confirmed");
    assert.deepEqual(value(await actor.from("checkout_payments").select("verify_provider,amount::text").eq("operation_id", serviceState.operation_id)),
      [{ verify_provider: "pey", amount: "450.00" }]);

    const concurrent = event();
    concurrent.event.amount = 600;
    const concurrentId = await pending(concurrent, null, "600");
    concurrent.event.datePaid = Math.floor(Date.now() / 1000);
    const [response, manual] = await Promise.all([
      post(origin, delivery(concurrent)),
      actor.rpc("register_debt_payment", { p_business_id: business, p_debt_id: debt.id,
        p_request_id: randomUUID(), p_amount: "600", p_method: "efectivo" }),
    ]);
    assert.equal(response.status, 200);
    assert.equal((await status(concurrentId)).state, manual.error ? "confirmed" : "review");
    if (manual.error) assert.equal(manual.error.code, "PT409");
    const payments = value(await actor.from("debt_payments").select("amount").eq("debt_id", debt.id));
    assert.deepEqual(payments, [{ amount: 600 }]);
  });
});
