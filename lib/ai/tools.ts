import "server-only";

import type { createClient } from "@/lib/db/supabase/server";
import { checkoutUrl, decimalFromCents, toCents } from "@/lib/domain/checkout/rules";
import { customerUrl, normalizeCustomerText, isCustomerId, type Customer } from "@/lib/domain/customers/rules";
import { listCustomers, readCustomer } from "@/lib/domain/customers/store";
import { readRecentActivity } from "@/lib/domain/debts/dashboard";
import { debtUrl, exactAmount, mxn, paymentMethods, validDueDate } from "@/lib/domain/debts/rules";
import { debtOverview, listDebts, listPayments, readDebt } from "@/lib/domain/debts/store";
import { listRequests, readRequest, type PaymentRequest } from "@/lib/payments/requests";
import { peyLiveState } from "@/lib/payments/pey-server";
import { agreementUrl, decimal, divideSchedule, maxInstallments, reminderText, type Installment } from "@/lib/domain/agreements/rules";
import { listAgreements, readInstallments } from "@/lib/domain/agreements/store";
import { prepareAgreement } from "@/lib/domain/agreements/prepare";
import type { Choice, Reply, Slots, ToolResult } from "./contracts";
import { unsupportedReplyForSection, type AssistantSection } from "./context";
import { matchCustomerCandidates } from "./customer-match";
import { checkoutFollowUp, customerChoiceMessage, customerNotFoundMessage, debtFollowUp, resumeHint } from "./clarifications";
import { plain, previousWeek, shiftDay, type DraftIntent, type Operation, type Plan, type RelativeAmount } from "./language";

type Client = Awaited<ReturnType<typeof createClient>>;
/** `linkedCustomer`: ficha ya resuelta del borrador de cobro que se está completando (2.3). */
type Context = { supabase: Client; business: string; day: string; slots: Slots; section?: AssistantSection; linkedCustomer?: boolean };
type Tool = (context: Context, input: DraftIntent) => Promise<ToolResult>;

const maxOptions = 5;
const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" });
const dayLabel = (value: string) => date.format(new Date(value + "T00:00:00Z"));
const stamp = (value: string) => dateTime.format(new Date(value));
const author = (context: Context, reply: Reply, slots = context.slots): ToolResult => ({ reply, slots });
const cleanIntent = (intent: DraftIntent) => Object.fromEntries(Object.entries(intent).filter(([, value]) => value !== undefined)) as DraftIntent;
const normalizeName = (value?: string) => normalizeCustomerText(value).slice(0, 120);
const finish = (slots: Slots): Slots => ({
  customer: slots.customer,
  debt: slots.debt,
  recentDebts: slots.recentDebts,
  payment: slots.payment,
  sale: slots.sale,
  turns: slots.turns,
});
const cents = (value: string) => {
  const [integer, fraction = ""] = value.split(".");
  return BigInt(integer + fraction.padEnd(2, "0"));
};
function computeRelativeAmount(pendingAmount: string, relative: RelativeAmount): string | undefined {
  const total = cents(pendingAmount);
  if (total <= BigInt(0)) return undefined;
  if (relative === "half") {
    const half = (total + BigInt(1)) / BigInt(2);
    return half > BigInt(0) ? decimalFromCents(half) : undefined;
  }
  return decimalFromCents(total);
}

function clarify(context: Context, input: DraftIntent, message: string, missingFields?: string[]) {
  return author(context, { message }, {
    ...finish(context.slots),
    pending: cleanIntent(input),
    pendingQuestion: message,
    missingFields,
  });
}

function checked<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error || result.data === null || result.data === undefined) throw new Error("data_unavailable");
  return result.data;
}

function choices(context: Context, input: DraftIntent, type: NonNullable<Slots["selection"]>["type"],
  options: { id: string; row: Choice }[], message: string): ToolResult {
  return author(context, { message, rows: options.map(option => option.row), choose: true }, {
    ...finish(context.slots), pending: cleanIntent(input), selection: { type, ids: options.map(option => option.id) },
  });
}

function customerRow(customer: Customer, business: string): Choice {
  const digits = customer.contact?.replace(/\D/g, "") ?? "";
  const detail = (digits.length >= 4 ? "Contacto ···· " + digits.slice(-4) + " · " : "") + "Ficha " + customer.id.slice(-6).toUpperCase();
  return { label: customer.name, detail, href: customerUrl(business, { vista: "detalle", cliente: customer.id }) };
}

