import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { createClient } from "@supabase/supabase-js";
import { supabaseTestOrigin } from "../supabase/test-origin.mjs";
import { agreementUrl } from "../../lib/domain/agreements/rules.ts";
import { debtUrl, mxn } from "../../lib/domain/debts/rules.ts";
import { queryActivePaymentSnapshot } from "../../lib/payments/active-rules.ts";
import { buildCoDiFormDataFromDraft } from "../../lib/payments/codi-draft.ts";
import { localPaymentLink, localQrText, payChannels } from "../../lib/payments/presentation.ts";
import { paymentDisplayState, remainingLabel } from "../../lib/payments/refresh.ts";
import {
  buildSmartCollectPrepared,
  filterSmartCollectCustomers,
  formatCodiConcept,
  normalizeSearchText,
  validateSmartCollect,
} from "../../lib/payments/smart-collect-rules.ts";

const checkoutUrl = (businessId, params = {}) => "/app/cobros?" + new URLSearchParams({ ...params, negocio: businessId }).toString();

const db = supabaseTestOrigin;
assert.match(db, /^http:\/\/127\.0\.0\.1:\d+$/);
const serviceKey = process.env.VARK_TEST_SUPABASE_SERVICE_ROLE_KEY;
const publishableKey = process.env.VARK_TEST_SUPABASE_PUBLISHABLE_KEY;
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

function data(result) {
  assert.ifError(result.error);
  return result.data;
}

function collectNodes(node, matcher, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    for (const item of node) collectNodes(item, matcher, out);
    return out;
  }
  if (matcher(node)) out.push(node);
  if (node.props?.children !== undefined) collectNodes(node.props.children, matcher, out);
  return out;
}

function textContent(node) {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textContent).join(" ");
  if (typeof node === "object") {
    const props = node.props ?? {};
    return [textContent(props.children), textContent(props.title), textContent(props.description), textContent(props.action)]
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

function compileModule(relativePath, mocks, { injectJsxRuntime = false } = {}) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  const require = id => {
    if (id in mocks) return mocks[id];
    throw new Error("Mock faltante en prueba: " + id);
  };
  const preamble = injectJsxRuntime ? "const React = { Fragment: Symbol.for('react.fragment') };\n" : "";
  runInNewContext(preamble + code, { module: mod, exports: mod.exports, require, console, setTimeout, clearTimeout, URLSearchParams });
  return mod.exports;
}

