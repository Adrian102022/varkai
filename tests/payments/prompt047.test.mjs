import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { prepareCheckout } from "../../lib/domain/checkout/rules.ts";
import { missingFields } from "../../lib/ai/clarifications.ts";
import { interpretInstruction } from "../../lib/ai/language.ts";
import { createCodiQr, readCodiQrPaidTransactions, verifyCodiQrPayment } from "../../lib/integrations/pey/client.ts";
import { buildCoDiFormDataFromDraft } from "../../lib/payments/codi-draft.ts";
import { parsePayPresentation } from "../../lib/payments/presentation.ts";
import { renderReceiptPdf, verifiedReceiptData } from "../../lib/payments/receipt.ts";
import { shareReceipt, whatsappReceiptText } from "../../lib/payments/receipt-share.ts";
import { buildSmartCollectPrepared, validateSmartCollect } from "../../lib/payments/smart-collect-rules.ts";

const id = "c0470000-0000-4000-8000-000000000001";

test("Smart Collect y la instrucción CoDi admiten un concepto ausente sin rellenarlo", () => {
  for (const concept of [undefined, "", "Servicio"]) {
    const input = { concept, amount: "20", mode: "independent", pilotMaxAmount: "1000", customerId: "", debtId: "" };
    const result = validateSmartCollect(input, null, null);
    assert.ok(result.data);
    const offer = buildSmartCollectPrepared(result.data, undefined, undefined);
    assert.equal(offer.payload.concept, concept ?? "");
    assert.equal(offer.payload.method, "codi");
    const form = buildCoDiFormDataFromDraft(id, offer.payload);
    assert.equal(parsePayPresentation(form).data.concept, concept ?? "");
    assert.equal(JSON.parse(form.get("items"))[0].concept, concept ?? "");
  }
  const plan = interpretInstruction("Genera un cobro con CoDi por veinte pesos", "2026-12-14");
  assert.equal(plan.kind, "intent");
  const spoken = plan.intent;
  assert.equal(spoken.operation, "checkout");
  assert.equal(spoken.method, "codi");
  assert.equal(spoken.amount, "20.00");
  assert.equal(spoken.concept, undefined);
  assert.deepEqual(missingFields(spoken), []);
});

test("el cobro tradicional sin concepto conserva partidas, importe, idempotencia y fiado", () => {
  const items = [{ unit_price: "20", quantity: "2" }, { concept: "Servicio", unit_price: "10", quantity: "1" }];
  const input = { clientId: id, items, received: "50", dueDate: "2099-12-01", notes: "Prueba" };
  const ready = prepareCheckout({ ...input, modality: "cash" });
  assert.equal(ready.data.items[0].concept, "");
  assert.equal(ready.data.total, 5000n);
  assert.ok(prepareCheckout({ ...input, modality: "credit" }).error);
  assert.ok(prepareCheckout({ ...input, modality: "cash", received: "49.99" }).error);
  const draft = { amount: "50.00", concept: "", manualItems: JSON.stringify(items), manualNotes: "Prueba", manualRequest: id };
  assert.deepEqual(JSON.parse(buildCoDiFormDataFromDraft(crypto.randomUUID(), draft).get("items")), items);
  const form = buildCoDiFormDataFromDraft(crypto.randomUUID(), draft);
  assert.equal(form.get("request"), id);
  assert.equal(form.get("notes"), "Prueba");
  form.delete("pay_concept");
  assert.equal(parsePayPresentation(form).data.concept, "");
  form.set("pay_channel", "link");
  assert.ok(parsePayPresentation(form).error);
});

test("Pey recibe solo el concepto explícito y sus lecturas conservan la comparación exacta", async () => {
  const bodies = [];
  const config = { apiKey: "testfixture", baseUrl: "https://api.pey.mx", timeoutMs: 1000, fetch: async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return Response.json({ id: "fixture", qrString: "NO-PAGABLE" }, { status: 201 });
  } };
  const input = { amount: "20.00", expiration: 360, numRef: "1", metadata: {} };
  assert.equal((await createCodiQr(config, input)).kind, "created");
  assert.equal((await createCodiQr(config, { ...input, concept: "Servicio" })).kind, "created");
  assert.equal(Object.hasOwn(bodies[0], "concept"), false);
  assert.equal(bodies[1].concept, "Servicio");

  const paidAt = "2026-12-14T16:00:00.000Z";
  const transactionId = "01K0000000000000000000009W";
  const payload = { items: [{ id: transactionId, amount: 20, status: "PAID", currency: "MXN",
    paymentMethod: "CODI", datePaid: Date.parse(paidAt) / 1000 }] };
  const reader = { ...config, fetch: async () => Response.json(payload) };
  const evidence = { qrId: "fixture", transactionId, amount: "20", paidAt, concept: "" };
  assert.equal((await readCodiQrPaidTransactions(reader, "fixture")).payments[0].concept, "");
  assert.equal(await verifyCodiQrPayment(reader, evidence), true);
  assert.equal(await verifyCodiQrPayment(reader, { ...evidence, concept: "Servicio" }), false);
  assert.equal(await verifyCodiQrPayment(reader, { ...evidence, amount: "21" }), false);
});

test("recibo PDF exige conciliación aplicada en MXN por el importe exacto", async () => {
  const paidAt = "2026-12-14T16:00:00.000Z";
  const confirmed = { provider: "pey", state: "confirmed", reference: "0470001", currency: "MXN",
    amount: "20.00", sale_amount: "20.00", debt_amount: "0.00", confirmed_at: paidAt };
  const evidence = { outcome: "applied", amount: "20", currency: "MXN", paid_at: paidAt };
  const receipt = verifiedReceiptData(confirmed, evidence, false);
  assert.ok(receipt);
  const bytes = await renderReceiptPdf("Comercio ficticio · Ñandú", receipt, "Reparación");
  assert.match(Buffer.from(bytes).subarray(0, 8).toString(), /^%PDF-1/);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  for (const state of ["pending", "expired", "failed", "cancelled", "review"]) {
    assert.equal(verifiedReceiptData({ ...confirmed, state }, evidence, false), null);
  }
  assert.equal(verifiedReceiptData(confirmed, null, false), null);
  assert.equal(verifiedReceiptData(confirmed, { ...evidence, outcome: "review" }, false), null);
  assert.equal(verifiedReceiptData(confirmed, { ...evidence, currency: "USD" }, false), null);
  assert.equal(verifiedReceiptData(confirmed, { ...evidence, amount: "10" }, false), null);
  assert.equal(verifiedReceiptData({ ...confirmed, provider: "local" }, evidence, false), null);
});

test("compartir adjunta el PDF con permiso del navegador y prevé alternativa", async () => {
  const file = new File(["%PDF fixture"], "recibo.pdf", { type: "application/pdf" });
  const calls = [];
  const navigator = { canShare: ({ files }) => files.length === 1 && files[0].type === "application/pdf",
    share: async data => calls.push(data) };
  assert.equal(await shareReceipt(navigator, file), "shared");
  assert.deepEqual(calls[0].files, [file]);
  assert.equal(calls[0].url, undefined);
  assert.doesNotMatch(whatsappReceiptText, /https?:|\d/);
  assert.equal(await shareReceipt({ ...navigator, canShare: () => false }, file), "fallback");
  assert.equal(await shareReceipt({ ...navigator, share: async () => {
    throw new DOMException("cancelado", "AbortError");
  } }, file), "cancelled");
  assert.equal(calls.length, 1);
});
