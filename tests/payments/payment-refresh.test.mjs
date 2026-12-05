import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import * as rules from "../../lib/payments/refresh.ts";

const code = ts.transpileModule(readFileSync(new URL("../../components/checkout/payment-auto-refresh.tsx", import.meta.url), "utf8"), {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup(props, replies) {
  const slots = [];
  const calls = [];
  const effects = [];
  const timers = [];
  let renders = 0;
  let index = 0;
  let refreshed = 0;
  const jsx = (type, details) => ({ type, ...details });
  const dependencies = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "next/navigation": { useRouter: () => ({ refresh: () => refreshed++ }) },
    "@/lib/payments/refresh": rules,
    "@/components/resilience/workspace-resilience": { useWorkspaceConnection: () => ({ phase: "online", canSend: true }) },
    "@/lib/resilience/connection": { canSendNow: Boolean },
    react: {
      useCallback: callback => callback,
      useRef: initial => slots[index++] ??= { current: initial },
      useState: initial => {
        const position = index++;
        if (!(position in slots)) slots[position] = initial;
        return [slots[position], value => { slots[position] = value; }];
      },
      useEffect: effect => { if (!renders) effects.push(effect); },
    },
  };
  const exports = {};
  runInNewContext(code, {
    exports, require: name => dependencies[name], AbortController, URLSearchParams,
    window: { setTimeout: (callback, delay) => timers.push({ callback, delay }), clearTimeout() {},
      addEventListener() {}, removeEventListener() {} },
    document: { visibilityState: "visible", addEventListener() {}, removeEventListener() {} },
    navigator: { onLine: true },
    fetch: async (url, init) => { calls.push({ url, ...init }); return Response.json(replies.shift()); },
  });
  function render() { index = 0; const result = exports.PaymentAutoRefresh(props); renders++; return result; }
  render();
  for (const effect of effects) effect();
  return { render, calls, timers, refreshed: () => refreshed };
}

const input = { business: "fixture", paymentId: "fixture", state: "processing", attempt: "created",
  expiresAt: new Date(Date.now() + 60_000).toISOString(), events: 0, provider: "pey" };

test("Cobros solicita el respaldo, ofrece reintentar y actualiza el detalle al verificar", async () => {
  const run = setup(input, [
    { state: "processing", attempt: "created", events: 0, reconciliation: "unavailable" },
    { state: "confirmed", attempt: "created", events: 1 },
  ]);
  await new Promise(setImmediate);
  const receipt = run.render();
  assert.match(JSON.stringify(receipt), /Puedes reintentar con la misma solicitud/);
  const button = receipt.children.at(-1).children;
  assert.equal(button.children, "Reintentar verificación");
  button.onClick();
  await new Promise(setImmediate);
  assert.equal(run.calls.length, 2);
  assert.ok(run.calls.every(({ method, headers }) => method === "POST" && headers["X-Vark-Reconcile"] === "1"));
  assert.equal(run.refreshed(), 1);
  assert.doesNotMatch(JSON.stringify(run.render()), /Puedes reintentar/);
});

test("un QR vencido se muestra como vencido y un pago en revisión no inicia otro respaldo", () => {
  assert.equal(rules.paymentDisplayState("pending", true), "expired");
  assert.equal(rules.paymentDisplayState("processing", true), "processing");
  for (const state of ["confirmed", "expired", "review"]) {
    const run = setup({ ...input, state }, []);
    assert.deepEqual(run.timers, []);
    assert.deepEqual(run.calls, []);
  }
  assert.equal(rules.canRetryPeyReceipt({ ...input, expiresAt: "2020-01-01T00:00:00Z", now: Date.now() }), false);
});
