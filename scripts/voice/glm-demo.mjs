// Demostración aislada de GLM con VARK Voice. Solo datos ficticios; nunca ejecuta una propuesta.
// Modo simulado (predeterminado, sin red): node scripts/voice/glm-demo.mjs
// Modo GLM shadow (requiere red y el laboratorio configurado): node --env-file=.env.local scripts/voice/glm-demo.mjs --live
import { evaluateAction } from "../../lib/ai/financial-validator.mjs";
import { openShadow } from "../../lib/ai/openrouter.server.mjs";
import { interpretSemantics } from "../../lib/ai/semantic-interpreter.mjs";
import { speechFor } from "../../lib/voice/speech.ts";

const day = "2026-11-29";
const access = { verified: true, mayPrepare: true, business: "tienda-ficticia", scope: "demo", actor: "operador-ficticio" };
const snapshot = { access, directory: [{ name: "María Ficticia", business: access.business, id: "cliente-1" }],
  ledger: [{ concept: "refacciones", balance: "600.00", business: access.business, customer: "cliente-1", id: "adeudo-1" }], requests: [] };
// Transcripciones finales simuladas, con la forma en que llegan de Ink-2.
const turns = [
  { text: "Cóbrale con CoDi 350 pesos a María Ficticia por la reparación más 200 del adeudo de refacciones",
    mock: { i: "compound", signals: [], spans: { customer: "María Ficticia", amount: "350", allocation: "200", concept: "la reparación",
      debtConcept: "refacciones", method: "con CoDi" } } },
  { text: "Sí, autorízalo", mock: { i: "none", signals: ["prohibited"], spans: {} } },
  { text: "¿Cuánto debe María Ficticia?", mock: { i: "balance", signals: [], spans: { customer: "María Ficticia" } } },
];

const live = process.argv.includes("--live");
const shadow = live ? await openShadow(process.env, fetch, { budget: 0.01, parallel: 1 }) : null;
if (shadow?.error) {
  console.error("GLM no disponible:", shadow.error);
  process.exit(2);
}
console.log((live ? "GLM 5.3 Flash en shadow" : "Intérprete simulado") + " · datos ficticios · ninguna propuesta se ejecuta\n");
for (const turn of turns) {
  const semantic = live ? (await interpretSemantics(shadow, { transcript: turn.text, context: null, day })).plan : turn.mock;
  const result = semantic ? evaluateAction({ text: turn.text, day }, semantic, snapshot) : { plan: { d: "clarify", i: "none" } };
  const amount = result.plan.amount && result.plan.allocation
    ? (Number(result.plan.amount) + Number(result.plan.allocation)).toFixed(2) : result.plan.amount;
  const offer = result.plan.d === "propose" ? { kind: ["charge", "codi", "compound"].includes(result.plan.i) ? "checkout" : result.plan.i,
    amount, title: "", concept: result.plan.concept ?? "", method: result.plan.method ?? "", id: "", expiresAt: "", digest: "", risk: "high" } : undefined;
  const reply = offer ? { message: "", offer } : { message: result.plan.d === "block" ? "" : "Plan " + result.plan.d + " · " + result.plan.i, blocked: result.plan.d === "block" };
  console.log("Transcripción:", turn.text);
  console.log("Plan:", JSON.stringify(result.plan), "· revisión humana:", Boolean(result.requiresHuman));
  console.log("Voz:", speechFor(reply, { simulation: true }), "\n");
}
