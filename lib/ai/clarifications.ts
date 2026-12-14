// Mensajes de aclaración de VARK Intelligence. Son texto de la aplicación: el modelo nunca los redacta.
// Funciones puras para poder evaluarlas sin base de datos.

import type { DraftIntent } from "./language.ts";

/**
 * Campos que cada herramienta exige antes de preparar una propuesta (reflejo de `tools.ts`).
 * `customer` se cumple con la ficha activa del servidor cuando la operación admite contexto.
 */
export function missingFields(intent: DraftIntent, hasActiveCustomer = false): string[] {
  const missing: string[] = [];
  const needCustomer = () => { if (!intent.customer && !hasActiveCustomer) missing.push("customer"); };
  const has = (field: keyof DraftIntent) => intent[field] !== undefined && intent[field] !== "";
  switch (intent.operation) {
    case "customers":
      if (!has("customer")) missing.push("customer");
      break;
    case "debt":
      needCustomer();
      for (const field of ["amount", "concept", "due"] as const) if (!has(field)) missing.push(field);
      break;
    case "payment":
      needCustomer();
      if (!has("amount") && !has("relativeAmount")) missing.push("amount");
      if (!has("method") || intent.method === "codi") missing.push("method");
      break;
    case "checkout":
      if (intent.debtOnly || intent.relativeAmount) needCustomer();
      if (!has("amount") && !has("relativeAmount")) missing.push("amount");
      if (!intent.debtOnly && !intent.relativeAmount && (intent.concept?.length ?? 0) > 120) missing.push("concept");
      break;
    case "agreementPromise":
      needCustomer();
      for (const field of ["amount", "due"] as const) if (!has(field)) missing.push(field);
      break;
    case "agreementPlan":
      needCustomer();
      for (const field of ["agreementCount", "frequency", "due"] as const) if (!has(field)) missing.push(field);
      break;
    case "agreementChange":
      needCustomer();
      if (!has("due")) missing.push("due");
      break;
    case "search": case "history": case "balance": case "agreementReminder":
      if (intent.debtIndex === undefined) needCustomer();
      break;
    default:
      break;
  }
  return missing;
}

/** Pregunta solo por lo que falta del cobro y menciona al cliente si ya se conoce. */
export function checkoutFollowUp(customerName: string | undefined, missing: { amount: boolean; concept: boolean }, codi: boolean) {
  const via = codi ? " con CoDi" : "";
  if (missing.amount && customerName) return `¿Qué importe quieres cobrarle a ${customerName}${via}?`;
  if (missing.amount && missing.concept) return `¿Qué importe y concepto quieres cobrar${via}?`;
  if (missing.amount) return `¿Cuál es el importe exacto del cobro${via}?`;
  return customerName ? `¿Qué concepto le ponemos al cobro de ${customerName}?` : "¿Qué concepto le ponemos al cobro?";
}

const countWords = ["", "un", "dos", "tres", "cuatro", "cinco"];

export function customerNotFoundMessage(name: string) {
  return `No encontré a ${name} entre tus clientes. ¿Quieres registrarlo?`;
}

/** Varias fichas para el nombre dictado. `sameName` indica que todas coinciden exactamente con el nombre. */
export function customerChoiceMessage(count: number, sameName: boolean) {
  if (count <= 1) return "Confirma si te refieres a esta ficha.";
  const words = countWords[count] ?? String(count);
  return sameName
    ? `Encontré ${words} clientes con ese nombre. ¿A cuál te refieres?`
    : `Encontré ${words} clientes que coinciden. ¿A cuál te refieres? También puedes escribir el nombre completo.`;
}

/** Pregunta solo por los datos que faltan del adeudo y menciona al cliente ya identificado. */
export function debtFollowUp(customerName: string, missing: { amount: boolean; concept: boolean; due: boolean }) {
  const of = customerName ? ` de ${customerName}` : "";
  if (missing.amount) return `¿Cuál es el importe exacto del adeudo${of}?`;
  if (missing.concept && missing.due) {
    return `¿Cuál es el concepto del adeudo${of} y cuándo vence? Por ejemplo «por reparación, vence el viernes».`;
  }
  if (missing.concept) return `¿Qué concepto le ponemos al adeudo${of}?`;
  return `¿Para qué fecha vence el adeudo${of}? Por ejemplo «vence mañana» o «vence el viernes».`;
}

export function resumeHint(operation: string, amount?: string) {
  if (operation !== "debt") return "Al autorizar el cliente, escribe «continúa» para seguir con la operación pendiente.";
  return amount
    ? `Revisa los datos del cliente. Después de autorizarlo, escribe «continúa» para preparar el adeudo de $${amount}.`
    : "Revisa los datos del cliente. Después de autorizarlo, escribe «continúa» para preparar el adeudo.";
}
