import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";
import { supabaseTestOrigin } from "../supabase/test-origin.mjs";
import { canAuthorize, confirmWarnings, countdown, operationLabel, secondsLeft } from "../../lib/ai/confirm.ts";
import { queryActivePaymentSnapshot } from "../../lib/payments/active-rules.ts";
import { buildCoDiFormDataFromDraft } from "../../lib/payments/codi-draft.ts";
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

test("sincroniza solicitudes QR CoDi activas entre dispositivos con aislamiento por negocio y expiración", { skip: !serviceKey || !publishableKey }, async () => {
  const admin = createClient(db, serviceKey, options);
  const anon = createClient(db, publishableKey, options);
  function data(result) {
    assert.ifError(result.error);
    return result.data;
  }

  const emailA = "pay-sync-a-" + randomUUID() + "@example.test";
  const passwordA = "Fixture-" + randomUUID();
  const actorA = data(await admin.auth.admin.createUser({ email: emailA, password: passwordA, email_confirm: true })).user.id;
  const device1 = createClient(db, publishableKey, options);
  const device2 = createClient(db, publishableKey, options);
  data(await device1.auth.signInWithPassword({ email: emailA, password: passwordA }));
  data(await device2.auth.signInWithPassword({ email: emailA, password: passwordA }));
  const businessA = data(await device1.rpc("create_business", { p_name: "Sync Negocio A" }));

  const emailB = "pay-sync-b-" + randomUUID() + "@example.test";
  const passwordB = "Fixture-" + randomUUID();
  await admin.auth.admin.createUser({ email: emailB, password: passwordB, email_confirm: true });
  const deviceB = createClient(db, publishableKey, options);
  data(await deviceB.auth.signInWithPassword({ email: emailB, password: passwordB }));
  await deviceB.rpc("create_business", { p_name: "Sync Negocio B" });

  const key = randomUUID();
  const createdAt = Date.now();
  const expiresAt = new Date(createdAt + 300_000).toISOString();
  const requestId = data(await admin.rpc("create_local_pay_request", {
    p_business: businessA,
    p_actor: actorA,
    p_key: key,
    p_items: [{ concept: "Reparación sincronizada", unit_price: "240.50", quantity: "1" }],
    p_client: null,
    p_debt: null,
    p_debt_amount: null,
    p_notes: null,
    p_reference: "SYNC-" + key.slice(0, 8).toUpperCase(),
    p_provider_key: "local-fixture",
    p_external: key,
    p_recipient: "cuenta-ficticia-vark",
    p_expires: expiresAt,
    p_channel: "qr",
    p_concept: "Reparación sincronizada",
    p_phone_last_four: null,
    p_phone_fingerprint: null,
  }));

  const fakeRenderer = async (req) => "qr:" + localQrText(req.id);
  const [snap1, snap2] = await Promise.all([
    queryActivePaymentSnapshot(device1, businessA, true, createdAt + 1000, fakeRenderer),
    queryActivePaymentSnapshot(device2, businessA, true, createdAt + 1000, fakeRenderer),
  ]);

  assert.equal(snap1.error, false);
  assert.equal(snap2.error, false);
  assert.equal(snap1.fingerprint, snap2.fingerprint);
  assert.equal(snap2.items.length, 1);
  assert.equal(snap2.items[0].request.id, requestId);
  assert.equal(snap2.items[0].displayState, "pending");
  assert.equal(snap2.items[0].qrImage, "qr:" + localQrText(requestId));

  // Segundo negocio y sesión anónima quedan aislados por RLS.
  const otherSnap = await queryActivePaymentSnapshot(deviceB, businessA, true, createdAt + 1000, fakeRenderer);
  assert.equal(otherSnap.error, false);
  assert.equal(otherSnap.items.length, 0);
  const anonSnap = await queryActivePaymentSnapshot(anon, businessA, true, createdAt + 1000, fakeRenderer);
  assert.equal(anonSnap.error, true);
  assert.equal(anonSnap.items.length, 0);

  // Vencimiento oculta el QR pero conserva el estado visible para ambos dispositivos.
  const expiredSnap = await queryActivePaymentSnapshot(device2, businessA, true, createdAt + 305_000, fakeRenderer);
  assert.equal(expiredSnap.items.length, 1);
  assert.equal(expiredSnap.items[0].displayState, "expired");
  assert.equal(expiredSnap.items[0].qrImage, null);

  // Al confirmar con Verify cambia la huella digital de sincronización y se actualiza el estado.
  assert.equal(data(await admin.rpc("ingest_verify_local", {
    p_request: requestId,
    p_delivery: "sync-delivery-" + randomUUID(),
    p_transaction: randomUUID(),
  })), "confirmed");

  const confirmedSnap = await queryActivePaymentSnapshot(device2, businessA, true, createdAt + 2000, fakeRenderer);
  assert.notEqual(confirmedSnap.fingerprint, snap1.fingerprint);
  assert.equal(confirmedSnap.items[0].displayState, "confirmed");
  assert.equal(confirmedSnap.items[0].qrImage, null);

  // Solicitud vencida o antigua en "processing" (caso referencia [referencia reservada]) no debe aparecer en cobros activos
  // tras vencer su margen operativo, pero permanece intacta en el historial de payment_requests.
  const staleKey = randomUUID();
  const staleArgs = {
    p_business: businessA,
    p_actor: actorA,
    p_key: staleKey,
    p_items: [{ concept: "Prueba antigua", unit_price: "0.01", quantity: "1" }],
    p_client: null,
    p_debt: null,
    p_debt_amount: null,
    p_notes: null,
    p_reference: "LOCAL-STALE-" + staleKey.slice(0, 6),
    p_provider_key: "local-fixture",
    p_external: staleKey,
    p_recipient: "cuenta-ficticia-vark",
    p_expires: new Date(createdAt + 60_000).toISOString(),
    p_channel: "qr",
    p_concept: "Prueba antigua",
    p_phone_last_four: null,
    p_phone_fingerprint: null,
  };
  const [r1, r2] = await Promise.all([
    admin.rpc("create_local_pay_request", staleArgs),
    admin.rpc("create_local_pay_request", staleArgs),
  ]);
  const staleReqId = data(r1);
  assert.equal(staleReqId, data(r2), "idempotencia por p_key no duplica solicitudes ni QR");
  const afterStaleHistory = data(await device1.from("payment_requests").select("id,state").eq("id", staleReqId).single());
  assert.equal(afterStaleHistory.id, staleReqId);
  // Al pasar el vencimiento + margen (2h después), nunca aparece en cobros activos ni muestra QR, pero sigue en historial.
  const activeOnlySnap = await queryActivePaymentSnapshot(device1, businessA, true, createdAt + 120 * 60_000, fakeRenderer);
  assert.equal(activeOnlySnap.items.some(item => item.request.id === staleReqId), false);
});