test("Smart Collect: cobro independiente, vinculado a adeudo, límite piloto e importe superior al saldo", () => {
  const customerId = randomUUID();
  const debtId = randomUUID();
  const customer = { id: customerId, name: "María Pérez · 5512345678", contact: "5512345678" };
  const debt = {
    id: debtId,
    client_id: customerId,
    client_name: "María Pérez",
    concept: "Servicio de mantenimiento / Abril",
    pending_amount: "350.00",
    due_date: "2026-12-31",
    status: "pendiente",
  };

  assert.equal(normalizeSearchText("  Ángel   Nuñez  "), "angel nunez");
  assert.equal(filterSmartCollectCustomers([customer], "maria").length, 1);
  assert.equal(filterSmartCollectCustomers([customer], "1234").length, 1);
  assert.equal(filterSmartCollectCustomers([customer], "otro").length, 0);
  assert.equal(formatCodiConcept("  Servicio · eléctrico / #12  "), "Servicio electrico #12");

  // Cobro independiente con cliente opcional y sin adeudo
  const independent = validateSmartCollect(
    { mode: "independent", customerId, debtId: "", amount: "120.50", concept: "Venta rápida mostrador" },
    customer,
    null,
  );
  assert.ok("data" in independent);
  assert.equal(independent.data.mode, "independent");
  assert.equal(independent.data.customerId, customerId);
  const independentPrepared = buildSmartCollectPrepared(independent.data, customer.name, undefined);
  assert.equal(independentPrepared.kind, "checkout");
  assert.equal(independentPrepared.payload.method, "codi");
  assert.equal(independentPrepared.payload.debt, undefined);

  const offerInd = randomUUID();
  const indForm = buildCoDiFormDataFromDraft(offerInd, independentPrepared.payload);
  assert.equal(indForm.get("request"), offerInd);
  assert.equal(indForm.get("pay_channel"), "qr");
  assert.equal(indForm.get("debt"), "");

  // Cobro vinculado a adeudo con saldo y desglose
  const linked = validateSmartCollect(
    { mode: "debt", customerId, debtId, amount: "150.00", concept: "Abono mantenimiento" },
    customer,
    debt,
  );
  assert.ok("data" in linked);
  const linkedPrepared = buildSmartCollectPrepared(linked.data, customer.name, debt.concept);
  assert.equal(linkedPrepared.payload.debt, debtId);
  assert.equal(linkedPrepared.payload.allocation, "150.00");
  assert.equal(linkedPrepared.payload.balance, "350.00");
  assert.equal(linkedPrepared.payload.debtOnly, "true");
  assert.equal(linkedPrepared.card.current, "350.00");
  assert.equal(linkedPrepared.card.estimate, "200.00");

  const offerDebt = randomUUID();
  const debtForm = buildCoDiFormDataFromDraft(offerDebt, linkedPrepared.payload);
  assert.equal(debtForm.get("items"), "[]");
  assert.equal(debtForm.get("debt"), debtId);
  assert.equal(debtForm.get("debt_amount"), "150.00");

  // Importe superior al saldo debe rechazarse
  const overflow = validateSmartCollect(
    { mode: "debt", customerId, debtId, amount: "350.01", concept: "Abono excedido" },
    customer,
    debt,
  );
  assert.ok("error" in overflow);
  assert.match(overflow.error, /saldo actual/i);

  // Tope del piloto de $0.01 MXN conservado
  const pilotBlocked = validateSmartCollect(
    { mode: "independent", customerId: "", debtId: "", amount: "0.02", concept: "Prueba", pilotMaxAmount: "0.01" },
    null,
    null,
  );
  assert.ok("error" in pilotBlocked);
  assert.match(pilotBlocked.error, /piloto/i);
  for (const amount of ["0.01", "20", "100", "500", "1000", "1000.01"]) {
    const result = validateSmartCollect(
      { mode: "independent", customerId: "", debtId: "", amount, concept: "Prueba", pilotMaxAmount: "1000.00" },
      null,
      null,
    );
    assert.equal("error" in result, amount === "1000.01");
  }
});

