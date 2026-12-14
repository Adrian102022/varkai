import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { createClient } from "@supabase/supabase-js";
import { connectionDelay, networkHintIsSlow, serviceUnavailable } from "../../lib/resilience/connection.ts";
import { draftKey, draftLifetime, packDraft, unpackDraft } from "../../lib/resilience/drafts.ts";
import { withDeadline } from "../../lib/resilience/operation.ts";
import { supabaseTestOrigin } from "../supabase/test-origin.mjs";

test("los borradores tienen alcance de cuenta, negocio y formulario y caducan", () => {
  const key = draftKey("user", "business", "new-debt");
  for (const other of [draftKey("other", "business", "new-debt"), draftKey("user", "other", "new-debt"),
    draftKey("user", "business", "customer:new")]) assert.notEqual(other, key);
  assert.equal(draftKey("", "business", "new"), "");
  const at = 100;
  const draft = { concept: "Artículo ficticio", amount: "50.00" };
  assert.deepEqual(unpackDraft(packDraft(draft, at), at + 1), draft);
  assert.equal(unpackDraft(packDraft(draft, at), at + draftLifetime), undefined);
  assert.equal(unpackDraft("{bad", at), undefined);
  assert.equal(unpackDraft(packDraft("x".repeat(25_000), at), at), undefined);
});

test("el sondeo limita reintentos y distingue fallos de sesión de indisponibilidad", async () => {
  assert.deepEqual([0, 1, 2, 3, 15].map(failures => connectionDelay(failures, false)), [60_000, 3000, 10_000, 30_000, 30_000]);
  assert.equal(networkHintIsSlow({ effectiveType: "2g" }), true);
  assert.equal(networkHintIsSlow({ effectiveType: "4g" }), false);
  assert.equal(serviceUnavailable({ status: 401 }), false);
  assert.equal(serviceUnavailable({ status: 503 }), true);
  assert.equal(serviceUnavailable({ name: "TimeoutError" }), true);
  assert.equal(await withDeadline(Promise.resolve("respuesta"), 100), "respuesta");
  await assert.rejects(withDeadline(new Promise(() => {}), 5), /request_deadline/);
});

test("la PWA usa red para documentos y solo abre la caché para recursos públicos", async () => {
  const handlers = {};
  const cacheReads = [];
  const fetched = [];
  runInNewContext(readFileSync(new URL("../../public/vark-sw.js", import.meta.url), "utf8"), {
    self: { location: { origin: "https://vark.example" }, addEventListener: (event, handler) => { handlers[event] = handler; } },
    caches: { open: async () => ({ match: async input => { cacheReads.push(input); return "public"; } }) },
    fetch: async request => { fetched.push(request.url); throw Error("offline"); },
    URL, Set, Response,
  });
  let response;
  const request = (path, mode = "cors", method = "GET") => {
    response = undefined;
    handlers.fetch({ request: { url: "https://vark.example" + path, method, mode }, respondWith: value => { response = value; } });
    return response;
  };
  assert.equal(request("/api/recovery?solicitud=private"), undefined);
  assert.equal(request("/app/cobros?_rsc=private"), undefined);
  assert.equal(request("/app/cobros", "navigate", "POST"), undefined);
  assert.equal(await request("/app/cobros", "navigate"), "public");
  assert.deepEqual(cacheReads, ["/vark-offline.html"]);
  assert.deepEqual(fetched, ["https://vark.example/app/cobros"]);
  assert.equal(await request("/vark-192.png"), "public");
});

