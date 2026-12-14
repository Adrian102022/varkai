import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";

const configuredUrl = process.env.VARK_TEST_SUPABASE_URL ?? "http://127.0.0.1:54321";
const publishableKey = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;

assert.ok(URL.canParse(configuredUrl), "La URL de prueba tiene que ser válida");
const endpoint = new URL(configuredUrl);
assert.ok(endpoint.protocol === "http:" && endpoint.hostname === "127.0.0.1" && endpoint.href === `${endpoint.origin}/`,
  "La prueba requiere una URL base HTTP en 127.0.0.1");
assert.ok(publishableKey?.startsWith("sb_publishable_"), "Falta la Publishable Key del stack local");

function localFetch(input, options = {}) {
  const url = new URL(input instanceof Request ? input.url : input);
  assert.equal(url.origin, endpoint.origin, "La prueba solo hace peticiones a su stack local");
  return fetch(input, { ...options, redirect: "error", signal: options.signal ?? AbortSignal.timeout(15_000) });
}

function localClient() {
  return createClient(endpoint.origin, publishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    global: { fetch: localFetch },
  });
}

function dataFrom(result, label) {
  if (result.error) throw new Error(`${label} falló (${result.status ?? result.error.status ?? "HTTP desconocido"}, ${result.error.code ?? "sin código"})`);
  return result.data;
}

function expectPermissionDenied(result, label) {
  assert.ok(result.error?.code === "42501" && [401, 403].includes(result.status),
    `${label} debe ser denegado por PostgreSQL (HTTP ${result.status}, ${result.error?.code ?? "sin código"})`);
}

async function confirmInMailpit(client, email) {
  const mailpitUrl = new URL(process.env.VARK_TEST_MAILPIT_URL ?? "http://127.0.0.1:54324");
  assert.ok(mailpitUrl.protocol === "http:" && mailpitUrl.hostname === "127.0.0.1" &&
    mailpitUrl.href === mailpitUrl.origin + "/", "Mailpit debe apuntar a una URL base HTTP local");
  const mailpit = mailpitUrl.origin;
  const search = new URL("/api/v1/search", mailpit);
  search.searchParams.set("query", `to:${email}`);
  const options = { redirect: "error", signal: AbortSignal.timeout(12_000) };
  const deadline = Date.now() + 10_000;

  while (Date.now() < deadline) {
    const response = await fetch(search, options);
    assert.equal(response.status, 200, "Mailpit local debe responder");
    const { messages } = await response.json();
    const message = messages.find(({ To }) => To.some(({ Address }) => Address === email));
    if (message) {
      const detail = await fetch(`${mailpit}/api/v1/message/${encodeURIComponent(message.ID)}`, options);
      assert.equal(detail.status, 200, "Mailpit debe devolver el correo de confirmación");
      const { HTML } = await detail.json();
      const link = [...HTML.matchAll(/href="([^"]+)"/g)]
        .map(([, href]) => new URL(href.replaceAll("&amp;", "&")))
        .find(({ pathname, searchParams }) => pathname === "/auth/confirm" && searchParams.has("token_hash"));
      assert.ok(link, "La plantilla local debe incluir el enlace de confirmación");
      dataFrom(await client.auth.verifyOtp({ type: "email", token_hash: link.searchParams.get("token_hash") }), "Confirmación de correo");
      return;
    }
    await delay(250);
  }

  throw new Error("El correo de confirmación no llegó a Mailpit");
}

async function registerAndSignIn(label, runId) {
  const client = localClient();
  const credentials = {
    email: `vark-qa-${runId}-${label.toLowerCase()}@example.com`,
    password: `${randomUUID()}!A9`,
  };
  const { user: registered, session: signupSession } = dataFrom(await client.auth.signUp({ ...credentials, options: { data: { legal_terms_version: "2026-12-13.1", legal_privacy_version: "2026-12-13.1" } } }), `Registro de ${label}`);
  if (!signupSession) await confirmInMailpit(client, credentials.email);
  const { user, session } = dataFrom(await client.auth.signInWithPassword(credentials), `Inicio de sesión de ${label}`);
  assert.ok(session?.access_token.split(".").length === 3, `Auth debe devolver un JWT para ${label}`);
  const { user: verified } = dataFrom(await client.auth.getUser(session.access_token), `Verificación de JWT de ${label}`);
  assert.ok(user?.id && user.id === registered?.id && user.id === verified?.id, `Auth debe verificar la identidad de ${label}`);
  return { client, userId: user.id, label };
}