async function resolveCustomer(context: Context, input: DraftIntent) {
  const { business, supabase, slots } = context;
  const name = normalizeName(input.customer);
  if (name) {
    const result = await listCustomers(supabase, business, name, 1, true);
    const matches = checked(result);
    const exact = matches.filter(row => plain(row.name) === plain(name));
    const candidates = exact.length ? exact : matches;
    const write = ["debt", "payment", "checkout", "agreementPromise", "agreementPlan", "agreementChange"].includes(input.operation);
    if (!candidates.length) {
      // Búsqueda fonética/aproximada acotada al directorio del negocio activo (nunca selecciona automáticamente).
      const directoryRes = await listCustomers(supabase, business, "", 1, true);
      const directoryRows = checked(directoryRes);
      const fuzzy = matchCustomerCandidates(name, directoryRows);
      if (fuzzy.candidates.length) {
        return {
          answer: choices(
            context,
            input,
            "customer",
            fuzzy.candidates.slice(0, maxOptions).map(row => ({ id: row.id, row: customerRow(row, business) })),
            fuzzy.candidates.length === 1
              ? `No encontré un registro exacto para «${name}». ¿Te refieres a ${fuzzy.candidates[0].name}?`
              : "Encontré fichas parecidas en este negocio. Elige la correcta o escribe el nombre completo.",
          ),
        };
      }
      // Nunca se crea un cliente automáticamente: se pregunta y, si acepta, se prepara el alta con su propia confirmación.
      return { answer: clarify(context, { ...input, customer: name }, customerNotFoundMessage(name), ["customer"]) };
    }
    if (candidates.length === 1 && (result.count ?? 0) <= matches.length && (!write || exact.length === 1)) return { customer: candidates[0] };
    return { answer: choices(context, input, "customer", candidates.slice(0, maxOptions).map(row => ({ id: row.id, row: customerRow(row, business) })),
      customerChoiceMessage(candidates.length, exact.length > 1)) };
  }
  if (!slots.customer) return { answer: clarify(context, input, "¿A qué cliente te refieres? Escribe su nombre.", ["customer"]) };
  const result = await readCustomer(supabase, business, slots.customer);
  if (result.error) throw new Error("data_unavailable");
  if (!result.data) {
    return { answer: clarify({ ...context, slots: { payment: slots.payment } }, input, "Esa ficha ya no está disponible. Escribe el nombre del cliente.", ["customer"]) };
  }
  return { customer: result.data };
}

const searchCustomer: Tool = async (context, input) => {
  const resolved = await resolveCustomer(context, input);
  if (resolved.answer) return resolved.answer;
  const customer = resolved.customer;
  return author(context, { message: "Encontré esta ficha en el negocio.", rows: [customerRow(customer, context.business)] },
    { ...finish(context.slots), customer: customer.id, debt: undefined });
};

const customerHistory: Tool = async (context, input) => {
  if (input.debtIndex !== undefined) {
    const indexedId = context.slots.recentDebts?.[input.debtIndex];
    if (!indexedId) {
      return clarify(context, { operation: "history" }, "Primero consulta los adeudos de un cliente para identificar cuál quieres revisar.");
    }
    const record = await readDebt(context.supabase, context.business, indexedId);
    if (record.error) throw new Error("data_unavailable");
    if (!record.data) {
      return clarify(context, { operation: "history" }, "Ese adeudo ya no está disponible. Vuelve a consultar la ficha del cliente.");
    }
    const debt = record.data;
    return author(context, {
      message: `El adeudo «${debt.concept}» de ${debt.client_name} vence el ${dayLabel(debt.due_date)} y tiene un saldo de ${mxn(debt.pending_amount)}.`,
      metrics: [
        { label: "Vencimiento", value: dayLabel(debt.due_date) },
        { label: "Saldo pendiente", value: mxn(debt.pending_amount) },
      ],
      link: { href: debtUrl(context.business, { folio: debt.id }), label: "Ver adeudo" },
    }, { ...finish(context.slots), customer: debt.client_id, debt: debt.id });
  }
  const resolved = await resolveCustomer(context, input);
  if (resolved.answer) return resolved.answer;
  const { supabase, business, slots } = context;
  const customer = resolved.customer;
  const [overviewRes, debtsRes] = await Promise.all([
    debtOverview(supabase, business, customer.id),
    listDebts(supabase, business, { customer: customer.id, size: maxOptions }),
  ]);
  const overview = checked(overviewRes);
  const debts = checked(debtsRes);
  const focus: Slots = {
    ...finish(slots),
    customer: customer.id,
    debt: slots.customer === customer.id ? slots.debt : debts[0]?.id,
    recentDebts: debts.map(debt => debt.id),
  };
  if (input.operation === "balance") {
    return author(context, { message: customer.name + " tiene " + mxn(overview.total_pending) + " de saldo pendiente.",
      metrics: [{ label: "Adeudos con saldo", value: String(overview.pending_count) },
        { label: "Vencidos", value: String(overview.overdue_count) }],
      link: { href: customerUrl(business, { vista: "detalle", cliente: customer.id }), label: "Abrir ficha" },
    }, focus);
  }
  const histories = await Promise.all(debts.slice(0, 3).map(debt => listPayments(supabase, business, debt.id, 1)));
  const rows = debts.map(debt => ({
    label: debt.concept,
    detail: "Saldo " + mxn(debt.pending_amount) + " · vence " + dayLabel(debt.due_date),
    href: debtUrl(business, { folio: debt.id }),
  }));
  const movements = histories.flatMap((result, index) => checked(result).slice(0, 2).map(payment => ({
    label: "Abono · " + mxn(payment.amount), detail: debts[index].concept + " · " + stamp(payment.paid_at),
    href: debtUrl(business, { folio: debts[index].id }),
  })));
  return author(context, { message: debts.length ? "Hasta cinco adeudos de " + customer.name + " por vencimiento y una muestra de sus abonos."
    : customer.name + " aún no tiene adeudos registrados.",
    metrics: [{ label: "Saldo vigente", value: mxn(overview.total_pending) }], rows: [...rows, ...movements],
    link: { href: customerUrl(business, { vista: "detalle", cliente: customer.id }), label: "Ver historial completo" },
  }, focus);
};