test("buildCoDiFormDataFromDraft y VarkConfirm omiten Listo para CoDi y recuperan errores sin duplicar", async () => {
  const offerId = randomUUID();
  const debtId = randomUUID();
  const simpleForm = buildCoDiFormDataFromDraft(offerId, {
    amount: "180.00",
    concept: "Cambio de chapa · rápido",
    method: "codi",
  });
  assert.equal(simpleForm.get("request"), offerId);
  assert.equal(simpleForm.get("pay_channel"), "qr");
  assert.equal(simpleForm.get("pay_concept"), "Cambio de chapa rapido");
  assert.deepEqual(JSON.parse(String(simpleForm.get("items"))), [{ concept: "Cambio de chapa · rápido", unit_price: "180.00", quantity: "1" }]);

  const debtOnlyForm = buildCoDiFormDataFromDraft(offerId, {
    customer: randomUUID(),
    debt: debtId,
    allocation: "200.00",
    amount: "200.00",
    concept: "Adeudo anterior",
    method: "codi",
    debtOnly: "true",
  });
  assert.equal(debtOnlyForm.get("items"), "[]");
  assert.equal(debtOnlyForm.get("debt"), debtId);
  assert.equal(debtOnlyForm.get("debt_amount"), "200.00");
  assert.equal(parsePayPresentation(debtOnlyForm).data.channel, "qr");

  const code = ts.transpileModule(readFileSync(new URL("../../components/confirm/vark-confirm.tsx", import.meta.url), "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  function renderConfirm(propsPatch) {
    let seq = 0;
    const jsx = (type, props) => ({ type, props });
    const dependencies = {
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "next/link": ({ href, onClick, children }) => ({ type: "a", props: { href, onClick, children } }),
      react: {
        useEffect() {},
        useId: () => "id-" + (++seq),
        useRef: current => ({ current }),
        useState: initial => [initial, () => {}],
        useSyncExternalStore: (_sub, get) => get(),
      },
      "@/components/motion/feedback": { MotionSpinner: () => ({ type: "spinner", props: {} }) },
      "@/components/ui/status-badge": { StatusBadge: ({ children }) => ({ type: "badge", props: { children } }) },
      "@/lib/ai/confirm": { canAuthorize, confirmWarnings, countdown, operationLabel, secondsLeft },
      "@/lib/domain/debts/rules": { mxn: val => "$" + val + " MXN" },
      "@/lib/domain/agreements/rules": { dateLabel: val => val },
      "./authorize-control": { AuthorizeControl: () => ({ type: "slider", props: {} }) },
      "./confirmation-cue": { playConfirmationCue() {} },
      "@/components/resilience/recovery": { RecoveryNotice: () => null, useOperationRecovery: () => ({ waiting: false }) },
      "@/components/resilience/workspace-resilience": { useWorkspaceConnection: () => ({ canSend: true, business: "fixture" }) },
      "@/lib/resilience/connection": { canSendNow: Boolean },
    };
    const exports = {};
    runInNewContext(code, { exports, require: name => dependencies[name], Date, Math });
    const tree = exports.VarkConfirm({
      offer: {
        id: offerId,
        digest: "a".repeat(64),
        risk: "high",
        kind: "checkout",
        title: "Preparar solicitud CoDi",
        concept: "Afinación",
        amount: "240.00",
        method: "CoDi · borrador",
        expiresAt: new Date(Date.now() + 300_000).toISOString(),
      },
      business: "Taller Prueba",
      pending: false,
      onAuthorize() {},
      onCorrect() {},
      onCancel() {},
      onClose() {},
      ...propsPatch,
    });
    const texts = [];
    const collect = node => {
      if (typeof node === "string") texts.push(node);
      else if (Array.isArray(node)) node.forEach(collect);
      else if (node && typeof node === "object" && node.props) collect(node.props.children);
    };
    collect(tree);
    return texts.join(" | ");
  }

  const codiRedirectText = renderConfirm({
    result: { message: "Solicitud CoDi confirmada.", redirectTo: "/app/cobros?pago=" + randomUUID() },
  });
  assert.match(codiRedirectText, /Abriendo código QR CoDi/);
  assert.equal(codiRedirectText.includes("Listo"), false);

  const nonCodiDoneText = renderConfirm({
    offer: {
      id: offerId,
      digest: "a".repeat(64),
      risk: "medium",
      kind: "customer",
      title: "Registrar cliente",
      concept: "Alta",
      method: "Sin pago",
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    },
    result: { message: "Cliente registrado." },
  });
  assert.match(nonCodiDoneText, /Listo/);

  const errorRecoveryText = renderConfirm({
    result: { error: true, message: "No se pudo generar el QR CoDi.", link: { href: "/app/cobros", label: "Abrir borrador" } },
  });
  assert.match(errorRecoveryText, /Reintentar/);
  assert.match(errorRecoveryText, /Cancelar/);
  assert.match(errorRecoveryText, /Corregir/);
});
