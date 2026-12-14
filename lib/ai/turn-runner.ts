import "server-only";

import { cache } from "react";
import { readAgreementZone } from "@/lib/domain/agreements/store";
import { createSupabaseAdmin } from "@/lib/db/supabase/admin";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { isCustomerId } from "@/lib/domain/customers/rules";
import type { AssistantContext, OfferKind, Prepared, Reply, Slots } from "./contracts";
import { parseAssistantContext } from "./context";
import { domainRefusal } from "./domain";
import { interpretWithGlmBrain } from "./glm-brain";
import { maxInstruction, mexicoDay } from "./language";
import { classifyRisk, offerRisk } from "./risk";
import { runTool } from "./tools";

type Turn = { actor: string; session: string; turn: number; slots: Slots };

const baseError: Reply = { error: true, message: "No pude completar la solicitud. Intenta de nuevo." };
const blockedReply: Reply = {
  blocked: true,
  message:
    "VARK bloqueó esta instrucción. No ejecuta operaciones prohibidas, cambios de privilegios " +
    "ni autorizaciones por texto o voz. Las operaciones se autorizan solo desde VARK Confirm.",
};
const outOfScope: Reply = {
  error: true,
  reopen: true,
  message: "La conversación cambió de negocio o venció. Abre una conversación nueva.",
};

function proposalFrom(prepared: Prepared, data: unknown) {
  const offer = data as { id?: string; expiresAt?: string; digest?: string; risk?: string } | null;
  if (
    !offer ||
    !isCustomerId(offer.id) ||
    typeof offer.expiresAt !== "string" ||
    !/^[0-9a-f]{64}$/.test(offer.digest ?? "") ||
    offer.risk !== offerRisk[prepared.kind]
  ) {
    return undefined;
  }
  return {
    ...prepared.card,
    id: offer.id,
    expiresAt: offer.expiresAt,
    digest: offer.digest as string,
    kind: prepared.kind as OfferKind,
    risk: offer.risk as "medium" | "high",
  };
}

/**
 * Deduplica por solicitud HTTP la verificación de sesión y membresía del negocio activo
 * (sin modificar autenticación ni cachear entre solicitudes).
 */
export const authorizeBusinessForRequest = cache(async (business: string) => {
  const { supabase, user } = await requireWorkspaceUser("/app/inteligencia", AbortSignal.timeout(12_000));
  const memberships = await readMemberships(supabase, user.id);
  const active = isCustomerId(business) && memberships.data ? resolveActiveMembership(memberships.data, business) : undefined;
  return { supabase, user, active };
});

/**
 * Ejecuta un turno de VARK Intelligence validando sesión, negocio, cuota y alcance una sola vez.
 */
