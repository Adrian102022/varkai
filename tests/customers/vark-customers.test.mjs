import { supabaseTestOrigin } from "../supabase/test-origin.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  canManageNote, customerSegments, normalizeNote, parseDebtFilter, parseDirectoryFilter, parseDirectorySort, parseSection,
  parseTimelineCursor, timelineLabel, timelineStatus, timelineSource,
} from "../../lib/domain/customers/profile-rules.ts";

test("reglas puras: parámetros, cursor, notas y etiquetas", () => {
  assert.equal(parseSection("notas"), "notas");
  assert.equal(parseSection("<script>"), "resumen");
  assert.equal(parseDirectoryFilter("vencidos"), "vencidos");
  assert.equal(parseDirectoryFilter("riesgo"), undefined);
  assert.equal(parseDirectorySort("saldo"), "saldo");
  assert.equal(parseDirectorySort("constructor"), "nombre");
  assert.equal(parseDebtFilter("__proto__"), "activos");

  const key = "payment:" + randomUUID();
  assert.deepEqual(parseTimelineCursor("2026-12-05T20:16:07.123456+00:00", key), { at: "2026-12-05T20:16:07.123456+00:00", key });
  assert.equal(parseTimelineCursor("ayer", key), null);
  assert.equal(parseTimelineCursor("2026-12-05T20:16:07+00:00", "payment:1' or 1=1"), null);

  assert.deepEqual(normalizeNote("  Prefiere   pagar\r\n\r\n\r\nlos viernes  "), { content: "Prefiere pagar\n\nlos viernes" });
  assert.equal(normalizeNote("   ").error, "Escribe la nota.");
  assert.ok(normalizeNote("x".repeat(1001)).error);
  assert.equal(normalizeNote("ñ".repeat(1000)).error, undefined);

  assert.equal(canManageNote("staff", "a", "a"), true);
  assert.equal(canManageNote("staff", "a", "b"), false);
  assert.equal(canManageNote("admin", "a", "b"), true);

  // Una solicitud pendiente nunca se presenta como dinero recibido.
  assert.equal(timelineStatus({ kind: "payment_request", status: "pending" }), "Pendiente de pago");
  assert.equal(timelineLabel({ kind: "payment_request", status: "pending", origin: "codi" }), "Solicitud de cobro CoDi");
  assert.equal(timelineSource({ kind: "payment", origin: "verified" }), "Confirmado por VARK Verify");
  assert.equal(timelineSource({ kind: "payment", origin: "simulation" }), "Simulación local");
  assert.equal(timelineStatus({ kind: "payment", status: "reversed" }), "Revertido");
  for (const segment of Object.values(customerSegments)) assert.ok(segment.rule.length > 20);
});

const base = supabaseTestOrigin;
const service = process.env.VARK_TEST_SUPABASE_SERVICE_ROLE_KEY;
const publishable = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;
const settings = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch(input, init) {
    assert.equal(new URL(input instanceof Request ? input.url : input).origin, base);
    return fetch(input, init);
  } } };
const checked = result => { assert.ifError(result.error); return result.data; };

