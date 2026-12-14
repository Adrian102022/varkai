import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { isCustomerId } from "../../lib/domain/customers/rules.ts";
import { readPeyLiveConfig } from "../../lib/payments/pey-config.ts";

const source = readFileSync(new URL("../../lib/payments/pey-server.ts", import.meta.url), "utf8");
const script = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const pilot = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function checkout(overrides = {}, linked = false) {
  const events = [];
  let accountReads = 0;
  const env = {
    PAYMENT_PROVIDER: "pey",
    PEY_LIVE_PAYMENTS_ENABLED: "1",
    PEY_RECEIVING_ACCOUNT_MODE: "api_key_default",
    PEY_PILOT_BUSINESS_ID: pilot,
    PEY_API_KEY: "fixture",
    PEY_WEBHOOK_SECRET: "whsec_" + Buffer.alloc(32, 2).toString("base64"),
    ...overrides,
  };
  const exports = {};
  const query = {
    select() { return this; },
    eq() { return this; },
    async maybeSingle() {
      accountReads++;
      const state = readPeyLiveConfig(env);
      return { data: linked ? {
        live_enabled: true, credential_binding_id: "fixture",
        receiving_mode: "api_key_default", bank_account_id: null,
        credential_fingerprint: state.config.fingerprint,
      } : null };
    },
  };
  const modules = {
    "server-only": {},
    "@/lib/db/supabase/admin": { createSupabaseAdmin: () => ({ from: () => query }) },
    "@/lib/domain/customers/rules": { isCustomerId },
    "./pey-config": { readPeyLiveConfig },
  };
  runInNewContext(script, {
    exports, process: { env }, console: { info: line => events.push(JSON.parse(line)) },
    require(name) { assert.ok(name in modules, name); return modules[name]; },
  });
  return { read: exports.readPeyCheckoutStatus, events, accountReads: () => accountReads };
}

test("un UUID distinto conserva el rechazo y el log solo contiene campos permitidos", async () => {
  const fixture = checkout({ NEXT_DEPLOYMENT_ID: "abc123def4" }, true);
  const result = await fixture.read(other);
  assert.equal(result.available, false);
  assert.equal(result.notice, "Este negocio queda fuera del piloto de CoDi.");
  assert.equal(fixture.accountReads(), 0);
  assert.deepEqual(fixture.events, [{
    event: "codi_pilot_ssr_diagnostic", pilotDefined: true, businessIdMatchesPilot: false,
    businessIdFormatValid: true, deploymentId: "abc123def4",
  }]);
});

test("una coincidencia normalizada conserva la autorización de la cuenta", async () => {
  const fixture = checkout({}, true);
  assert.equal((await fixture.read(pilot.toUpperCase())).available, true);
  assert.equal(fixture.accountReads(), 1);
  assert.equal(fixture.events[0].businessIdMatchesPilot, true);
  assert.equal("deploymentId" in fixture.events[0], false);
});

test("una coincidencia no habilita CoDi si la cuenta no está autorizada", async () => {
  const fixture = checkout();
  assert.equal((await fixture.read(pilot)).available, false);
  assert.equal(fixture.accountReads(), 1);
});

test("una configuración inválida conserva el rechazo temprano sin evento", async () => {
  const fixture = checkout({ PEY_PILOT_BUSINESS_ID: undefined });
  const result = await fixture.read(pilot);
  assert.equal(result.available, false);
  assert.match(result.notice, /PEY_PILOT_BUSINESS_ID/);
  assert.deepEqual(fixture.events, []);
  assert.equal(fixture.accountReads(), 0);
});

test("un UUID de negocio inválido y un identificador de despliegue con formato UUID no se vuelcan", async () => {
  const fixture = checkout({ NEXT_DEPLOYMENT_ID: other });
  assert.equal((await fixture.read("inválido")).available, false);
  assert.equal(fixture.events[0].businessIdFormatValid, false);
  assert.equal("deploymentId" in fixture.events[0], false);
  assert.equal(fixture.accountReads(), 0);
});