const overdue: Tool = async (context, input) => {
  if (input.upcoming) {
    const result = await listDebts(context.supabase, context.business,
      { openOnly: true, fromDue: context.day, size: maxOptions });
    const debts = checked(result);
    return author(context, {
      message: debts.length ? "Estos son los próximos " + debts.length + " vencimiento(s) pendientes." : "No hay vencimientos próximos registrados.",
      rows: debts.map(debt => ({ label: debt.client_name + " · " + debt.concept, detail: mxn(debt.pending_amount) + " · vence " + dayLabel(debt.due_date),
        href: debtUrl(context.business, { folio: debt.id }) })),
      link: { href: debtUrl(context.business, {}), label: "Ver adeudos" },
    });
  }
  const period = input.lastWeek ? previousWeek(context.day) : null;
  const result = await listDebts(context.supabase, context.business,
    { status: "vencido", fromDue: period?.from, untilDue: period?.until, size: maxOptions });
  const debts = checked(result);
  const window = period ? " con vencimiento entre el " + dayLabel(period.from) + " y el " + dayLabel(period.until) : "";
  return author(context, {
    message: debts.length ? "Hay " + (result.count ?? debts.length) + " adeudo(s) vencido(s)" + window + "." : "No hay adeudos vencidos" + window + ".",
    rows: debts.map(debt => ({ label: debt.client_name + " · " + debt.concept, detail: mxn(debt.pending_amount) + " · " + dayLabel(debt.due_date),
      href: debtUrl(context.business, { folio: debt.id }) })),
    link: { href: debtUrl(context.business, { estado: "vencido" }), label: "Ver adeudos" },
  });
};

const prepareCustomer: Tool = async (context, input) => {
  const name = normalizeCustomerText(input.customer);
  if (!name || [...name].length > 120) return clarify(context, input, "¿Cómo se llama el cliente? Escribe «se llama» y el nombre.");
  const found = checked(await listCustomers(context.supabase, context.business, name, 1, true));
  const duplicate = found.some(customer => plain(customer.name) === plain(name));
  return {
    ...author(context, { message: duplicate ? "Ya hay una ficha con ese nombre. Revisa si necesitas registrar otra."
      : "Revisa los datos del cliente antes de guardarlo." }),
    prepared: { kind: "customer", payload: { name }, card: { title: "Registrar cliente", customer: name, concept: "Alta de ficha", method: "Sin pago" } },
  };
};

const prepareDebt: Tool = async (context, input) => {
  const resolved = await resolveCustomer(context, input);
  if (resolved.answer) return resolved.answer;
  const customer = resolved.customer;
  const updated = { ...context, slots: { ...context.slots, customer: customer.id, debt: context.slots.customer === customer.id ? context.slots.debt : undefined } };
  const amount = exactAmount(input.amount ?? "");
  const concept = normalizeCustomerText(input.concept);
  const due = input.due ?? "";
  const next = { ...input, customer: undefined };
  // Conserva lo ya dicho (importe, concepto, vencimiento) y pregunta solo por lo que falta.
  const missing = { amount: !amount, concept: !concept || concept.length > 120, due: !validDueDate(due) };
  if (!amount) return clarify(updated, next, debtFollowUp(customer.name, missing), ["amount"]);
  if (!concept || concept.length > 120) return clarify(updated, next, debtFollowUp(customer.name, missing), missing.due ? ["concept", "due"] : ["concept"]);
  if (!validDueDate(due)) return clarify(updated, next, debtFollowUp(customer.name, missing), ["due"]);
  const overview = checked(await debtOverview(context.supabase, context.business, customer.id));
  return {
    ...author(updated, { message: "Revisa el adeudo. La confirmación lo registra en la ficha del cliente." }),
    prepared: { kind: "debt", payload: { customer: customer.id, amount, concept, due, balance: overview.total_pending },
      card: { title: "Registrar adeudo", customer: customer.name, concept, amount, method: "A crédito", details: "Vence el " + dayLabel(due),
        current: overview.total_pending, estimate: decimalFromCents(cents(overview.total_pending) + cents(amount)) } },
  };
};

async function resolveDebt(context: Context, input: DraftIntent, customer: Customer) {
  const { slots, supabase, business } = context;
  if (!input.debtConcept && slots.customer === customer.id && slots.debt) {
    const record = await readDebt(supabase, business, slots.debt);
    if (record.error) throw new Error("data_unavailable");
    if (record.data?.client_id === customer.id && record.data.status !== "pagado") return { debt: record.data };
  }
  const result = await listDebts(supabase, business, { customer: customer.id, openOnly: true, search: input.debtConcept, size: maxOptions });
  const debts = checked(result);
  const next = { ...input, customer: undefined };
  if (!debts.length) return { answer: clarify(context, { ...next, debtConcept: undefined }, "No encontré un adeudo con saldo para esa selección.") };
  if (debts.length === 1 && (!input.debtConcept || plain(debts[0].concept) === plain(input.debtConcept))) return { debt: debts[0] };
  return { answer: choices(context, next, "debt", debts.map(debt => ({ id: debt.id,
    row: { label: debt.concept, detail: mxn(debt.pending_amount) + " · vence " + dayLabel(debt.due_date) } })),
    debts.length === 1 ? "Confirma si quieres incluir este adeudo." : "Hay varios adeudos con saldo. Elige cuál quieres incluir.") };
}

