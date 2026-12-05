import "server-only";

import type { Reply } from "@/lib/ai/contracts";
import { glmPrimaryStatus, openShadow } from "@/lib/ai/openrouter.server.mjs";
import { interpretSemantics } from "@/lib/ai/semantic-interpreter.mjs";
import { isLoopbackRequest } from "@/lib/payments/providers";

const prompts = new Map([
  ["hola", ["greeting", "Hola, ¿qué puedo hacer aquí?"]],
  ["buenos dias", ["greeting", "Buenos días, ¿qué puedo hacer aquí?"]],
  ["hola buenos dias", ["greeting", "Hola, buenos días, ¿qué puedo hacer aquí?"]],
  ["cuanto me debe", ["balance", "¿Cuánto me debe?"]],
  ["cuanto debe el cliente", ["balance", "¿Cuánto debe el cliente?"]],
  ["alma demostracion", ["person", "Alma Demostración"]],
  ["cuanto me debe alma demostracion", ["named", "¿Cuánto me debe Alma Demostración?"]],
  ["y su saldo", ["balance", "¿Y su saldo?"]],
]);

let lab: ReturnType<typeof openShadow> | undefined;
let attempts = 0;
let running = false;
type Stage = "initial" | "need_customer" | "selected";

export async function voiceDemoEnabled() {
  return !glmPrimaryStatus(process.env).enabled
    && process.env.NODE_ENV === "development" && process.env.VARK_AI_MODE === "shadow"
    && process.env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321"
    && !process.env.VARK_DEV_TUNNEL_HOST?.trim() && await isLoopbackRequest();
}

export async function demoReply(text: string, stage: unknown): Promise<{ reply: Reply; stage: Stage }> {
  const previous = stage === "need_customer" || stage === "selected" ? stage : "initial";
  const respond = (message: string, next: Stage = previous, error = false) => ({ reply: { message, ...(error && { error }) }, stage: next });
  const key = typeof text === "string" && text.length <= 500
    ? text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z ]/g, "").trim().replace(/\s+/g, " ") : "";
  const fixture = prompts.get(key);
  if (!fixture) return respond("Usa una frase de la demo. Prueba «¿Cuánto me debe?»");
  if (running || attempts >= 24) return respond("La demo está ocupada o llegó a su límite. Intenta más tarde.", previous, true);
  const [kind, transcript] = fixture;
  running = true;
  attempts++;
  try {
    const shadow = await (lab ??= openShadow(process.env, fetch, { budget: 0.01, parallel: 1 }));
    if (!("interpret" in shadow) || !shadow.interpret) return respond("No pude conectar con GLM para la demo.", previous, true);
    const context = previous === "need_customer" ? "Se consultó un saldo y falta elegir el cliente ficticio."
      : previous === "selected" ? "La ficha ficticia de Alma Demostración está seleccionada." : null;
    const result = await interpretSemantics(shadow, { transcript, context, day: "2026-11-30" });
    if (!result.plan) return respond("GLM no pudo responder en esta demo. Intenta más tarde.", previous, true);
    if (kind === "greeting") return respond("¡Hola! Soy VARK. Podemos consultar el saldo de una ficha ficticia.");
    if ((kind === "balance" || kind === "named") && result.plan.i !== "balance") {
      return respond("¿Quieres consultar un saldo? Puedes decir «¿Cuánto me debe?»");
    }
    if (kind === "person" && previous === "initial") return respond("¿Quieres que consulte su saldo?", "selected");
    if (kind === "named" || kind === "person" || (kind === "balance" && previous === "selected")) {
      return respond("En el ejemplo, Alma Demostración tiene $180 de saldo pendiente.", "selected");
    }
    return respond("¿De quién quieres consultar el saldo? Prueba con Alma Demostración.", "need_customer");
  } catch {
    return respond("No pude completar la consulta de demostración.", previous, true);
  } finally {
    running = false;
  }
}