test("ficha 360 con Auth real: roles, aislamiento, notas y anon", { skip: !service || !publishable }, async () => {
  const admin = createClient(base, service, settings);
  async function account(prefix) {
    const credentials = { email: prefix + "-" + randomUUID() + "@example.test", password: "VarkTest-" + randomUUID() };
    const id = checked(await admin.auth.admin.createUser({ ...credentials, email_confirm: true })).user.id;
    const client = createClient(base, publishable, settings);
    checked(await client.auth.signInWithPassword(credentials));
    return { id, client, email: credentials.email };
  }
  const owner = await account("c360-owner");
  const staff = await account("c360-staff");
  const outsider = await account("c360-otro");
  const business = checked(await owner.client.rpc("create_business", { p_name: "Ficha 360 HTTP" }));
  const foreign = checked(await outsider.client.rpc("create_business", { p_name: "Otro negocio 360" }));
  // El integrante staff entra por el flujo real de invitación.
  checked(await owner.client.rpc("manage_business_team", { p_business: business, p_action: "invite", p_target: null, p_email: staff.email, p_role: "staff" }));
  const [invitation] = checked(await staff.client.rpc("list_my_business_invitations"));
  checked(await staff.client.rpc("accept_business_invitation", { p_invitation: invitation.id }));

  const customer = checked(await owner.client.from("customers").insert({ business_id: business, name: "Lucía Peña", contact: "55 9876 5432" }).select("id").single()).id;
  const debt = checked(await owner.client.from("debts").insert({ business_id: business, client_id: customer, concept: "Pedido", original_amount: "300.00", due_date: "2099-01-01" }).select("id").single()).id;
  checked(await owner.client.rpc("register_debt_payment", { p_business_id: business, p_debt_id: debt, p_request_id: randomUUID(), p_amount: 120, p_method: "efectivo" }));
  // El reintento con el mismo id es idempotente y no duplica el abono.
  const request = randomUUID();
  checked(await staff.client.rpc("register_debt_payment", { p_business_id: business, p_debt_id: debt, p_request_id: request, p_amount: 30, p_method: "efectivo" }));
  checked(await staff.client.rpc("register_debt_payment", { p_business_id: business, p_debt_id: debt, p_request_id: request, p_amount: 30, p_method: "efectivo" }));

  const profile = checked(await owner.client.rpc("customer_profile", { p_business: business, p_client: customer }));
  assert.equal(Number(profile.debts.pending), 150);
  assert.equal(Number(profile.debts.paid), 150);
  assert.equal(Number(profile.payments.manual), 150);
  assert.equal(Number(profile.payments.verified), 0);
  assert.equal(profile.segment, "saldo");
  const balance = checked(await owner.client.from("debt_balances").select("pending_amount::text").eq("id", debt).single());
  assert.equal(Number(balance.pending_amount), Number(profile.debts.pending));

  const timeline = checked(await staff.client.rpc("customer_timeline", { p_business: business, p_client: customer, p_limit: 50 }));
  assert.equal(timeline.filter(event => event.kind === "payment").length, 2);
  assert.equal(new Set(timeline.map(event => event.event_key)).size, timeline.length);

  const directory = checked(await owner.client.rpc("customer_directory", { p_business: business, p_search: "lucia pena" }));
  assert.equal(directory.length, 1);
  assert.equal(Number(directory[0].pending_amount), 150);
  assert.equal(checked(await owner.client.rpc("customer_directory", { p_business: business, p_search: "98765432" })).length, 1);

  const note = checked(await owner.client.from("customer_notes").insert({ business_id: business, client_id: customer, content: "Paga los viernes." }).select("id,author_id").single());
  assert.equal(note.author_id, owner.id);
  const staffNote = checked(await staff.client.from("customer_notes").insert({ business_id: business, client_id: customer, content: "Pidió recordatorio." }).select("id").single());
  assert.equal(checked(await staff.client.from("customer_notes").update({ content: "Sin permiso" }).eq("id", note.id).select("id")).length, 0);
  assert.equal(checked(await staff.client.from("customer_notes").delete().eq("id", note.id).select("id")).length, 0);
  assert.equal(checked(await staff.client.from("customer_notes").update({ content: "Pidió recordatorio por WhatsApp." }).eq("id", staffNote.id).select("id")).length, 1);
  assert.equal(checked(await owner.client.from("customer_notes").delete().eq("id", staffNote.id).select("id")).length, 1);
  const spoof = await staff.client.from("customer_notes").insert({ business_id: business, client_id: customer, author_id: owner.id, content: "x" });
  assert.ok(spoof.error);

  // Otro negocio: UUID ajeno, lecturas y escrituras.
  assert.equal(checked(await outsider.client.rpc("customer_profile", { p_business: business, p_client: customer })), null);
  assert.equal(checked(await outsider.client.rpc("customer_profile", { p_business: foreign, p_client: customer })), null);
  assert.deepEqual(checked(await outsider.client.rpc("customer_timeline", { p_business: business, p_client: customer })), []);
  assert.deepEqual(checked(await outsider.client.rpc("customer_directory", { p_business: business })), []);
  assert.deepEqual(checked(await outsider.client.from("customer_notes").select("id").eq("business_id", business)), []);
  assert.deepEqual(checked(await outsider.client.rpc("customer_note_authors", { p_business: business })), []);
  assert.ok((await outsider.client.from("customer_notes").insert({ business_id: business, client_id: customer, content: "Intrusión" })).error);
  assert.ok((await outsider.client.from("customer_notes").insert({ business_id: foreign, client_id: customer, content: "Cliente ajeno" })).error);
  assert.equal(checked(await outsider.client.from("customer_notes").update({ content: "x" }).eq("id", note.id).select("id")).length, 0);

  // Sin sesión: la clave pública no ejecuta las funciones ni lee notas.
  const anonymous = createClient(base, publishable, settings);
  assert.ok((await anonymous.rpc("customer_profile", { p_business: business, p_client: customer })).error);
  assert.ok((await anonymous.rpc("customer_directory", { p_business: business })).error);
  assert.ok((await anonymous.rpc("customer_timeline", { p_business: business, p_client: customer })).error);
  assert.ok((await anonymous.from("customer_notes").select("id")).error);
  const notesLeft = checked(await owner.client.from("customer_notes").select("content").eq("client_id", customer));
  assert.deepEqual(notesLeft.map(item => item.content), ["Paga los viernes."]);
});