const preparePayment: Tool = async (context, input) => {
  const resolved = await resolveCustomer(context, input);
  if (resolved.answer) return resolved.answer;
  const customer = resolved.customer;
  const scoped = { ...context, slots: { ...context.slots, customer: customer.id, debt: context.slots.customer === customer.id ? context.slots.debt : undefined } };
  const next = { ...input, customer: undefined };
  let amount = exactAmount(input.amount ?? "");
  if (!amount && !input.relativeAmount) return clarify(scoped, next, "¿Qué importe exacto recibió el negocio?", ["amount"]);
  const method = input.method;
  if (!method || method === "codi") return clarify(scoped, next, "¿Cómo recibiste el abono? Indica «en efectivo», «en transferencia» o «en otro».", ["method"]);
  const found = await resolveDebt(scoped, next, customer);
  if (found.answer) return found.answer;
  const debt = found.debt;
  if (!amount && input.relativeAmount) {
    amount = computeRelativeAmount(debt.pending_amount, input.relativeAmount) ?? null;
  }
  if (!amount) return clarify(scoped, next, "¿Qué importe exacto recibió el negocio?", ["amount"]);
  const remaining = cents(debt.pending_amount) - cents(amount);
  const updated = { ...scoped, slots: { ...scoped.slots, debt: debt.id } };
  if (remaining < BigInt(0)) return clarify(updated, { ...next, amount: undefined, relativeAmount: undefined }, "El abono supera el saldo de " + mxn(debt.pending_amount) + ". Indica otro importe.", ["amount"]);
  return {
    ...author(updated, { message: "Revisa el abono ya recibido. La confirmación lo aplica a este adeudo." }),
    prepared: { kind: "payment", payload: { customer: customer.id, debt: debt.id, amount, method, balance: debt.pending_amount },
      card: { title: "Registrar abono manual", customer: customer.name, concept: debt.concept, amount, method: paymentMethods[method],
        current: debt.pending_amount, estimate: decimalFromCents(remaining) } },
  };
};

const prepareCheckout: Tool = async (context, input) => {
  const knownSale = context.slots.sale;
  const contextualSale = input.composed && !input.amount && !input.concept && knownSale?.day === context.day
    && Boolean(knownSale.customer && knownSale.customer === context.slots.customer && !input.customer) ? knownSale : undefined;
  let amount = exactAmount(input.amount ?? contextualSale?.amount ?? "");
  let concept = normalizeCustomerText(input.concept ?? contextualSale?.concept);
  if (input.method === "transferencia" || input.method === "otro") {
    return clarify(context, { ...input, method: undefined }, "El punto de cobro admite efectivo y CoDi. Indica cuál quieres preparar.", ["method"]);
  }

  // Al completar un cobro («Quiero cobrarle a Juan» → «Son 350 por reparación») se conserva la ficha ya resuelta;
  // `resolveCustomer` la vuelve a leer por identificador dentro del negocio activo.
  const needsCustomer = Boolean(input.composed || input.debtOnly || input.relativeAmount || input.customer || context.linkedCustomer);
  const resolved = needsCustomer ? await resolveCustomer(context, input) : null;
  if (resolved?.answer) return resolved.answer;
  const customer = resolved?.customer;
  const next = { ...input, customer: undefined, concept, amount: amount ?? undefined };
  const scoped = { ...context, slots: { ...context.slots, customer: customer?.id,
    debt: context.slots.customer === customer?.id ? context.slots.debt : undefined } };
  if (!amount && input.relativeAmount && customer) {
    const foundRelative = await resolveDebt(scoped, { ...next, debtOnly: true }, customer);
    if (foundRelative.answer) return foundRelative.answer;
    const computed = computeRelativeAmount(foundRelative.debt.pending_amount, input.relativeAmount);
    if (computed) {
      amount = computed;
      concept = foundRelative.debt.concept;
      next.amount = computed;
      next.concept = concept;
      next.debtOnly = true;
      scoped.slots = { ...scoped.slots, debt: foundRelative.debt.id };
    }
  }
  const invalidConcept = !input.debtOnly && !next.debtOnly && concept.length > 120;
  if (!amount || invalidConcept) {
    if (input.debtOnly || next.debtOnly) {
      return clarify(scoped, next, "Indica el importe exacto que quieres solicitar para el adeudo.", ["amount"]);
    }
    // Pregunta solo por lo que falta; con cliente identificado se pide primero el importe (2.3).
    const missing = { amount: !amount, concept: invalidConcept };
    const fields = missing.amount ? (missing.concept && !customer ? ["amount", "concept"] : ["amount"]) : ["concept"];
    return clarify(scoped, next, checkoutFollowUp(customer?.name, missing, input.method === "codi"), fields);
  }
  const effectiveDebtOnly = Boolean(input.debtOnly || next.debtOnly);
  const method = input.method;
  if ((input.composed || effectiveDebtOnly) && method !== "codi") {
    return clarify(scoped, { ...next, method: undefined }, "Este borrador vincula un adeudo. Si quieres prepararlo con CoDi, escribe «en CoDi».", ["method"]);
  }

  let allocation: string | undefined;
  let debt: string | undefined;
  let current: string | undefined;
  if ((input.composed || effectiveDebtOnly) && customer) {
    const found = await resolveDebt(scoped, next, customer);
    if (found.answer) return found.answer;
    allocation = effectiveDebtOnly ? amount : input.allocation ? exactAmount(input.allocation) ?? undefined : found.debt.pending_amount;
    if (effectiveDebtOnly) concept = found.debt.concept;
    debt = found.debt.id;
    current = found.debt.pending_amount;
    if (!allocation || cents(allocation) > cents(current)) {
      return clarify(scoped, next, "La parte del adeudo supera el saldo de " + mxn(current) + ". Indica cuánto debe aplicarse al adeudo en un nuevo mensaje de cobro.");
    }
  }

  const total = (effectiveDebtOnly ? BigInt(0) : toCents(amount) ?? BigInt(0)) + (allocation ? cents(allocation) : BigInt(0));
  if (total > BigInt("99999999999999")) return clarify(scoped, next, "El total supera el importe que admite el punto de cobro.");
  if (method === "codi") {
    const live = peyLiveState();
    if (live.enabled && live.config.pilotBusinessId === context.business.toLowerCase() && total > cents(live.config.maxAmount)) {
      return author(scoped, {
        error: true,
        message: "El límite por cobro CoDi es " + mxn(live.config.maxAmount) + ". Indica un importe menor o igual al límite.",
      });
    }
  }
  const payload: Record<string, string> = { amount, concept };
  if (customer) payload.customer = customer.id;
  if (method) payload.method = method;
  if (effectiveDebtOnly) payload.debtOnly = "true";
  if (allocation && debt && current !== undefined) Object.assign(payload, { allocation, debt, balance: current });
  return {
    ...author(scoped, {
      message: method === "codi"
        ? "Revisa los datos del cobro CoDi. Al confirmar en VARK Confirm se generará el código QR."
        : "Revisa el borrador. Al confirmarlo podrás continuar en el punto de cobro.",
    }, { ...finish(scoped.slots), sale: effectiveDebtOnly ? scoped.slots.sale : { amount, concept, customer: customer?.id, day: context.day } }),
    prepared: { kind: "checkout", payload, card: {
      title: input.composed ? "Preparar cobro compuesto" : method === "codi" ? "Preparar solicitud CoDi" : "Preparar cobro",
      customer: customer?.name, concept: concept || "Sin concepto", amount: decimalFromCents(total),
      method: method === "codi" ? "CoDi · borrador" : method === "efectivo" ? "Efectivo · borrador" : "Por elegir en Cobros",
      current, estimate: allocation && current ? decimalFromCents(cents(current) - cents(allocation)) : undefined,
      details: allocation ? (effectiveDebtOnly ? "Al adeudo " : "Venta " + mxn(amount) + " · al adeudo ") + mxn(allocation) : undefined,
      breakdown: allocation ? [
        ...(effectiveDebtOnly ? [] : [{ label: concept ? "Venta · " + concept : "Venta sin concepto", amount }]),
        { label: "Al adeudo · " + (effectiveDebtOnly ? concept : "saldo anterior"), amount: allocation },
      ] : undefined,
    } },
  };
};