test("Smart Collect UI: precarga desde cliente/adeudo, móvil, QR pendiente existente y VARK Confirm", async () => {
  const jsx = (type, props) => (typeof type === "function" ? type(props) : { type, props });
  const customerId = randomUUID();
  const debtId = randomUUID();
  const businessId = randomUUID();

  // 1. Verificar enlaces reales desde ficha de cliente (CustomerProfileView)
  const { CustomerProfileView } = compileModule("../../components/customers/customer-profile.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "next/link": ({ href, className, children }) => ({ type: "a", props: { href, className, children } }),
    "@/components/customers/customer-notes": { CustomerNoteList: () => null, NewCustomerNote: () => null },
    "@/components/customers/customer-timeline": { CustomerTimeline: () => null },
    "@/components/debts/debt-display": { DebtStatus: () => null },
    "@/components/motion/navigation-progress": { WorkspaceTab: ({ href, children }) => ({ type: "a", props: { href, children } }) },
    "@/components/ui/empty-state": { EmptyState: props => ({ type: "empty", props }) },
    "@/components/ui/section-card": { SectionCard: ({ children, className }) => ({ type: "section", props: { className, children } }) },
    "@/components/ui/stat-card": { StatCard: () => null },
    "@/components/ui/status-badge": { StatusBadge: ({ children }) => ({ type: "badge", props: { children } }) },
    "@/lib/domain/agreements/rules": { agreementUrl, dateLabel: d => d, states: { activo: "Activo" } },
    "@/lib/domain/agreements/store": {
      listAgreements: async () => ({ data: [], count: 0, error: null }),
      readAgreementZone: async () => ({ data: { agreement_time_zone: "America/Mexico_City" }, error: null }),
    },
    "@/lib/domain/checkout/rules": { checkoutUrl },
    "@/lib/domain/customers/profile-rules": {
      agreementFilters: { todos: "Todos" },
      canManageNote: () => false,
      customerSegments: { corriente: { label: "Al corriente", tone: "success", rule: "Sin adeudos vencidos." } },
      debtFilters: { todos: "Todos" },
      parseAgreementFilter: () => "todos",
      parseDebtFilter: () => "todos",
      parseSection: () => "adeudos",
      parseTimelineCursor: () => null,
      profileSections: { resumen: "Resumen", adeudos: "Adeudos" },
    },
    "@/lib/domain/customers/profile-store": {
      customerDebtsPageSize: 10,
      listCustomerDebts: async () => ({
        data: [{
          id: debtId,
          client_id: customerId,
          client_name: "Cliente Prueba",
          created_by: randomUUID(),
          concept: "Compra mostrador",
          description: null,
          original_amount: "120.00",
          total_paid: "0.00",
          pending_amount: "120.00",
          due_date: "2026-12-31",
          created_at: "2026-01-01",
          status: "pendiente",
        }],
        count: 1,
        error: null,
      }),
      listCustomerNotes: async () => ({ data: [], error: null }),
      listCustomerTimeline: async () => ({ data: [], error: null }),
      readCustomerProfile: async () => ({
        data: {
          segment: "corriente",
          last_activity: "2026-01-01T12:00:00Z",
          debts: {
            pending: "120.00",
            open: 1,
            paid: "0.00",
            original: "120.00",
            overdue: 0,
            overdue_amount: "0.00",
          },
          agreements: {
            active: 0,
            next_due: null,
          },
        },
        error: null,
      }),
    },
    "@/lib/domain/debts/rules": { debtUrl, mxn },
  });

  const profileTree = await CustomerProfileView({
    supabase: {},
    businessId,
    userId: randomUUID(),
    role: "owner",
    customer: { id: customerId, name: "Cliente Prueba", contact: "5511223344", created_at: "2026-01-01", updated_at: "2026-01-01" },
    params: { seccion: "adeudos" },
    context: {},
    edit: "/app/clientes?vista=editar",
  });

  const profileLinks = collectNodes(profileTree, n => n.type === "a").map(n => n.props.href);
  assert.ok(profileLinks.some(href => href === checkoutUrl(businessId, { cliente: customerId, adeudo: debtId })),
    "CustomerProfileView debe precargar cliente y adeudo en Cobro rápido");

  // Verificar precarga desde app/app/adeudos/page.tsx
  const adeudosPageSrc = readFileSync(new URL("../../app/app/adeudos/page.tsx", import.meta.url), "utf8");
  assert.match(adeudosPageSrc, /checkoutUrl\(businessId,\s*\{\s*cliente:\s*debt\.client_id,\s*adeudo:\s*debt\.id\s*\}\)/);

  // Verificar diferenciación Cobro rápido vs Dictar cobro en app/app/cobros/page.tsx
  const cobrosPageSrc = readFileSync(new URL("../../app/app/cobros/page.tsx", import.meta.url), "utf8");
  assert.match(cobrosPageSrc, /1\. Cobro rápido/);
  assert.match(cobrosPageSrc, /2\. Dictar cobro/);
  assert.match(cobrosPageSrc, /\/app\/inteligencia\?/);

  // 2. Renderizar SmartCollectForm con precarga de adeudo y QR pendiente existente + móvil + VarkConfirm
  function renderSmartCollect(propsPatch = {}) {
    const { SmartCollectForm } = compileModule("../../components/checkout/smart-collect.tsx", {
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "next/link": ({ href, className, children }) => ({ type: "a", props: { href, className, children } }),
      "next/navigation": { useRouter: () => ({ push() {}, refresh() {} }) },
      react: {
        useMemo: fn => fn(),
        useRef: current => ({ current }),
        useState: init => [typeof init === "function" ? init() : init, () => {}],
        useTransition: () => [false, fn => fn()],
      },
      "@/components/debts/debt-display": { DebtStatus: () => null, financialDate: d => d },
      "@/components/confirm/confirmation-cue": { prepareConfirmationCue() {} },
      "@/components/confirm/vark-confirm": {
        VarkConfirm: props => ({ type: "vark-confirm", props }),
      },
      "@/components/motion/feedback": {
        MotionAmount: ({ value }) => ({ type: "span", props: { children: value } }),
        MotionSpinner: () => ({ type: "spinner", props: {} }),
      },
      "@/components/resilience/workspace-resilience": {
        useWorkspaceConnection: () => ({ canSend: true, check: async () => true }),
      },
      "@/components/ui/empty-state": { EmptyState: props => ({ type: "empty", props }) },
      "@/components/ui/section-card": { SectionCard: ({ children, className }) => ({ type: "section", props: { className, children } }) },
      "@/components/ui/status-badge": { StatusBadge: ({ children }) => ({ type: "badge", props: { children } }) },
      "@/lib/ai/actions": {
        cancelOffer: async () => ({ message: "cancel" }),
        confirmOffer: async () => ({ message: "ok" }),
        requestSmartCollectReview: async () => ({ reply: { message: "review" } }),
      },
      "@/lib/domain/checkout/rules": {
        checkoutUrl,
        decimalFromCents: c => (Number(c) / 100).toFixed(2),
        moneyFromCents: c => mxn((Number(c) / 100).toFixed(2)),
        toCents: v => (/^\d+(?:\.\d{1,2})?$/.test(v.trim()) ? BigInt(Math.round(Number(v.trim()) * 100)) : null),
      },
      "@/lib/domain/customers/rules": { isCustomerId: v => /^[0-9a-f-]{36}$/i.test(String(v ?? "")) },
      "@/lib/domain/debts/rules": { mxn },
      "@/lib/payments/smart-collect-rules": {
        filterSmartCollectCustomers,
        formatCodiConcept,
      },
      "@/lib/resilience/connection": { canSendNow: () => true },
      "@/lib/resilience/operation": {
        needsConnection: () => false,
        readOperationOutcome: async () => ({ status: "completed", id: randomUUID() }),
        waitingForReceipt: () => false,
        withDeadline: p => p,
      },
    });

    return SmartCollectForm({
      businessId,
      businessName: "Negocio Piloto",
      customers: [{ id: customerId, name: "Cliente Prueba · 5511223344", contact: "5511223344" }],
      debts: [{
        id: debtId,
        client_id: customerId,
        client_name: "Cliente Prueba",
        concept: "Compra mostrador",
        pending_amount: "120.00",
        due_date: "2026-12-31",
        status: "pendiente",
      }],
      activePayments: [],
      verifyMode: "local",
      newCustomerHref: "/app/clientes?vista=nuevo",
      fullCheckoutHref: "/app/cobros?modo=completo",
      ...propsPatch,
    });
  }

  // Precarga por cliente: selecciona cliente automáticamente y preselecciona único adeudo activo
  const preloadedCustomerTree = renderSmartCollect({ initialCustomerId: customerId });
  assert.match(textContent(preloadedCustomerTree), /Cliente Prueba/);
  assert.match(textContent(preloadedCustomerTree), /Saldo actual del adeudo/);

  // Precarga por adeudo con QR pendiente existente: muestra banner + enlace a QR pendiente y bloquea submit hasta confirmar
  const existingPayId = randomUUID();
  const pendingQrTree = renderSmartCollect({
    initialDebt: {
      id: debtId,
      client_id: customerId,
      client_name: "Cliente Prueba",
      concept: "Compra mostrador",
      pending_amount: "120.00",
      due_date: "2026-12-31",
      status: "pendiente",
    },
    activePayments: [{
      request: {
        id: existingPayId,
        reference: "LOCAL-1234",
        provider: "local",
        state: "pending",
        method: "codi",
        currency: "MXN",
        amount: "120.00",
        sale_amount: "0.00",
        debt_amount: "120.00",
        operation_id: null,
        debt_id: debtId,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 180_000).toISOString(),
        confirmed_at: null,
        customer: { name: "Cliente Prueba" },
      },
      presentation: null,
      attempt: { status: "created", finished_at: null, expiration_seconds: 360, error_message: null, error_type: null },
      displayState: "pending",
      qrImage: "data:image/png;base64,iVBORw0KGgo=",
    }],
  });
  const pendingText = textContent(pendingQrTree);
  assert.match(pendingText, /Ya existe un QR CoDi pendiente para este adeudo/);
  const pendingLinks = collectNodes(pendingQrTree, n => n.type === "a").map(n => n.props.href);
  assert.ok(pendingLinks.includes(checkoutUrl(businessId, { pago: existingPayId })));
  const submitBtn = collectNodes(pendingQrTree, n => n.type === "button" && n.props.type === "submit")[0];
  assert.equal(submitBtn.props.disabled, true, "No debe permitir generar otro QR sin confirmar reemplazo cuando ya hay uno pendiente");

  // VarkConfirm se mantiene integrado como puerta obligatoria de autorización
  const confirmNodes = collectNodes(pendingQrTree, n => n.type === "vark-confirm");
  assert.equal(confirmNodes.length, 1);
  assert.equal(typeof confirmNodes[0].props.onAuthorize, "function");
  assert.equal(typeof confirmNodes[0].props.onRecovered, "function");

  // Experiencia móvil: controles min-w-0, min-h-11 y sin uso directo de createPeyRequest fuera de VARK Confirm
  const smartCollectSrc = readFileSync(new URL("../../components/checkout/smart-collect.tsx", import.meta.url), "utf8");
  assert.match(smartCollectSrc, /vark-checkout-layout/);
  assert.match(smartCollectSrc, /min-w-0/);
  assert.match(smartCollectSrc, /min-h-11/);
  assert.match(smartCollectSrc, /lock\.current/);
  assert.doesNotMatch(smartCollectSrc, /createPeyRequest/);
});