const service = process.env.VARK_TEST_SUPABASE_SERVICE_ROLE_KEY;
const publishable = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;
test("el recibo de recuperación solo devuelve el resultado real al usuario que lo inició", { skip: !service || !publishable }, async () => {
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(supabaseTestOrigin, service, options);
  const anon = createClient(supabaseTestOrigin, publishable, options);
  const data = result => { assert.ifError(result.error); return result.data; };
  async function workspace() {
    const email = "resilient-" + randomUUID() + "@example.test";
    const password = "Fixture-" + randomUUID();
    const actor = data(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user.id;
    const client = createClient(supabaseTestOrigin, publishable, options);
    data(await client.auth.signInWithPassword({ email, password }));
    const business = data(await client.rpc("create_business", { p_name: "Recuperación ficticia" }));
    return { client, business, actor };
  }
  const [a, b] = await Promise.all([workspace(), workspace()]);
  const cash = randomUUID();
  const lookup = (kind, request) => ({ p_business: a.business, p_kind: kind, p_request: request });
  assert.equal(data(await a.client.rpc("workspace_operation_outcome", lookup("checkout", cash))), null);
  const args = { p_business_id: a.business, p_request_id: cash, p_modality: "cash", p_client_id: null,
    p_items: [{ concept: "Producto ficticio", unit_price: "5.00", quantity: "1" }],
    p_notes: null, p_due_date: null, p_received_amount: "5.00" };
  const operation = data(await a.client.rpc("create_checkout", args));
  assert.deepEqual(data(await a.client.rpc("workspace_operation_outcome", lookup("checkout", cash))), { id: operation, state: "recorded" });
  assert.equal(data(await a.client.rpc("create_checkout", args)), operation);
  assert.equal((await b.client.rpc("workspace_operation_outcome", lookup("checkout", cash))).error?.code, "42501");
  assert.ok((await anon.rpc("workspace_operation_outcome", lookup("checkout", cash))).error);

  const customer = data(await a.client.from("customers").insert({ name: "Ficha ficticia", business_id: a.business }).select("id").single());
  const debt = data(await a.client.from("debts").insert({ business_id: a.business, client_id: customer.id,
    concept: "Adeudo ficticio", original_amount: "20.00", due_date: "2099-01-01" }).select("id").single());
  const payment = randomUUID();
  data(await a.client.rpc("register_debt_payment", { p_business_id: a.business, p_debt_id: debt.id,
    p_request_id: payment, p_amount: "5.00", p_method: "efectivo" }));
  assert.deepEqual(data(await a.client.rpc("workspace_operation_outcome", lookup("debt_payment", payment))),
    { id: payment, debt: debt.id, state: "recorded" });

  const codi = randomUUID();
  const request = data(await admin.rpc("create_local_pay_request", {
    p_business: a.business, p_actor: a.actor, p_key: codi, p_items: args.p_items, p_client: null,
    p_debt: null, p_debt_amount: null, p_notes: null, p_reference: "LOCAL-" + codi, p_provider_key: "local-fixture",
    p_external: codi, p_recipient: "cuenta-ficticia", p_expires: new Date(Date.now() + 600_000).toISOString(),
    p_channel: "qr", p_concept: "Recuperación", p_phone_last_four: null, p_phone_fingerprint: null,
  }));
  assert.deepEqual(data(await a.client.rpc("workspace_operation_outcome", lookup("codi", codi))), { id: request, state: "pending" });
  const scope = data(await a.client.rpc("ai_open_workspace", { p_business: a.business }));
  const turn = data(await a.client.rpc("ai_take_turn", { p_business: a.business, p_scope: scope }));
  const offer = data(await admin.rpc("ai_complete_turn", { p_business: a.business, p_session: turn.session,
    p_actor: a.actor, p_scope: scope, p_turn: turn.turn, p_slots: {}, p_kind: "customer",
    p_payload: { name: "Cliente ficticio" } }));
  assert.deepEqual(data(await a.client.rpc("workspace_operation_outcome", lookup("offer", offer.id))), { id: offer.id, state: "review" });
  data(await a.client.rpc("ai_confirm_reviewed", { p_business: a.business, p_scope: scope, p_offer: offer.id, p_digest: offer.digest }));
  assert.deepEqual(data(await a.client.rpc("workspace_operation_outcome", lookup("offer", offer.id))), { id: offer.id, state: "authorized" });
});
