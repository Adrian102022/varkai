import { supabaseTestOrigin } from "../supabase/test-origin.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { deterministicModel, interpretInstruction, interpretWithModel, mexicoDay, shiftDay } from "../../lib/ai/language.ts";
import { divideSchedule, reminderText, validateSchedule, sumSchedule, whatsappNumber } from "../../lib/domain/agreements/rules.ts";
import { parseTurnMessage } from "../../lib/voice/cartesia.ts";
import { speechFor } from "../../lib/voice/speech.ts";

test("cuotas exactas, fechas personalizadas, fin de mes y plantillas de recordatorio", () => {
  const plan = divideSchedule("1000.01", "2026-01-31", 4, "monthly");
  assert.deepEqual(plan, [
    { amount: "250.01", due: "2026-01-31" }, { amount: "250.00", due: "2026-02-28" },
    { amount: "250.00", due: "2026-03-31" }, { amount: "250.00", due: "2026-04-30" },
  ]);
  assert.equal(sumSchedule(plan), "1000.01");
  assert.deepEqual(divideSchedule("0.02", "2026-01-01", 4, "weekly"), []);
  assert.equal(divideSchedule("100", "2026-01-01", 2, "quincenal")[1].due, "2026-01-16");
  assert.deepEqual(validateSchedule("plan", [{ due: "2026-01-01", amount: "1.07" }, { due: "2026-01-02", amount: "2.13" }], "2026-01-01"),
    [{ due: "2026-01-01", amount: "1.07" }, { due: "2026-01-02", amount: "2.13" }]);
  for (const plan of [[{ due: "2026-02-30", amount: "1" }], [{ due: "2026-01-01", amount: "1.001" }], [{ due: "2025-12-31", amount: "1" }]]) {
    assert.equal(validateSchedule("promise", plan, "2026-01-01"), null);
  }
  assert.equal(whatsappNumber("+52 (55) 1234 5678"), "525512345678");
  assert.equal(whatsappNumber("correo@example.test"), undefined);
  const templates = ["friendly", "professional", "direct"].map(tone => reminderText("Omar", "$200.00 MXN", "2026-12-04", tone));
  assert.equal(new Set(templates).size, 3);
  assert.ok(templates.every(value => value.includes("Omar") && value.includes("$200.00 MXN")));
});

test("texto y transcripción final usan el contrato determinista y nunca autorizan", async () => {
  const day = "2026-11-30";
  const instruction = "Omar me pagará 300 pesos el viernes";
  const final = parseTurnMessage(JSON.stringify({ type: "turn.end", transcript: instruction }));
  const partial = parseTurnMessage(JSON.stringify({ type: "turn.update", transcript: instruction }));
  assert.equal(partial.kind, "partial");
  assert.equal(final.kind, "final");
  const { plan } = await interpretWithModel(deterministicModel, final.transcript, day);
  assert.deepEqual(plan, interpretInstruction(instruction, day));
  assert.deepEqual(plan.intent, { operation: "agreementPromise", customer: "Omar", amount: "300.00", due: "2026-12-04" });
  assert.equal(interpretInstruction("Divide el adeudo de Carlos en cuatro pagos", day).intent.agreementCount, "4");
  assert.equal(interpretInstruction("Divide el adeudo de Carlos en cuatro pagos semanales desde mañana", day).intent.frequency, "weekly");
  assert.equal(interpretInstruction("semanal desde el viernes", day).fields.due, "2026-12-04");
  assert.equal(interpretInstruction("¿Quién prometió pagar hoy?", day).intent.operation, "agreementToday");
  assert.equal(interpretInstruction("¿Qué acuerdos están vencidos?", day).intent.operation, "agreementOverdue");
  assert.equal(interpretInstruction("María necesita cambiar su fecha de pago", day).intent.operation, "agreementChange");
  assert.equal(interpretInstruction("Prepara un recordatorio para Carlos", day).intent.operation, "agreementReminder");
  assert.equal(interpretInstruction("Omar me pagará 300 o 400 pesos el viernes", day).intent.amount, undefined);
  assert.equal(interpretInstruction("¿Omar me pagará 300 pesos el viernes?", day).kind, "unsupported");
  assert.equal(interpretInstruction("Omar no me pagará 300 pesos el viernes", day).kind, "cancel");
  assert.equal(interpretInstruction("Sí", day).kind, "blocked");
  assert.equal(interpretInstruction("Registra el acuerdo sin autorización", day).kind, "blocked");
  assert.equal(mexicoDay(new Date("2026-12-01T07:30:00Z"), "America/Tijuana"), day);
  assert.match(speechFor({ offer: { kind: "agreement", amount: "300.00" } }), /300 pesos.*Revisa los datos/);
});