export async function executeIntelligenceTurn(
  business: string,
  scope: string,
  instruction: string,
  context?: AssistantContext,
): Promise<{ reply: Reply; actor?: string }> {
  if (!isCustomerId(scope) || typeof instruction !== "string" || !instruction.trim() || instruction.length > maxInstruction) {
    return { reply: { error: true, message: "Escribe una instrucción de hasta 500 caracteres." } };
  }

  const routeContext = parseAssistantContext(context);
  const { supabase, user, active } = await authorizeBusinessForRequest(business);
  if (!active) return { reply: outOfScope };

  // Paraleliza la reserva del turno con la lectura de zona horaria del negocio (ahorra 1 RTT a Supabase).
  const [reserved, zone] = await Promise.all([
    supabase.rpc("ai_reserve_turn", { p_business: business, p_scope: scope }),
    readAgreementZone(supabase, business),
  ]);

  if (reserved.error?.code === "PT429") {
    return { reply: { error: true, message: "Llegaste al límite de consultas. Espera un minuto e intenta de nuevo." }, actor: user.id };
  }
  if (reserved.error?.code === "PT409" || reserved.error?.code === "42501") {
    return { reply: outOfScope, actor: user.id };
  }
  const contextTurn = reserved.data as Turn | null;
  if (reserved.error || !contextTurn || contextTurn.actor !== user.id || !isCustomerId(contextTurn.session)) {
    return { reply: baseError, actor: user.id };
  }

  try {
    const day = mexicoDay(new Date(), zone.data?.agreement_time_zone);
    const t0 = performance.now();
    const { plan, scope: classification, telemetry, budgetExhausted, trace } = await interpretWithGlmBrain({
      instruction,
      day,
      section: routeContext?.section,
      slots: contextTurn.slots,
      preferDeterministic: true,
    });
    const interpretMs = Math.round((performance.now() - t0) * 100) / 100;

    // Sin presupuesto de GLM, el intérprete determinista sigue atendiendo lo que reconoce (propuestas y consultas,
    // siempre con VARK Confirm). Si tampoco lo reconoce, se explica qué sigue funcionando en lugar de un error genérico.
    if (budgetExhausted && plan.kind !== "intent" && plan.kind !== "clarify" && plan.kind !== "cancel" && plan.kind !== "choice" && plan.kind !== "blocked") {
      return {
        actor: user.id,
        reply: {
          message: "El intérprete avanzado llegó a su límite de gasto autorizado. Sigo atendiendo instrucciones directas, "
            + "como «Cobra 300 pesos a Carlos» o «¿Cuánto me debe Ana?».",
        },
      };
    }

    // Registro técnico sin transcripciones, nombres, conceptos ni montos: solo etapa, motivo y nombres de campos.
    console.info("[intelligence] clasificación", {
      scope: classification,
      op: plan.kind === "intent" ? plan.intent.operation : plan.kind,
      mode: telemetry.mode,
      glmError: telemetry.error,
      budget: budgetExhausted ? "exhausted" : undefined,
      ms: telemetry.ms ?? interpretMs,
      stage: trace?.stage,
      reason: trace?.reason,
      fields: trace?.fields,
      missing: trace?.missing,
      context: trace?.context?.split(":")[0],
    });

    if (classification === "out_of_scope") {
      return {
        actor: user.id,
        reply:
          plan.kind === "blocked"
            ? blockedReply
            : { message: domainRefusal(routeContext?.section), audioPhraseId: "scope_outside_vark" },
      };
    }
    if (plan.kind === "reply") return { actor: user.id, reply: { message: plan.message } };

    const server = createSupabaseAdmin();
    if (!server) {
      return {
        actor: user.id,
        reply: { error: true, message: "Intelligence requiere la configuración administrativa de Supabase en el servidor." },
      };
    }
    const started = await server.rpc("ai_begin_classified_turn", {
      p_business: business,
      p_scope: scope,
      p_actor: user.id,
      p_session: contextTurn.session,
      p_turn: contextTurn.turn,
      p_slots: contextTurn.slots,
    });
    if (started.error?.code === "PT409" || started.error?.code === "42501") return { actor: user.id, reply: outOfScope };
    const turn = started.data as Turn | null;
    if (started.error || !turn || turn.actor !== user.id || turn.session !== contextTurn.session) {
      return { actor: user.id, reply: baseError };
    }

    const { reply, slots, prepared } = await runTool(
      { supabase, business, day, slots: turn.slots, section: routeContext?.section },
      plan,
    );
    if (prepared && offerRisk[prepared.kind] !== classifyRisk(plan, turn.slots)) {
      return { actor: user.id, reply: baseError };
    }
    const priorTurns = plan.kind === "cancel" ? [] : Array.isArray(slots.turns) ? slots.turns : [];
    const activeOp = plan.kind === "intent" ? plan.intent.operation : slots.pending?.operation ?? slots.review?.operation;
    const nextTurns =
      plan.kind === "cancel"
        ? []
        : [
            ...priorTurns,
            { u: instruction.trim().slice(0, 140), a: reply.message.slice(0, 140), ...(activeOp ? { op: activeOp } : {}) },
          ].slice(-4);
    const nextSlots: Slots = { ...slots, ...(nextTurns.length ? { turns: nextTurns } : {}) };
    if (!nextTurns.length) delete nextSlots.turns;

    const saved = await server.rpc("ai_complete_turn", {
      p_business: business,
      p_actor: user.id,
      p_session: turn.session,
      p_scope: scope,
      p_turn: turn.turn,
      p_slots: nextSlots,
      p_kind: prepared?.kind ?? null,
      p_payload: prepared?.payload ?? null,
    });
    if (saved.error?.code === "PT409") return { actor: user.id, reply: outOfScope };
    if (saved.error) return { actor: user.id, reply: baseError };
    if (!prepared) return { actor: user.id, reply };
    const offer = proposalFrom(prepared, saved.data);
    return { actor: user.id, reply: offer ? { ...reply, offer } : baseError };
  } catch {
    return {
      actor: user.id,
      reply: { error: true, message: "No pude consultar los datos del negocio. Intenta de nuevo." },
    };
  }
}