async function createBusiness({ client, userId, label }, onboarding = false) {
  const profileName = `Prueba local ${label}`;
  dataFrom(await client.from("profiles").insert({ id: userId, full_name: profileName }), `Alta del perfil ${label}`);

  const name = `Negocio de prueba ${label}`;
  const create = () => client.rpc("create_business", { p_name: `  ${name}  ` });
  const createFirst = () => create().setHeader("x-vark-onboarding", "first-business");
  let created;
  if (onboarding) {
    const responses = await Promise.all([createFirst(), createFirst()]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
    assert.equal(responses.find(({ status }) => status === 409)?.error?.code, "PT409");
    created = responses.find(({ status }) => status === 200);
    assert.equal((await createFirst()).status, 409, "Un reintento posterior tampoco puede repetir el alta inicial");
    console.log("OK alta inicial: una creación de dos solicitudes simultáneas y bloqueo del reintento");
  } else {
    created = await create();
  }
  const createdId = dataFrom(created, `Alta del negocio ${label}`);
  assert.match(createdId, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  const businesses = dataFrom(await client.from("businesses").select("id,name,created_by,owner_membership_id"), `Negocios visibles de ${label}`);
  const memberships = dataFrom(await client.from("business_members").select("id,business_id,user_id,role"), `Membresías visibles de ${label}`);
  const profiles = dataFrom(await client.from("profiles").select("id,full_name"), `Perfiles visibles de ${label}`);
  assert.equal(businesses.length, 1);
  assert.deepEqual(businesses[0], { id: createdId, name, created_by: userId, owner_membership_id: memberships[0]?.id });
  assert.deepEqual(memberships, [{ id: businesses[0].owner_membership_id, business_id: createdId, user_id: userId, role: "owner" }]);
  assert.deepEqual(profiles, [{ id: userId, full_name: profileName }]);
  return businesses[0];
}

async function verifyIsolation(a, b, businessA, businessB) {
  const privateRows = [
    ["businesses", businessB.id],
    ["business_members", businessB.owner_membership_id],
    ["profiles", b.userId],
  ];
  for (const [table, id] of privateRows) {
    assert.deepEqual(dataFrom(await a.client.from(table).select("id").eq("id", id), `Lectura cruzada de ${table}`), []);
  }

  assert.deepEqual(dataFrom(await a.client.from("businesses").update({ name: "Cambio ajeno" }).eq("id", businessB.id).select("id"), "Actualización cruzada del negocio"), []);
  assert.deepEqual(dataFrom(await a.client.from("profiles").update({ full_name: "Cambio ajeno" }).eq("id", b.userId).select("id"), "Actualización cruzada del perfil"), []);
  assert.equal(dataFrom(await b.client.from("businesses").select("name").eq("id", businessB.id).single(), "Nombre conservado de B").name, businessB.name);
  assert.equal(dataFrom(await b.client.from("profiles").select("full_name").eq("id", b.userId).single(), "Perfil conservado de B").full_name, `Prueba local ${b.label}`);

  const newName = `${businessA.name} actualizado`;
  assert.equal(dataFrom(await a.client.from("businesses").update({ name: newName }).eq("id", businessA.id).select("name").single(), "Actualización permitida al owner").name, newName);
  expectPermissionDenied(await a.client.from("businesses").update({ owner_membership_id: businessB.owner_membership_id }).eq("id", businessA.id), "Cambio de la referencia de owner");
  console.log("OK aislamiento RLS: las lecturas y escrituras cruzadas no alcanzaron las filas de B");
}

async function verifyRoles(a, b, businessA, businessB) {
  expectPermissionDenied(await a.client.from("business_members").insert({ business_id: businessB.id, user_id: a.userId, role: "owner" }), "Alta directa como owner en otro negocio");
  expectPermissionDenied(await a.client.from("business_members").insert({ business_id: businessA.id, user_id: b.userId, role: "admin" }), "Alta directa de un admin");
  expectPermissionDenied(await a.client.from("business_members").update({ role: "admin" }).eq("id", businessA.owner_membership_id), "Cambio directo de rol");
  expectPermissionDenied(await a.client.from("business_members").delete().eq("id", businessA.owner_membership_id), "Baja directa de la última membresía owner");

  for (const extra of [{ p_role: "admin" }, { p_user_id: b.userId }]) {
    const response = await a.client.rpc("create_business", { p_name: "Alta con parámetro externo", ...extra });
    assert.ok(response.status === 404 && response.error?.code === "PGRST202",
      `La RPC debe rechazar los parámetros de identidad y rol (HTTP ${response.status}, ${response.error?.code ?? "sin código"})`);
  }

  const visitor = localClient();
  expectPermissionDenied(await visitor.from("businesses").select("id"), "Lectura anónima");
  expectPermissionDenied(await visitor.rpc("create_business", { p_name: "Negocio anónimo" }), "Alta anónima");
  console.log("OK permisos: la API bloqueó alta y cambio de roles, baja del owner y acceso anónimo");
}

async function verifyCustomers(a, b, businessA, businessB) {
  const name = "Cliente de prueba";
  const aFirst = dataFrom(await a.client.from("customers").insert({
    name, business_id: businessA.id,
  }).select("id,contact").single(), "Cliente A sin contacto");
  const aSecond = dataFrom(await a.client.from("customers").insert({
    name, business_id: businessA.id, contact: "555 010 0123",
  }).select("id").single(), "Cliente A con nombre duplicado");
  const bFirst = dataFrom(await b.client.from("customers").insert({
    name, business_id: businessB.id, contact: "Contacto B",
  }).select("id").single(), "Cliente B");

  assert.equal(aFirst.contact, null);
  assert.notEqual(aFirst.id, aSecond.id);
  const rowsA = dataFrom(await a.client.from("customers").select("id").eq("name", name), "Clientes propios de A");
  assert.deepEqual(new Set(rowsA.map(({ id }) => id)), new Set([aFirst.id, aSecond.id]));
  assert.deepEqual(dataFrom(await b.client.from("customers").select("id"), "Clientes propios de B"), [bFirst]);
  assert.deepEqual(dataFrom(await a.client.from("customers").select("id").eq("id", bFirst.id), "Lectura ajena por UUID"), []);
  assert.deepEqual(dataFrom(await a.client.from("customers").update({ contact: "Cambio ajeno" }).eq("id", bFirst.id).select("id"), "Edición ajena por UUID"), []);
  assert.deepEqual(dataFrom(await a.client.from("customers").delete().eq("id", bFirst.id).select("id"), "Baja ajena por UUID"), []);
  assert.deepEqual(dataFrom(await b.client.from("customers").select("id").eq("id", aSecond.id), "Lectura inversa por UUID"), []);
  assert.deepEqual(dataFrom(await b.client.from("customers").update({ name: "Cambio inverso" }).eq("id", aSecond.id).select("id"), "Edición inversa por UUID"), []);
  assert.deepEqual(dataFrom(await b.client.from("customers").delete().eq("id", aSecond.id).select("id"), "Baja inversa por UUID"), []);
  assert.deepEqual(dataFrom(await b.client.from("customers").select("contact").eq("id", bFirst.id).single(), "Ficha B conservada"), { contact: "Contacto B" });
  expectPermissionDenied(await a.client.from("customers").update({ business_id: businessB.id }).eq("id", aSecond.id), "Traslado de ficha a otro negocio");
  expectPermissionDenied(await a.client.from("customers").insert({ business_id: businessB.id, name }), "Alta de cliente en negocio ajeno");
  const visitor = localClient();
  expectPermissionDenied(await visitor.from("customers").select("id"), "Lectura de clientes sin JWT");
  expectPermissionDenied(await visitor.from("customers").insert({ business_id: businessA.id, name }), "Alta sin JWT");
  expectPermissionDenied(await visitor.from("customers").update({ name }).eq("id", aSecond.id), "Edición sin JWT");
  expectPermissionDenied(await visitor.from("customers").delete().eq("id", aSecond.id), "Baja sin JWT");
  assert.equal((await a.client.from("customers").insert({ business_id: businessA.id, name: " \t " })).error?.code, "23514");
  assert.deepEqual(dataFrom(await a.client.from("customers").delete().eq("id", aFirst.id).select("id"), "Baja propia sin dependencias"), [{ id: aFirst.id }]);
  console.log("OK clientes: altas A/B, contacto opcional, duplicados, baja propia y aislamiento por UUID con JWT reales");
  return { a: aSecond.id, b: bFirst.id };
}

async function verifyDebts(a, b, businessA, businessB, clients) {
  const draft = {
    business_id: businessA.id, client_id: clients.a, concept: "Reparación de prueba",
    original_amount: "2000.00", due_date: "2099-01-01",
  };
  const insert = (client, data) => client.from("debts").insert(data).select("id").single();
  const aDebt = dataFrom(await insert(a.client, draft), "Adeudo de A");
  const bDebt = dataFrom(await insert(b.client, {
    ...draft, business_id: businessB.id, client_id: clients.b, due_date: "2000-01-01",
  }), "Adeudo de B");
  for (const amount of ["0", "-1", "12.001"]) {
    assert.equal((await insert(a.client, { ...draft, original_amount: amount })).error?.code, "23514");
  }
  expectPermissionDenied(await insert(a.client, { ...draft, client_id: clients.b }), "Adeudo de cliente ajeno");
  expectPermissionDenied(await insert(b.client, draft), "Alta en negocio ajeno");
  expectPermissionDenied(await a.client.from("customers").update({ business_id: businessB.id }).eq("id", clients.a), "Traslado del cliente con adeudos");

  const payment = (client, business, debt, amount, key = randomUUID()) => client.rpc("register_debt_payment", {
    p_business_id: business, p_debt_id: debt, p_amount: amount, p_request_id: key, p_method: "efectivo",
  });
  const byState = (client, status, customer) => client.from("debt_balances").select("id")
    .eq("status", status).eq("client_id", customer).ilike("concept", "%reparación%");
  assert.deepEqual(dataFrom(await byState(a.client, "pendiente", clients.a), "Buscar y filtrar A"), [aDebt]);
  assert.deepEqual(dataFrom(await byState(b.client, "vencido", clients.b), "Vencidos de B"), [bDebt]);

  const retryId = randomUUID();
  const duplicate = await Promise.all([
    payment(a.client, businessA.id, aDebt.id, "500.00", retryId),
    payment(a.client, businessA.id, aDebt.id, "500.00", retryId),
  ]);
  assert.deepEqual(duplicate.map((result) => dataFrom(result, "Abono idempotente")), [retryId, retryId]);
  dataFrom(await payment(a.client, businessA.id, aDebt.id, "300"), "Segundo abono");
  dataFrom(await payment(a.client, businessA.id, aDebt.id, "200"), "Tercer abono");
  assert.deepEqual(dataFrom(await byState(a.client, "parcial", clients.a), "Estado parcial"), [aDebt]);
  const balances = () => a.client.from("debt_balances")
    .select("original_amount::text,total_paid::text,pending_amount::text,status").eq("id", aDebt.id).single();
  const before = dataFrom(await balances(), "Saldo calculado");
  assert.equal(before.original_amount, "2000.00");
  assert.match(before.total_paid, /^1000(?:\.0+)?$/);
  assert.match(before.pending_amount, /^1000(?:\.0+)?$/);
  assert.equal(before.status, "parcial");
  const overview = dataFrom(await a.client.rpc("debt_overview", {
    p_business_id: businessA.id, p_client_id: clients.a,
  }).single(), "Indicadores de A");
  assert.equal(overview.pending_count, 1);
  assert.equal(overview.overdue_count, 0);
  assert.match(overview.total_pending, /^1000(?:\.0+)?$/);
  const rejected = await payment(a.client, businessA.id, aDebt.id, "1000.01");
  assert.equal(rejected.status, 409);
  assert.deepEqual(dataFrom(await balances(), "Saldo tras rechazo"), before);
  assert.equal((await payment(a.client, businessA.id, aDebt.id, "0")).error?.code, "22023");
  assert.equal((await payment(a.client, businessA.id, aDebt.id, "-1")).error?.code, "22023");

  const simultaneous = await Promise.all([
    payment(a.client, businessA.id, aDebt.id, "1000"),
    payment(a.client, businessA.id, aDebt.id, "1000"),
  ]);
  assert.deepEqual(simultaneous.map(({ status }) => status).sort(), [200, 409]);
  const final = dataFrom(await balances(), "Saldo liquidado");
  assert.match(final.pending_amount, /^0(?:\.0+)?$/);
  assert.equal(final.status, "pagado");
  assert.equal((await payment(a.client, businessA.id, aDebt.id, "0.01")).status, 409);
  const history = dataFrom(await a.client.from("debt_payments").select("id").eq("debt_id", aDebt.id), "Historial A");
  assert.equal(history.length, 4);

  for (const [actor, mine, foreignBusiness, foreignDebt] of [[a, businessA, businessB, bDebt], [b, businessB, businessA, aDebt]]) {
    for (const table of ["debts", "debt_balances"]) {
      assert.deepEqual(dataFrom(await actor.client.from(table).select("id").eq("id", foreignDebt.id), "Lectura de adeudo ajeno"), []);
    }
    assert.deepEqual(dataFrom(await actor.client.from("debt_payments").select("id").eq("debt_id", foreignDebt.id), "Historial ajeno"), []);
    expectPermissionDenied(await payment(actor.client, foreignBusiness.id, foreignDebt.id, "1"), "Abono contra negocio ajeno");
    expectPermissionDenied(await payment(actor.client, mine.id, foreignDebt.id, "1"), "Abono mezclando negocio y adeudo");
    expectPermissionDenied(await actor.client.from("debts").update({ concept: "Cambio ajeno" }).eq("id", foreignDebt.id), "Edición ajena");
  }
  expectPermissionDenied(await a.client.from("debts").update({ original_amount: "2010" }).eq("id", aDebt.id), "Edición del importe histórico");
  expectPermissionDenied(await a.client.from("debts").update({ business_id: businessB.id }).eq("id", aDebt.id), "Traslado de adeudo");
  expectPermissionDenied(await a.client.from("debts").delete().eq("id", aDebt.id), "Baja de adeudo");
  expectPermissionDenied(await a.client.from("debt_payments").insert({ id: randomUUID(), amount: "5" }), "Abono directo");
  expectPermissionDenied(await a.client.from("debt_payments").update({ amount: "5" }).eq("id", retryId), "Cambiar importe de un abono");
  expectPermissionDenied(await a.client.from("debt_payments").delete().eq("id", retryId), "Borrar abono");
  assert.equal((await a.client.from("customers").delete().eq("id", clients.a)).error?.code, "23503");
  const visitor = localClient();
  expectPermissionDenied(await visitor.from("debt_balances").select("id"), "Lectura de adeudos sin sesión");
  expectPermissionDenied(await visitor.from("debt_payments").select("id"), "Historial sin sesión");
  expectPermissionDenied(await insert(visitor, draft), "Alta sin sesión");
  expectPermissionDenied(await payment(visitor, businessA.id, aDebt.id, "1"), "Abono sin sesión");
  console.log("OK adeudos: filtros, importes exactos, abonos atómicos y concurrentes, historial inmutable y aislamiento A/B");
}

async function verifyCheckout(a, b, businessA, businessB, customers) {
  const create = (actor, args) => actor.client.rpc("create_checkout", args);
  const cash = {
    p_business_id: businessA.id,
    p_request_id: randomUUID(),
    p_modality: "cash",
    p_items: [
      { concept: "Refresco de prueba", unit_price: "0.10", quantity: "2" },
      { concept: "Instalación de prueba", unit_price: "0.20", quantity: "1" },
    ],
    p_client_id: null, p_notes: null, p_due_date: null, p_received_amount: "1",
  };
  const retries = await Promise.all([create(a, cash), create(a, cash)]);
  const cashId = dataFrom(retries[0], "Efectivo con varios conceptos");
  assert.equal(dataFrom(retries[1], "Reintento concurrente"), cashId);
  assert.equal((await create(a, { ...cash, p_received_amount: "2" })).error?.code, "PT409");
  assert.equal(dataFrom(await create(a, { ...cash, p_received_amount: "1.00" }), "Reintento equivalente"), cashId);

  const credit = {
    ...cash, p_modality: "credit", p_request_id: randomUUID(),
    p_items: [{ concept: "Reparación de prueba", unit_price: "450", quantity: "1" }],
    p_client_id: customers.a, p_due_date: "2099-01-01", p_received_amount: null,
  };
  const creditResults = await Promise.all([create(a, credit), create(a, credit)]);
  const creditId = dataFrom(creditResults[0], "Fiado de servicio");
  assert.equal(dataFrom(creditResults[1], "Reintento concurrente de fiado"), creditId);

  const operations = dataFrom(await a.client.from("checkout_operations")
    .select("id,client_id,debt_id,modality,total_amount::text").eq("business_id", businessA.id), "Historial propio");
  assert.equal(operations.length, 2);
  assert.deepEqual(operations.find(({ id }) => id === cashId),
    { id: cashId, client_id: null, debt_id: null, modality: "cash", total_amount: "0.40" });
  const creditRow = operations.find(({ id }) => id === creditId);
  assert.equal(creditRow.client_id, customers.a);
  const debt = dataFrom(await a.client.from("debt_balances").select("original_amount::text,pending_amount::text,total_paid::text")
    .eq("id", creditRow.debt_id).single(), "Saldo generado por fiado");
  assert.equal(Number(debt.original_amount), 450);
  assert.equal(Number(debt.pending_amount), 450);
  assert.equal(Number(debt.total_paid), 0);
  const receipts = dataFrom(await a.client.from("checkout_payments")
    .select("operation_id,amount::text,received_amount::text,change_amount::text,verification")
    .eq("business_id", businessA.id), "Recepción manual");
  assert.deepEqual(receipts, [{ operation_id: cashId, amount: "0.40", received_amount: "1.00", change_amount: "0.60", verification: "manual" }]);
  assert.equal(dataFrom(await a.client.from("checkout_items").select("position").eq("operation_id", cashId),
    "Conceptos que integran el efectivo").length, 2);
  assert.equal(dataFrom(await a.client.from("debt_payments").select("id").eq("debt_id", creditRow.debt_id),
    "Fiado sin abonos").length, 0);

  for (const patch of [
    { p_items: [] },
    { p_items: [{ concept: "Inválido", unit_price: "0", quantity: "1" }] },
    { p_items: [{ concept: "Inválido", unit_price: "0.001", quantity: "1" }] },
    { p_items: [{ concept: "Inválido", unit_price: "1", quantity: "1.5" }] },
    { p_items: [{ concept: "Desborde", unit_price: "999999999999.99", quantity: "2" }] },
    { p_received_amount: "0.39" },
    { p_modality: "credit", p_received_amount: null },
    { p_modality: "codi", p_received_amount: null },
  ]) {
    assert.equal((await create(a, { ...cash, p_request_id: randomUUID(), ...patch })).error?.code, "22023");
  }
  expectPermissionDenied(await create(a, { ...credit, p_request_id: randomUUID(), p_client_id: customers.b }), "Fiado con cliente ajeno");
  expectPermissionDenied(await create(b, { ...cash, p_request_id: randomUUID() }), "Cobro en negocio ajeno");
  const otherId = dataFrom(await create(b, {
    ...cash, p_business_id: businessB.id, p_request_id: randomUUID(), p_received_amount: "50",
    p_items: [{ concept: "Producto de B", unit_price: "25", quantity: "2" }],
  }), "Producto de negocio B");
  for (const [actor, externalId] of [[a, otherId], [b, cashId]]) {
    for (const [table, key] of [["checkout_operations", "id"], ["checkout_items", "operation_id"], ["checkout_payments", "operation_id"]]) {
      assert.deepEqual(dataFrom(await actor.client.from(table).select(key).eq(key, externalId), "Lectura de operación ajena"), []);
    }
  }
  expectPermissionDenied(await a.client.from("checkout_payments").update({ verification: "verified" }).eq("operation_id", cashId), "Falsificar una confirmación");
  expectPermissionDenied(await a.client.from("checkout_operations").insert({ modality: "codi" }), "Crear operación directa");
  const visitor = localClient();
  const anonymous = await visitor.rpc("create_checkout", cash);
  assert.ok([401, 403, 404].includes(anonymous.status), "El RPC debe estar cerrado sin sesión");
  expectPermissionDenied(await visitor.from("checkout_payments").select("operation_id"), "Recepción sin sesión");
  const saved = dataFrom(await a.client.from("checkout_operations").select("id").eq("business_id", businessA.id), "Operaciones después de rechazos");
  assert.equal(saved.length, 2);
  console.log("OK cobros: productos y servicios, centavos y cambio, fiado sin ingresos, reintentos concurrentes, permisos y aislamiento A/B");
}

async function main() {
  const health = await localFetch(new URL("/auth/v1/health", endpoint), { headers: { apikey: publishableKey } });
  assert.equal(health.status, 200, "Auth local debe responder en el gateway");

  const runId = randomUUID().slice(0, 8);
  const a = await registerAndSignIn("A", runId);
  const b = await registerAndSignIn("B", runId);
  assert.notEqual(a.userId, b.userId);
  console.log(`OK registro, login y JWT verificados contra Auth local para A y B (prueba ${runId})`);

  const businessA = await createBusiness(a, true);
  const businessB = await createBusiness(b);
  console.log("OK PostgREST: perfiles propios y negocio con primer owner para A y B");
  await verifyIsolation(a, b, businessA, businessB);
  await verifyRoles(a, b, businessA, businessB);
  const customers = await verifyCustomers(a, b, businessA, businessB);
  await verifyDebts(a, b, businessA, businessB, customers);
  await verifyCheckout(a, b, businessA, businessB, customers);
}

await main();