const statusLabels: Record<string, string> = {
  pending: "Pendiente", processing: "En verificación", confirmed: "Confirmado por VARK Verify", expired: "Vencido",
  failed: "Fallido", cancelled: "Cancelado", review: "En revisión",
};

function describeStatus(context: Context, request: PaymentRequest): ToolResult {
  const local = request.provider === "local";
  const verifiedConfirmed = request.state === "confirmed" && !local;
  const state = request.state === "confirmed" && local ? "Confirmado · Simulación local" : statusLabels[request.state] ?? "Sin estado disponible";
  return author(context, {
    message: state + ".", metrics: [{ label: "Importe solicitado", value: mxn(request.amount) },
      { label: "Referencia", value: request.reference }, ...(local ? [{ label: "Entorno", value: "Simulación local" }] : [])],
    link: { href: checkoutUrl(context.business, { pago: request.id }), label: "Consultar evidencia en Cobros" },
    ...(verifiedConfirmed ? { audioPhraseId: "payment_confirmed" as const } : {}),
  }, { ...finish(context.slots), payment: request.id });
}

const paymentStatus: Tool = async (context, input) => {
  const { supabase, business, slots } = context;
  if (input.reference) {
    if (!/^[a-z0-9-]{1,128}$/i.test(input.reference)) return clarify(context, input, "Escribe una referencia de pago válida.");
    const result = await supabase.from("payment_requests")
      .select("id,reference,state,provider,amount::text,confirmed_at")
      .eq("business_id", business).eq("reference", input.reference).limit(2).overrideTypes<PaymentRequest[], { merge: false }>();
    const rows = checked(result);
    if (!rows.length) return clarify(context, { ...input, reference: undefined }, "No encontré una solicitud con esa referencia.");
    if (rows.length === 1) return describeStatus(context, rows[0]);
    return choices(context, { ...input, reference: undefined }, "payment", rows.map(request => ({
      id: request.id, row: { label: request.reference, detail: mxn(request.amount) + (request.provider === "local" ? " · Simulación local" : "") },
    })), "La referencia aparece en varias solicitudes. Elige cuál quieres consultar.");
  }
  if (slots.payment) {
    const result = await supabase.from("payment_requests")
      .select("id,reference,state,provider,amount::text,confirmed_at")
      .eq("business_id", business).eq("id", slots.payment).maybeSingle().overrideTypes<PaymentRequest, { merge: false }>();
    if (result.error) throw new Error("data_unavailable");
    if (result.data) return describeStatus(context, result.data);
  }
  const requests = checked(await listRequests(supabase, business, 1)).slice(0, maxOptions);
  if (requests.length === 1) return describeStatus(context, requests[0]);
  if (!requests.length) return author(context, { message: "Este negocio todavía no tiene solicitudes de pago digital." });
  return choices(context, input, "payment", requests.map(request => ({
    id: request.id, row: { label: request.reference, detail: mxn(request.amount) + (request.provider === "local" ? " · Simulación local" : "") },
  })), "¿Qué solicitud quieres revisar? Elige una de las recientes o escribe «estado del pago» y la referencia.");
};