test("PayPanel no presenta QR cuando la emisión es started, failed o ambiguous", () => {
  let seq = 0;
  const jsx = (type, props) => (typeof type === "function" ? type(props) : { type, props });
  const { PayPanel } = compileModule("../../components/checkout/codi-qr-panel.tsx", {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    react: {
      useRef: current => ({ current }),
      useState: init => [init, () => {}],
      useSyncExternalStore: (_sub, get) => get(),
    },
    "@/components/motion/feedback": {
      FinancialMotionStatus: ({ children }) => ({ type: "status", props: { children } }),
      MotionSpinner: () => ({ type: "spinner", props: {} }),
    },
    "@/components/ui/section-card": { SectionCard: ({ children }) => ({ type: "section", props: { children } }) },
    "@/lib/domain/debts/rules": { mxn },
    "@/lib/payments/presentation": { localPaymentLink, payChannels },
    "@/lib/payments/refresh": { paymentDisplayState, remainingLabel },
    "./verify-records": { CopyReference: () => null },
  }, { injectJsxRuntime: true });

  for (const status of ["started", "failed", "ambiguous"]) {
    const tree = PayPanel({
      request: {
        id: randomUUID(),
        reference: "PEY-" + (++seq),
        provider: "pey",
        state: "pending",
        method: "codi",
        currency: "MXN",
        amount: "0.01",
        sale_amount: "0.01",
        debt_amount: "0.00",
        operation_id: null,
        debt_id: null,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 360_000).toISOString(),
        confirmed_at: null,
        customer: null,
      },
      attempt: {
        status,
        finished_at: status === "started" ? null : new Date().toISOString(),
        expiration_seconds: 360,
        error_message: null,
        error_type: status === "failed" ? "INVALID_STATE" : status === "ambiguous" ? "timeout" : null,
      },
      presentation: { channel: "qr", concept: "Prueba", phone_last_four: null, qr_url: null },
      source: "data:image/png;base64,SHOULD_NOT_RENDER",
      deadline: Date.now() + 360_000,
      observedAt: Date.now(),
    });
    const imgs = collectNodes(tree, n => n.type === "img");
    assert.equal(imgs.length, 0, "PayPanel no debe renderizar <img> QR cuando attempt.status=" + status);
  }
});

