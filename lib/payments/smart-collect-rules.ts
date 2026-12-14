import { exactAmount, mxn } from "../domain/debts/rules.ts";
import { isCustomerId, normalizeCustomerText } from "../domain/customers/rules.ts";
import { peyConcept } from "../integrations/pey/client.ts";
import { normalizePublicConcept } from "./presentation.ts";
import type { Prepared } from "../ai/contracts.ts";

export type SmartCollectCustomer = { id: string; name: string; contact: string | null };
export type SmartCollectDebt = {
  id: string;
  client_id: string;
  client_name: string;
  concept: string;
  pending_amount: string;
  due_date: string;
  status: string;
};

export type SmartCollectInput = {
  mode: "independent" | "debt";
  customerId: string;
  debtId: string;
  amount: string;
  concept?: string;
  pilotMaxAmount?: string | null;
};

export type SmartCollectValidated = {
  mode: "independent" | "debt";
  customerId?: string;
  debtId?: string;
  amount: string;
  concept: string;
  debtBalance?: string;
};

const maxAmountCents = BigInt("99999999999999");
const centsPerPeso = BigInt(100);

function toCents(amount: string) {
  const exact = exactAmount(amount.trim());
  return exact === null ? null : BigInt(exact.replace(".", ""));
}

function decimalFromCents(cents: bigint) {
  return (cents / centsPerPeso).toString() + "." + (cents % centsPerPeso).toString().padStart(2, "0");
}

export function normalizeSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-MX")
    .replace(/\s+/g, " ")
    .trim();
}

export function filterSmartCollectCustomers(customers: SmartCollectCustomer[], query: string) {
  const needle = normalizeSearchText(query);
  if (!needle) return customers;
  const digits = needle.replace(/\D/g, "");
  return customers.filter((customer) => {
    const hayName = normalizeSearchText(customer.name);
    const hayContact = normalizeSearchText(customer.contact ?? "");
    if (hayName.includes(needle) || hayContact.includes(needle)) return true;
    if (digits.length >= 3) {
      const contactDigits = (customer.contact ?? "").replace(/\D/g, "");
      return contactDigits.includes(digits);
    }
    return false;
  });
}

export function formatCodiConcept(value: string) {
  const clean = normalizeCustomerText(value);
  return peyConcept(clean) || normalizePublicConcept(clean) || "";
}

export function validateSmartCollect(
  input: SmartCollectInput,
  customer: SmartCollectCustomer | null,
  debt: SmartCollectDebt | null,
): { error: string } | { data: SmartCollectValidated } {
  const mode = input.mode === "debt" ? "debt" : "independent";
  const amount = exactAmount(input.amount.trim());
  if (!amount) {
    return { error: "Ingresa un importe válido mayor a cero con hasta dos decimales." };
  }
  const amountCents = toCents(amount);
  if (amountCents === null || amountCents <= BigInt(0) || amountCents > maxAmountCents) {
    return { error: "El importe supera el máximo permitido." };
  }

  if (input.pilotMaxAmount) {
    const pilotCap = exactAmount(input.pilotMaxAmount.trim());
    const pilotCapCents = pilotCap ? toCents(pilotCap) : null;
    if (pilotCap && pilotCapCents !== null && amountCents > pilotCapCents) {
      return { error: `Durante el piloto, cada cobro CoDi admite hasta ${mxn(pilotCap)}.` };
    }
  }

  const enteredConcept = input.concept?.trim() ?? "";
  const concept = formatCodiConcept(enteredConcept);
  if (enteredConcept && !concept) {
    return { error: "Escribe un concepto con letras o números (máximo 40 caracteres visibles en CoDi)." };
  }

  if (mode === "debt") {
    if (!isCustomerId(input.debtId) || !debt) {
      return { error: "Selecciona un adeudo activo para vincular este cobro." };
    }
    const pendingCents = toCents(debt.pending_amount);
    if (debt.status === "pagado" || pendingCents === null || pendingCents <= BigInt(0)) {
      return { error: "Este adeudo ya está liquidado." };
    }
    if (input.customerId && input.customerId !== debt.client_id) {
      return { error: "El adeudo seleccionado pertenece a otro cliente." };
    }
    if (amountCents > pendingCents) {
      return { error: `El importe no puede superar el saldo actual de ${mxn(debt.pending_amount)}.` };
    }
    return {
      data: {
        mode: "debt",
        customerId: debt.client_id,
        debtId: debt.id,
        amount,
        concept,
        debtBalance: debt.pending_amount,
      },
    };
  }

  if (input.customerId && (!isCustomerId(input.customerId) || !customer)) {
    return { error: "El cliente seleccionado no está disponible en este negocio." };
  }

  return {
    data: {
      mode: "independent",
      customerId: customer?.id,
      amount,
      concept,
    },
  };
}

export function buildSmartCollectPrepared(
  validated: SmartCollectValidated,
  customerName: string | undefined,
  debtConcept: string | undefined,
): Prepared {
  const payload: Record<string, string> = {
    amount: validated.amount,
    concept: validated.concept,
    method: "codi",
  };
  if (validated.customerId) payload.customer = validated.customerId;

  if (validated.mode === "debt" && validated.debtId && validated.debtBalance !== undefined) {
    Object.assign(payload, {
      debt: validated.debtId,
      allocation: validated.amount,
      balance: validated.debtBalance,
      debtOnly: "true",
    });
    const nextBalance = decimalFromCents((toCents(validated.debtBalance) ?? BigInt(0)) - (toCents(validated.amount) ?? BigInt(0)));
    return {
      kind: "checkout",
      payload,
      card: {
        title: "Preparar solicitud CoDi",
        customer: customerName,
        concept: validated.concept || "Sin concepto",
        amount: validated.amount,
        method: "CoDi · borrador",
        current: validated.debtBalance,
        estimate: nextBalance,
        details: `Al adeudo · ${debtConcept ?? validated.concept}`,
        breakdown: [
          { label: `Al adeudo · ${debtConcept ?? validated.concept}`, amount: validated.amount },
        ],
      },
    };
  }

  return {
    kind: "checkout",
    payload,
    card: {
      title: "Preparar solicitud CoDi",
      customer: customerName,
      concept: validated.concept || "Sin concepto",
      amount: validated.amount,
      method: "CoDi · borrador",
    },
  };
}