type Income = { sales: string; payments: string; total: string };
const sumDecimal = (values: string[]) => decimalFromCents(values.reduce((acc, val) => acc + cents(val || "0.00"), BigInt(0)));

const debtorRankings: Tool = async (context, input) => {
  const { supabase, business } = context;
  const [debtsRes, overviewRes] = await Promise.all([
    listDebts(supabase, business, { openOnly: true, size: 100 }),
    debtOverview(supabase, business),
  ]);
  const openDebts = checked(debtsRes);
  const overview = checked(overviewRes);
  if (!openDebts.length) {
    return author(context, {
      message: "No hay clientes con saldo pendiente en este momento.",
      metrics: [{ label: "Saldo por cobrar", value: mxn(overview.total_pending) }],
    });
  }
  const byCustomer = new Map<string, { id: string; name: string; total: bigint; count: number; overdue: number; nextDue: string }>();
  for (const row of openDebts) {
    const existing = byCustomer.get(row.client_id);
    const amount = cents(row.pending_amount);
    const isOverdue = row.status === "vencido";
    if (!existing) {
      byCustomer.set(row.client_id, {
        id: row.client_id,
        name: row.client_name,
        total: amount,
        count: 1,
        overdue: isOverdue ? 1 : 0,
        nextDue: row.due_date,
      });
    } else {
      existing.total += amount;
      existing.count += 1;
      if (isOverdue) existing.overdue += 1;
      if (row.due_date < existing.nextDue) existing.nextDue = row.due_date;
    }
  }
  const sorted = [...byCustomer.values()].sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : a.nextDue.localeCompare(b.nextDue)));
  const isRanking = input.operation === "topDebtors";
  const top = sorted[0];
  const rows: Choice[] = sorted.slice(0, maxOptions).map(entry => ({
    label: entry.name + " · " + mxn(decimalFromCents(entry.total)),
    detail: entry.count + (entry.count === 1 ? " adeudo pendiente" : " adeudos pendientes")
      + (entry.overdue ? " (" + entry.overdue + " vencido" + (entry.overdue > 1 ? "s" : "") + ")" : "")
      + " · próx. " + dayLabel(entry.nextDue),
    href: customerUrl(business, { vista: "detalle", cliente: entry.id }),
  }));
  return author(context, {
    message: isRanking
      ? `${top.name} es quien más te debe con ${mxn(decimalFromCents(top.total))} (${sorted.length} cliente(s) con saldo abierto).`
      : `Tienes ${sorted.length} cliente(s) con saldo pendiente por un total de ${mxn(overview.total_pending)}.`,
    metrics: isRanking
      ? [
          { label: "Mayor saldo", value: top.name + " · " + mxn(decimalFromCents(top.total)) },
          { label: "Saldo total", value: mxn(overview.total_pending) },
          { label: "Clientes pendientes", value: String(sorted.length) },
        ]
      : [
          { label: "Clientes con saldo", value: String(sorted.length) },
          { label: "Saldo por cobrar", value: mxn(overview.total_pending) },
          { label: "Adeudos vencidos", value: String(overview.overdue_count) },
        ],
    rows,
    link: { href: debtUrl(business, {}), label: "Ver adeudos" },
  });
};

const businessReport: Tool = async (context, input) => {
  const { supabase, business, day } = context;
  const summary = input.operation === "summary";
  const recentWindow = input.operation === "income" && (input.period === "recent" || input.lastWeek || input.period === "last_week");
  const recentDays = recentWindow ? Array.from({ length: 7 }, (_, index) => shiftDay(day, -index)) : [];

  const [income, receivables, activity, recentIncomes] = await Promise.all([
    summary || input.operation === "income" ? supabase.rpc("ai_income_day", { p_business: business, p_day: day }) : null,
    summary || input.operation === "receivables" ? debtOverview(supabase, business) : null,
    summary || input.operation === "activity" ? readRecentActivity(supabase, business) : undefined,
    recentWindow ? Promise.all(recentDays.map(targetDay => supabase.rpc("ai_income_day", { p_business: business, p_day: targetDay }))) : null,
  ]);
  if (activity === null) throw new Error("data_unavailable");
  const amounts = income ? checked(income) as Income : null;
  const pending = receivables ? checked(receivables) : null;
  const weekTotals = recentIncomes ? recentIncomes.map(res => checked(res) as Income) : null;
  const weekTotal = weekTotals ? sumDecimal(weekTotals.map(entry => entry.total)) : null;
  const weekSales = weekTotals ? sumDecimal(weekTotals.map(entry => entry.sales)) : null;
  const weekPayments = weekTotals ? sumDecimal(weekTotals.map(entry => entry.payments)) : null;

  return author(context, {
    message: summary ? "Corte del " + dayLabel(day) + ". Los cobros pendientes quedan fuera del ingreso registrado."
      : weekTotal !== null ? "Cobros registrados en los últimos 7 días (incluyendo hoy " + dayLabel(day) + ")."
      : income ? "Ingresos registrados el " + dayLabel(day) + "."
      : receivables ? "Saldo pendiente del negocio al momento de la consulta."
      : activity?.length ? "Últimos registros de adeudos y abonos." : "Todavía no hay actividad de adeudos o abonos.",
    metrics: [
      ...(weekTotal !== null && weekSales !== null && weekPayments !== null ? [
        { label: "Cobrado (7 días)", value: mxn(weekTotal) },
        { label: "Ventas (7 días)", value: mxn(weekSales) },
        { label: "Abonos (7 días)", value: mxn(weekPayments) },
      ] : []),
      ...(amounts ? [{ label: "Ingreso de hoy", value: mxn(amounts.total) },
        { label: "Ventas y servicios", value: mxn(amounts.sales) }, { label: "Abonos netos", value: mxn(amounts.payments) }] : []),
      ...(pending ? [{ label: "Saldo por cobrar", value: mxn(pending.total_pending) },
        { label: "Adeudos pendientes", value: String(pending.pending_count) },
        { label: "Adeudos vencidos", value: String(pending.overdue_count) }] : []),
    ],
    rows: activity?.map(entry => ({ label: entry.customer + " · " + entry.concept,
      detail: (entry.reversal ? "Reversión de abono" : entry.method ? "Abono" : "Adeudo") + " · " + mxn(entry.amount) + " · " + stamp(entry.date),
      href: debtUrl(business, { folio: entry.debtId }) })),
  });
};