test("Flujo completo local en Supabase: independiente, adeudo, doble clic, reintento, recuperación y aislamiento multiempresa", { skip: !serviceKey || !publishableKey }, async () => {
  const admin = createClient(db, serviceKey, options);
  const createdUsers = [];

  async function createWorkspace(label) {
    const email = "smart-collect-" + randomUUID() + "@example.test";
    const password = "Fixture-" + randomUUID();
    const actor = data(await admin.auth.admin.createUser({ email, password, email_confirm: true })).user.id;
    createdUsers.push(actor);
    const client = createClient(db, publishableKey, options);
    data(await client.auth.signInWithPassword({ email, password }));
    const business = data(await client.rpc("create_business", { p_name: label }));
    return { client, actor, business };
  }

  try {
    const [a, b] = await Promise.all([
      createWorkspace("Smart Collect Negocio A"),
      createWorkspace("Smart Collect Negocio B"),
    ]);

    const customerA = data(await a.client.from("customers")
      .insert({ business_id: a.business, name: "Rosa Jiménez", contact: "5512349988" })
      .select("id,name,contact")
      .single());

    const debtId = data(await a.client.from("debts").insert({
      business_id: a.business,
      client_id: customerA.id,
      concept: "Pedido abarrotes",
      original_amount: "500.00",
      due_date: "2026-12-31",
    }).select("id").single()).id;

    // Helper que replica VARK Confirm + issueCodiQr sin llamadas reales a Pey
    async function issueThroughConfirmAndVerify(slots, prepared) {
      const scope = data(await a.client.rpc("ai_open_workspace", { p_business: a.business }));
      const turn = data(await a.client.rpc("ai_take_turn", { p_business: a.business, p_scope: scope }));
      const offer = data(await admin.rpc("ai_complete_turn", {
        p_business: a.business,
        p_actor: a.actor,
        p_session: turn.session,
        p_scope: scope,
        p_turn: turn.turn,
        p_slots: slots,
        p_kind: prepared.kind,
        p_payload: prepared.payload,
      }));
      const confirm1 = data(await a.client.rpc("ai_confirm_reviewed", {
        p_business: a.business,
        p_scope: scope,
        p_offer: offer.id,
        p_digest: offer.digest,
      }));
      // Doble clic / reintento de confirmación sobre la misma propuesta debe ser idempotente (replayed=true)
      const confirm2 = data(await a.client.rpc("ai_confirm_reviewed", {
        p_business: a.business,
        p_scope: scope,
        p_offer: offer.id,
        p_digest: offer.digest,
      }));
      assert.equal(confirm1.id, confirm2.id);
      assert.equal(confirm2.replayed, true);

      const draft = data(await a.client.rpc("ai_checkout_draft", { p_business: a.business, p_offer: offer.id }));
      const form = buildCoDiFormDataFromDraft(offer.id, draft);
      const items = JSON.parse(String(form.get("items")));
      const reqArgs = {
        p_business: a.business,
        p_actor: a.actor,
        p_key: offer.id,
        p_items: items,
        p_client: form.get("client") ? String(form.get("client")) : null,
        p_debt: form.get("debt") ? String(form.get("debt")) : null,
        p_debt_amount: form.get("debt_amount") ? String(form.get("debt_amount")) : null,
        p_notes: null,
        p_reference: "SC-" + offer.id.slice(0, 8).toUpperCase(),
        p_provider_key: "local-fixture",
        p_external: offer.id,
        p_recipient: "cuenta-ficticia-vark",
        p_expires: new Date(Date.now() + 360_000).toISOString(),
        p_channel: "qr",
        p_concept: String(form.get("pay_concept")),
        p_phone_last_four: null,
        p_phone_fingerprint: null,
      };
      // Doble clic en emisión de QR: misma p_key devuelve exactamente el mismo request_id
      const [req1, req2] = await Promise.all([
        admin.rpc("create_local_pay_request", reqArgs),
        admin.rpc("create_local_pay_request", reqArgs),
      ]);
      const requestId = data(req1);
      assert.equal(requestId, data(req2));
      return { scope, offerId: offer.id, requestId, draft };
    }

    // 1. Cobro independiente sin adeudo: Verify confirma sin alterar saldo del adeudo
    const indValidated = validateSmartCollect(
      { mode: "independent", customerId: customerA.id, debtId: "", amount: "80.00", concept: "Venta rápida" },
      customerA,
      null,
    );
    const indPrepared = buildSmartCollectPrepared(indValidated.data, customerA.name, undefined);
    const indFlow = await issueThroughConfirmAndVerify({ customer: customerA.id }, indPrepared);
    assert.equal(data(await admin.rpc("ingest_verify_local", {
      p_request: indFlow.requestId,
      p_delivery: "sc-ind-" + randomUUID(),
      p_transaction: randomUUID(),
    })), "confirmed");

    // 2. Recuperación de solicitud mediante workspace_operation_outcome
    const outcomeOffer = data(await a.client.rpc("workspace_operation_outcome", {
      p_business: a.business,
      p_kind: "offer",
      p_request: indFlow.offerId,
    }));
    const outcomeCodi = data(await a.client.rpc("workspace_operation_outcome", {
      p_business: a.business,
      p_kind: "codi",
      p_request: indFlow.offerId,
    }));
    assert.equal(outcomeOffer.state, "authorized");
    assert.equal(outcomeOffer.id, indFlow.offerId);
    assert.equal(outcomeCodi.state, "confirmed");
    assert.equal(outcomeCodi.id, indFlow.requestId);

    // 3. Cobro vinculado a adeudo: Verify descuenta exactamente el importe del saldo
    const debtRow = data(await a.client.from("debt_balances").select("id,client_id,client_name,concept,pending_amount::text,due_date,status").eq("id", debtId).single());
    const debtValidated = validateSmartCollect(
      { mode: "debt", customerId: customerA.id, debtId, amount: "150.00", concept: "Abono pedido" },
      customerA,
      debtRow,
    );
    const debtPrepared = buildSmartCollectPrepared(debtValidated.data, customerA.name, debtRow.concept);
    const debtFlow = await issueThroughConfirmAndVerify({ customer: customerA.id, debt: debtId }, debtPrepared);

    // Un segundo cobro nuevo usa una nueva offer.id distinta (no reutiliza claves de idempotencia previas)
    assert.notEqual(debtFlow.offerId, indFlow.offerId);
    assert.notEqual(debtFlow.requestId, indFlow.requestId);

    // Mientras siga pendiente, aparece en cobros activos para ese mismo adeudo
    const snap = await queryActivePaymentSnapshot(a.client, a.business, true, Date.now(), async req => "qr:" + localQrText(req.id));
    assert.equal(snap.error, false);
    assert.ok(snap.items.some(item => item.request.debt_id === debtId && item.displayState === "pending"));

    // Importe superior al saldo bloqueado en SQL incluso saltando validación de cliente
    const overErr = await admin.rpc("create_local_pay_request", {
      p_business: a.business,
      p_actor: a.actor,
      p_key: randomUUID(),
      p_items: [],
      p_client: customerA.id,
      p_debt: debtId,
      p_debt_amount: "500.01",
      p_notes: null,
      p_reference: "SC-OVER",
      p_provider_key: "local-fixture",
      p_external: randomUUID(),
      p_recipient: "cuenta-ficticia-vark",
      p_expires: new Date(Date.now() + 360_000).toISOString(),
      p_channel: "qr",
      p_concept: "Exceso",
      p_phone_last_four: null,
      p_phone_fingerprint: null,
    });
    assert.equal(overErr.error?.code, "PT409");

    // Verify aplica el abono y reduce pending_amount de 500.00 a 350.00
    assert.equal(data(await admin.rpc("ingest_verify_local", {
      p_request: debtFlow.requestId,
      p_delivery: "sc-debt-" + randomUUID(),
      p_transaction: randomUUID(),
    })), "confirmed");
    const afterDebt = data(await a.client.from("debt_balances").select("pending_amount,status").eq("id", debtId).single());
    assert.equal(Number(afterDebt.pending_amount), 350);
    assert.equal(afterDebt.status, "parcial");

    // 4. Aislamiento entre negocios: Negocio B no accede ni confirma recursos del Negocio A
    assert.equal((await b.client.rpc("ai_confirm_reviewed", {
      p_business: a.business,
      p_scope: debtFlow.scope,
      p_offer: debtFlow.offerId,
      p_digest: "a".repeat(64),
    })).error?.code, "42501");
    assert.equal((await b.client.rpc("workspace_operation_outcome", {
      p_business: a.business,
      p_kind: "codi",
      p_request: debtFlow.offerId,
    })).error?.code, "42501");
    assert.deepEqual(data(await b.client.from("payment_requests").select("id").eq("id", debtFlow.requestId)), []);
    assert.deepEqual(data(await b.client.from("debt_balances").select("id").eq("id", debtId)), []);
  } finally {
    for (const userId of createdUsers) {
      await admin.auth.admin.deleteUser(userId).catch(() => {});
    }
  }
});