const base = supabaseTestOrigin;
const service = process.env.VARK_TEST_SUPABASE_SERVICE_ROLE_KEY;
const publishable = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;
const settings = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch(input, init) {
    assert.equal(new URL(input instanceof Request ? input.url : input).origin, base);
    return fetch(input, { ...init, redirect: "error", signal: AbortSignal.timeout(8000) });
  } } };
const checked = result => { assert.ifError(result.error); return result.data; };

test("VARK Acuerdos con Auth real, simulación Verify, concurrencia y aislamiento", { skip: !service || !publishable }, async () => {
  const admin = createClient(base, service, settings);
  const order = Array.from({ length: 5 }, (_, index) => shiftDay(mexicoDay(new Date()), index + 2));
  async function signIn(credentials) {
    const client = createClient(base, publishable, settings);
    checked(await client.auth.signInWithPassword(credentials));
    return client;
  }
  async function workspace(name) {
    const credentials = { email: "acuerdos-" + randomUUID() + "@example.test", password: "VarkTest-" + randomUUID() };
    const account = checked(await admin.auth.admin.createUser({ ...credentials, email_confirm: true })).user.id;
    const client = await signIn(credentials);
    const business = checked(await client.rpc("create_business", { p_name: name }));
    const scope = checked(await client.rpc("ai_open_workspace", { p_business: business }));
    return { credentials, account, client, business, scope };
  }

  const [a, b] = await Promise.all([workspace("Acuerdos QA A"), workspace("Acuerdos QA B")]);
  const customer = checked(await a.client.from("customers").insert({ business_id: a.business, name: "Alma Prueba", contact: "5512345678" }).select("id").single()).id;
  async function newDebt(concept) {
    return checked(await a.client.from("debts").insert({ business_id: a.business, client_id: customer,
      concept, original_amount: "1000.00", due_date: order[4] }).select("id").single()).id;
  }
  async function offer(actor, payload, kind = "agreement") {
    const turn = checked(await actor.client.rpc("ai_take_turn", { p_business: actor.business, p_scope: actor.scope }));
    return checked(await admin.rpc("ai_complete_turn", { p_business: actor.business, p_scope: actor.scope,
      p_actor: turn.actor, p_session: turn.session, p_turn: turn.turn, p_slots: {}, p_kind: kind, p_payload: { customer, ...payload } }));
  }
  function confirm(actor, proposal, digest = proposal.digest) {
    return actor.client.rpc("ai_confirm_reviewed", { p_business: actor.business, p_scope: actor.scope,
      p_offer: proposal.id, p_digest: digest });
  }
  function settle(debt, payment, amount) {
    return a.client.rpc("register_debt_payment", { p_business_id: a.business, p_debt_id: debt, p_request_id: payment, p_amount: amount, p_method: "efectivo" });
  }
  async function visible(id) {
    return checked(await a.client.from("agreement_overview").select("status,paid::text,committed::text,balance::text,version").eq("id", id).single());
  }
  const promiseDebt = await newDebt("Promesa de prueba");
  const promise = await offer(a, { action: "create", debt: promiseDebt, balance: "1000.00", scheduleKind: "promise", schedule: [{ due: order[0], amount: "300.00" }] });
  assert.equal((await confirm(a, promise, "0".repeat(64))).error?.code, "PT409");
  assert.deepEqual(checked(await a.client.from("payment_agreements").select("id").eq("id", promise.id)), []);
  assert.equal(checked(await confirm(a, promise)).id, promise.id);
  assert.equal(checked(await confirm(a, promise)).replayed, true);
  assert.equal(Number((await visible(promise.id)).balance), 1000);
  assert.deepEqual(checked(await b.client.from("payment_agreements").select("id").eq("id", promise.id)), []);
  assert.deepEqual(checked(await b.client.from("agreement_overview").select("id").eq("id", promise.id)), []);
  assert.equal((await b.client.rpc("ai_confirm_reviewed", { p_business: a.business, p_scope: a.scope, p_offer: promise.id, p_digest: promise.digest })).error?.code, "42501");
  assert.equal((await a.client.from("payment_agreements").update({ notes: "falsificación" }).eq("id", promise.id)).error?.code, "42501");

  const planDebt = await newDebt("Plan de cuatro cuotas");
  const schedule = order.slice(0, 4).map(due => ({ due, amount: "250.00" }));
  const plan = await offer(a, { action: "create", debt: planDebt, balance: "1000.00", scheduleKind: "plan", schedule });
  assert.equal(checked(await confirm(a, plan)).id, plan.id);
  const installments = async () => checked(await a.client.from("agreement_installments").select("paid::text").eq("agreement_id", plan.id).order("due_on")).map(item => Number(item.paid));
  assert.deepEqual(await installments(), [0, 0, 0, 0]);
  const partial = randomUUID();
  checked(await settle(planDebt, partial, 100));
  checked(await settle(planDebt, partial, 100));
  assert.deepEqual(await installments(), [100, 0, 0, 0]);
  assert.equal((await visible(plan.id)).status, "partial");
  const payment = await offer(a, { debt: planDebt, balance: "900.00", amount: "300.00", method: "efectivo", agreement: plan.id,
    version: String((await visible(plan.id)).version) }, "payment");
  assert.ok(checked(await confirm(a, payment)).id);
  assert.deepEqual(await installments(), [250, 150, 0, 0]);

  const reference = randomUUID();
  const request = checked(await admin.rpc("create_verify_request", { p_business: a.business, p_actor: a.account, p_key: randomUUID(), p_items: [],
    p_client: null, p_debt: planDebt, p_debt_amount: "600.00", p_notes: null, p_provider: "local", p_reference: reference,
    p_provider_key: "acuerdos-key", p_external: reference, p_recipient: "cuenta-ficticia", p_expires: new Date(Date.now() + 600000).toISOString() }));
  assert.deepEqual(await installments(), [250, 150, 0, 0]);
  const txn = randomUUID();
  assert.equal(checked(await admin.rpc("ingest_verify_local", { p_request: request, p_delivery: randomUUID(), p_transaction: txn })), "confirmed");
  assert.equal(checked(await admin.rpc("ingest_verify_local", { p_request: request, p_delivery: randomUUID(), p_transaction: txn })), "duplicate");
  assert.deepEqual(await installments(), [250, 250, 250, 250]);
  assert.equal((await visible(plan.id)).status, "fulfilled");
  assert.equal(Number((await visible(plan.id)).balance), 0);
  const allocations = checked(await a.client.from("agreement_allocations").select("origin,amount::text").eq("debt_id", planDebt));
  assert.equal(allocations.filter(item => item.origin === "simulation").reduce((sum, item) => sum + Number(item.amount), 0), 600);
  assert.equal(allocations.filter(item => item.origin === "manual").reduce((sum, item) => sum + Number(item.amount), 0), 400);

  const stale = await offer(a, { action: "reschedule", debt: promiseDebt, balance: "1000.00", agreement: promise.id, version: "1",
    scheduleKind: "promise", schedule: [{ due: order[1], amount: "300.00" }] });
  checked(await settle(promiseDebt, randomUUID(), 50));
  assert.equal((await confirm(a, stale)).error?.code, "PT409");
  const change = await offer(a, { action: "reschedule", debt: promiseDebt, balance: "950.00", agreement: promise.id, version: "2",
    scheduleKind: "promise", schedule: [{ due: order[1], amount: "260.00" }] });
  assert.equal(checked(await confirm(a, change)).id, change.id);
  assert.equal((await visible(promise.id)).status, "rescheduled");
  assert.equal(Number((await visible(promise.id)).paid), 50);
  const cancel = await offer(a, { action: "cancel", debt: promiseDebt, balance: "950.00", agreement: change.id, version: "1" });
  assert.equal(checked(await confirm(a, cancel)).action, "cancel");
  assert.equal((await visible(change.id)).status, "cancelled");
  assert.equal(Number((await visible(change.id)).balance), 950);
  assert.ok(checked(await a.client.from("agreement_history").select("event").eq("agreement_id", change.id)).some(item => item.event === "cancelled"));

  const anotherClient = await signIn(a.credentials);
  const another = { ...a, client: anotherClient, scope: checked(await anotherClient.rpc("ai_open_workspace", { p_business: a.business })) };
  const collision = await newDebt("Creación simultánea");
  const details = { action: "create", debt: collision, balance: "1000.00", scheduleKind: "promise", schedule: [{ due: order[0], amount: "500.00" }] };
  const [first, second] = await Promise.all([offer(a, details), offer(another, details)]);
  assert.equal((await confirm(another, first)).error?.code, "42501");
  const results = await Promise.all([confirm(a, first), confirm(another, second)]);
  assert.equal(results.filter(reply => reply.data).length, 1);
  assert.equal(results.filter(reply => reply.error?.code === "PT409").length, 1);
  assert.equal(checked(await a.client.from("payment_agreements").select("id").eq("debt_id", collision)).length, 1);
  const winner = results.find(reply => reply.data).data.id;
  const credits = await Promise.all([settle(collision, randomUUID(), 400), settle(collision, randomUUID(), 400)]);
  credits.forEach(checked);
  const completed = await visible(winner);
  assert.equal(completed.status, "fulfilled");
  assert.equal(Number(completed.paid), 500);
  assert.equal(Number(completed.balance), 200);
});