const agreementAgenda: Tool = async (context, input) => {
  const mode = input.operation === "agreementToday" ? "today" : "overdue";
  const result = await listAgreements(context.supabase, context.business, { mode, size: maxOptions });
  return author(context, { message: (result.count ?? 0) + (mode === "today" ? " acuerdo(s) con cuotas pendientes para hoy." : " acuerdo(s) vencido(s)."),
    rows: checked(result).map(item => ({ label: item.client_name + " · " + item.concept,
      detail: mxn(item.outstanding) + " por cumplir", href: agreementUrl(context.business, { acuerdo: item.id }) })),
    link: { label: "Abrir agenda", href: agreementUrl(context.business, { estado: mode }) },
  });
};

const agreementForCustomer: Tool = async (context, input) => {
  const resolved = await resolveCustomer(context, input);
  if (resolved.answer) return resolved.answer;
  const { customer } = resolved;
  const scoped: Context = { ...context, slots: { ...context.slots, customer: customer.id,
    debt: context.slots.customer === customer.id ? context.slots.debt : undefined } };
  const next = { ...input, customer: undefined };
  const editing = input.operation === "agreementChange";
  if (editing || input.operation === "agreementReminder") {
    const result = await listAgreements(context.supabase, context.business, { customer: customer.id, debt: scoped.slots.debt, mode: "active", size: maxOptions });
    const agreements = checked(result);
    if (!agreements.length) return clarify(scoped, next, "No encontré un acuerdo activo para esa selección.");
    if (agreements.length > 1 || (result.count ?? 0) > 1) return choices(scoped, next, "debt", agreements.map(item => ({ id: item.debt_id,
      row: { label: item.concept, detail: mxn(item.outstanding) + " por cumplir" } })), "Hay varios acuerdos activos. Elige el adeudo del acuerdo.");
    const agreement = agreements[0];
    const current = { ...scoped, slots: { ...scoped.slots, debt: agreement.debt_id } };
    const installments = checked(await readInstallments(context.supabase, context.business, agreement.id));
    const unpaid = installments.filter(item => cents(item.paid) < cents(item.amount));
    const nextDue = unpaid[0];
    if (!nextDue) return author(current, { message: "El acuerdo ya se cumplió." });
    const detail = agreementUrl(context.business, { acuerdo: agreement.id });
    if (!editing) {
      const suggestion = reminderText(customer.name, mxn(decimal(cents(nextDue.amount) - cents(nextDue.paid))), nextDue.due_on, "friendly");
      return author(current, { message: suggestion, link: { href: detail + "&recordatorio=1#recordatorio", label: "Editar recordatorio" } });
    }
    if (unpaid.length > 1) return author(current, { message: "Este plan tiene varias cuotas pendientes. Revisa las fechas y los importes en su calendario.",
      link: { href: detail + "#editar-acuerdo", label: "Reprogramar calendario" } });
    if (!input.due || input.due < context.day) return clarify(current, { ...next, due: undefined }, "¿Cuál es la nueva fecha prometida? Indica un día desde hoy.");
    const debt = checked(await readDebt(context.supabase, context.business, agreement.debt_id));
    const resultDraft = prepareAgreement({ action: "reschedule", agreement, debt, kind: "promise", notes: agreement.notes ?? "", today: context.day,
      schedule: [{ due: input.due, amount: decimal(cents(nextDue.amount) - cents(nextDue.paid)) }] });
    return resultDraft.prepared ? { ...author(current, { message: "Revisa la nueva fecha del compromiso antes de autorizar." }), prepared: resultDraft.prepared }
      : clarify(current, next, resultDraft.error ?? "Revisa los datos del acuerdo.");
  }

  const found = await resolveDebt(scoped, next, customer);
  if (found.answer) return found.answer;
  const debt = found.debt;
  const current = { ...scoped, slots: { ...scoped.slots, debt: debt.id } };
  const existing = checked(await listAgreements(context.supabase, context.business, { debt: debt.id, mode: "active", size: 1 }))[0];
  if (existing) return author(current, { message: "Ese adeudo ya tiene un acuerdo activo. Puedes reprogramarlo desde la ficha.",
    link: { href: agreementUrl(context.business, { acuerdo: existing.id }), label: "Ver acuerdo" } });
  const kind = input.operation === "agreementPlan" ? "plan" : "promise";
  let schedule: Installment[];
  if (kind === "promise") {
    const amount = exactAmount(input.amount ?? "");
    if (!amount) return clarify(current, next, "¿Cuánto se comprometió a abonar? Indica el importe exacto.");
    if (!input.due || input.due < context.day) return clarify(current, { ...next, due: undefined }, "¿Para qué fecha prometió pagar?");
    schedule = [{ due: input.due, amount }];
  } else {
    const count = Number(input.agreementCount);
    if (!Number.isInteger(count) || count < 2 || count > maxInstallments) return clarify(current, next, "¿En cuántos abonos? Elige de 2 a 24.");
    if (!input.frequency || !input.due || input.due < context.day) return clarify(current, next,
      "Indica la frecuencia y cuándo empieza. Por ejemplo, «semanal desde el viernes».");
    schedule = divideSchedule(debt.pending_amount, input.due, count, input.frequency);
  }
  const result = prepareAgreement({ action: "create", debt, today: context.day, kind, schedule, notes: "" });
  return result.prepared ? { ...author(current, { message: "Revisa las fechas y los importes antes de registrar el compromiso." }), prepared: result.prepared }
    : clarify(current, kind === "promise" ? { ...next, amount: undefined } : next, result.error ?? "Revisa los datos del acuerdo.");
};

