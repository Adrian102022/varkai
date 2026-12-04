import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { supabaseTestOrigin } from "../supabase/test-origin.mjs";
import { hasLocalPaymentOrigin, localPaymentLink, localQrText, mexicanPhone, parsePayPresentation } from "../../lib/payments/presentation.ts";

const db = supabaseTestOrigin;
assert.match(db, /^http:\/\/127\.0\.0\.1:\d+$/);
const serviceKey = process.env.VARK_TEST_SUPABASE_SERVICE_ROLE_KEY;
const publishableKey = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

test("valida modalidad, concepto y teléfono mexicano antes de crear una solicitud", () => {
  const form = new FormData();
  form.set("pay_channel", "push");
  form.set("pay_concept", " Servicio   de taller ");
  form.set("pay_phone", "+52 (55) 1234-0191");
  assert.deepEqual(parsePayPresentation(form), { data: { channel: "push", concept: "Servicio de taller", phone: "5512340191" } });
  for (const invalid of ["+1 5512340191", "551234", "llamar al 5512340191", "55123401910"]) assert.equal(mexicanPhone(invalid), null);
  form.set("pay_phone", "551234");
  assert.ok(parsePayPresentation(form).error);
  form.set("pay_channel", "qr");
  assert.equal(parsePayPresentation(form).data.phone, null);
  form.set("pay_concept", "x".repeat(41));
  assert.ok(parsePayPresentation(form).error);
  form.set("pay_channel", "bank");
  assert.ok(parsePayPresentation(form).error);
});

test("los artefactos de demostración no llevan instrucciones bancarias", () => {
  const id = randomUUID();
  assert.equal(localQrText(id), "VARK-PAY|SIMULACION-NO-PAGABLE|" + id);
  assert.equal(new URL(localPaymentLink(id)).hostname, "vark-pay.invalid");
});

test("bloquea un túnel público y solicitudes reenviadas desde una dirección externa", () => {
  const local = { host: "127.0.0.1:3100", origin: "http://127.0.0.1:3100", "x-forwarded-for": "::ffff:127.0.0.1" };
  assert.equal(hasLocalPaymentOrigin(new Headers(local)), true);
  assert.equal(hasLocalPaymentOrigin(new Headers({host: "[::1]:3100"})), true);
  for (const external of [
    { host: "vark.ngrok-free.app" },
    { "x-original-host": "vark.ngrok-free.app" },
    { "x-forwarded-host": "localhost:3100,vark.ngrok-free.app" },
    { "x-forwarded-for": "192.0.2.1, 127.0.0.1" },
    { "x-forwarded-proto": "https" },
    { origin: "https://vark.ngrok-free.app" },
    { forwarded: "for=192.0.2.1" },
  ]) assert.equal(hasLocalPaymentOrigin(new Headers({ ...local, ...external })), false);
});

test("fixtures conservan Verify, la idempotencia, RLS y las columnas privadas", { skip: !serviceKey || !publishableKey }, async () => {
  const admin = createClient(db, serviceKey, options);
  const anon = createClient(db, publishableKey, options);
  function data(result) {
    assert.ifError(result.error);
    return result.data;
  }
  async function createWorkspace(label) {
    const email = "pay-test-" + randomUUID() + "@example.test";
    const password = "Fixture-" + randomUUID();
    const actor = data(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user.id;
    const client = createClient(db, publishableKey, options);
    data(await client.auth.signInWithPassword({ email, password }));
    const business = data(await client.rpc("create_business", { p_name: label }));
    return { client, actor, business };
  }
  const [a, b] = await Promise.all([createWorkspace("VARK Pay fixture A"), createWorkspace("VARK Pay fixture B")]);
  for (const channel of ["qr", "push", "link"]) {
    const key = randomUUID();
    const args = {
      p_business: a.business, p_actor: a.actor, p_key: key,
      p_items: [{ concept: "Prueba CoDi", unit_price: "350", quantity: "1" }],
      p_client: null, p_debt: null, p_debt_amount: null, p_notes: null,
      p_reference: "LOCAL-" + key, p_provider_key: "local-fixture", p_external: key, p_recipient: "cuenta-ficticia-vark",
      p_expires: new Date(Date.now() + 600_000).toISOString(), p_channel: channel, p_concept: "Servicio de taller",
      p_phone_last_four: channel === "push" ? "0191" : null, p_phone_fingerprint: channel === "push" ? "a".repeat(64) : null,
    };
    const [first, second] = await Promise.all([admin.rpc("create_local_pay_request", args), admin.rpc("create_local_pay_request", args)]);
    const request = data(first);
    assert.equal(request, data(second));
    assert.equal((await admin.rpc("create_local_pay_request", { ...args, p_concept: "Otro concepto" })).error?.code, "PT409");
    assert.equal((await a.client.rpc("create_local_pay_request", args)).error?.code, "42501");
    assert.equal(data(await a.client.from("vark_pay_presentations").select("channel").eq("request_id", request).single()).channel, channel);
    assert.deepEqual(data(await b.client.from("vark_pay_presentations").select("request_id").eq("request_id", request)), []);
    assert.equal((await anon.from("vark_pay_presentations").select("request_id").eq("request_id", request)).error?.code, "42501");
    assert.equal((await a.client.from("vark_pay_presentations").select("phone_fingerprint").eq("request_id", request)).error?.code, "42501");
    assert.equal(data(await a.client.from("payment_requests").select("state").eq("id", request).single()).state, "pending");
    const fixture = { p_request: request, p_delivery: "vark-pay-test-" + randomUUID(), p_transaction: randomUUID() };
    assert.equal(data(await admin.rpc("ingest_verify_local", fixture)), "confirmed");
    assert.equal(data(await admin.rpc("ingest_verify_local", fixture)), "duplicate");
    assert.equal(data(await a.client.from("payment_requests").select("state").eq("id", request).single()).state, "confirmed");
  }
});