const tools: Record<Operation, Tool> = {
  search: searchCustomer, history: customerHistory, balance: customerHistory, overdue,
  topDebtors: debtorRankings, pendingCustomers: debtorRankings,
  customers: prepareCustomer, debt: prepareDebt, payment: preparePayment,
  checkout: prepareCheckout, status: paymentStatus,
  income: businessReport, receivables: businessReport, activity: businessReport, summary: businessReport,
  agreementToday: agreementAgenda, agreementOverdue: agreementAgenda, agreementPromise: agreementForCustomer,
  agreementPlan: agreementForCustomer, agreementChange: agreementForCustomer, agreementReminder: agreementForCustomer,
};

async function runIntent(context: Context, input: DraftIntent) {
  const result = await tools[input.operation](context, input);
  if (result.prepared) result.slots = { ...result.slots, review: cleanIntent(input) };
  return result;
}

async function runSelection(context: Context, index: number): Promise<ToolResult> {
  const { slots } = context;
  const id = slots.selection?.ids[index];
  const pending = slots.pending;
  if (!isCustomerId(id) || !slots.selection || !pending) return author(context, { message: "Esa opción ya no está disponible. Vuelve a indicar qué quieres consultar." });
  if (slots.selection.type === "payment") {
    const result = await readRequest(context.supabase, context.business, id);
    return describeStatus(context, checked(result.request));
  }
  const field = slots.selection.type;
  return runIntent({ ...context, slots: { ...finish(slots), [field]: id, ...(field === "customer" ? { debt: undefined } : {}) } },
    { ...pending, customer: undefined, ...(field === "debt" ? { debtConcept: undefined } : {}) });
}

export function runTool(context: Context, plan: Plan): Promise<ToolResult> {
  if (plan.kind === "choice") return runSelection(context, plan.index);
  if (plan.kind === "reply") {
    const kept = plan.clearPending
      ? { customer: context.slots.customer, debt: context.slots.debt, payment: context.slots.payment, sale: context.slots.sale, turns: context.slots.turns }
      : context.slots;
    return Promise.resolve(author(context, { message: plan.message }, kept));
  }
  if (plan.kind === "cancel") return Promise.resolve(author(context, { message: "Entendido, dejé pendiente esa operación sin registrar nada." }, {}));
  if (plan.kind === "blocked") return Promise.resolve(author(context, { message: "Las operaciones se autorizan desde su tarjeta. Los pagos digitales dependen de la evidencia de VARK Verify." }, finish(context.slots)));
  if (plan.kind === "intent") {
    const slots = finish(context.slots);
    if (plan.intent.customer) {
      slots.customer = undefined;
      slots.debt = undefined;
    }
    if (plan.resume && plan.intent.operation === "customers") {
      // Alta coordinada: se prepara solo el cliente. La operación original queda guardada sin ejecutarse
      // y se retoma cuando el comerciante lo pide, con validación y VARK Confirm propios.
      const resume = cleanIntent(plan.resume);
      return runIntent({ ...context, slots }, plan.intent).then(result => result.prepared
        ? { ...result, reply: { ...result.reply, message: resumeHint(resume.operation, resume.amount) }, slots: { ...result.slots, resume } }
        : result);
    }
    return runIntent({ ...context, slots }, plan.intent);
  }
  const draft = context.slots.pending ?? context.slots.review;
  if (plan.kind === "clarify" && draft) {
    const validFields = Object.fromEntries(Object.entries(plan.fields).filter(([, value]) => value !== undefined));
    if (!Object.keys(validFields).length) return Promise.resolve(author(context, { message: "Indica el dato exacto que quieres corregir." }, finish(context.slots)));
    const slots = finish(context.slots);
    if (plan.fields.customer) {
      slots.customer = undefined;
      slots.debt = undefined;
    }
    // Un cobro pendiente sin nombre pero con ficha activa es el mismo cliente que ya se resolvió para ese borrador.
    const linkedCustomer = draft.operation === "checkout" && !draft.customer && !plan.fields.customer
      && Boolean(context.slots.customer) && Boolean(context.slots.pending ?? context.slots.review);
    return runIntent({ ...context, slots, linkedCustomer }, { ...draft, ...validFields });
  }
  return Promise.resolve(author(context, { message: unsupportedReplyForSection(context.section) }, finish(context.slots)));
}
