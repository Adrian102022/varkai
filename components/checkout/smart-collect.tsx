"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { DebtStatus, financialDate } from "@/components/debts/debt-display";
import { prepareConfirmationCue } from "@/components/confirm/confirmation-cue";
import { VarkConfirm } from "@/components/confirm/vark-confirm";
import { MotionAmount, MotionSpinner } from "@/components/motion/feedback";
import { useWorkspaceConnection } from "@/components/resilience/workspace-resilience";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionCard } from "@/components/ui/section-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { cancelOffer, confirmOffer, requestSmartCollectReview } from "@/lib/ai/actions";
import type { Proposal, Reply } from "@/lib/ai/contracts";
import { checkoutUrl, decimalFromCents, moneyFromCents, toCents } from "@/lib/domain/checkout/rules";
import { isCustomerId } from "@/lib/domain/customers/rules";
import { mxn } from "@/lib/domain/debts/rules";
import {
  filterSmartCollectCustomers,
  formatCodiConcept,
  type SmartCollectCustomer,
  type SmartCollectDebt,
} from "@/lib/payments/smart-collect-rules";
import type { ActivePaymentItem } from "@/lib/payments/requests";
import { canSendNow } from "@/lib/resilience/connection";
import { needsConnection, readOperationOutcome, waitingForReceipt, withDeadline } from "@/lib/resilience/operation";

type SmartCollectMode = "independent" | "debt";

export function SmartCollectForm({
  businessId,
  businessName,
  customers,
  debts,
  activePayments,
  verifyMode,
  coDiUnavailableReason,
  pilotMaxAmount,
  initialCustomerId,
  initialDebt,
  initialDebtUnavailableReason,
  newCustomerHref,
  fullCheckoutHref,
}: {
  businessId: string;
  businessName: string;
  customers: SmartCollectCustomer[];
  debts: SmartCollectDebt[];
  activePayments: ActivePaymentItem[];
  verifyMode?: "local" | "pey";
  coDiUnavailableReason?: string;
  pilotMaxAmount?: string | null;
  initialCustomerId?: string;
  initialDebt?: SmartCollectDebt | null;
  initialDebtUnavailableReason?: string;
  newCustomerHref: string;
  fullCheckoutHref: string;
}) {
  const router = useRouter();
  const { canSend, check } = useWorkspaceConnection();
  const reviewButton = useRef<HTMLButtonElement>(null);
  const lock = useRef(false);

  const resolvedInitialCustomerId = initialDebt?.client_id ?? (initialCustomerId && customers.some(c => c.id === initialCustomerId) ? initialCustomerId : "");
  const initialCustomerDebts = useMemo(
    () => debts.filter(item => item.client_id === resolvedInitialCustomerId),
    [debts, resolvedInitialCustomerId],
  );
  const defaultDebt = initialDebt && initialDebt.status !== "pagado"
    ? initialDebt
    : (initialCustomerId && initialCustomerDebts.length === 1 ? initialCustomerDebts[0] : null);

  const [customerId, setCustomerId] = useState(resolvedInitialCustomerId);
  const [customerSearch, setCustomerSearch] = useState("");
  const [collectMode, setCollectMode] = useState<SmartCollectMode>(defaultDebt ? "debt" : "independent");
  const [debtId, setDebtId] = useState(defaultDebt?.id ?? "");
  const [amount, setAmount] = useState(() => {
    if (!defaultDebt) return "";
    if (pilotMaxAmount) {
      const cap = toCents(pilotMaxAmount);
      const bal = toCents(defaultDebt.pending_amount);
      if (cap !== null && bal !== null && bal > cap) return pilotMaxAmount;
    }
    return defaultDebt.pending_amount;
  });
  const [concept, setConcept] = useState(() => (defaultDebt ? formatCodiConcept(defaultDebt.concept) : ""));
  const [replacePending, setReplacePending] = useState(false);
  const [error, setError] = useState("");
  const [errorLink, setErrorLink] = useState<{ href: string; label: string }>();
  const [preparing, startPrepare] = useTransition();
  const [authorizing, startAuthorize] = useTransition();
  const [review, setReview] = useState<{ scope: string; offer: Proposal }>();
  const [confirmResult, setConfirmResult] = useState<Reply>();

  const selectedCustomer = useMemo(
    () => customers.find(item => item.id === customerId) ?? null,
    [customers, customerId],
  );
  const filteredCustomers = useMemo(
    () => filterSmartCollectCustomers(customers, customerSearch),
    [customers, customerSearch],
  );
  const customerDebts = useMemo(
    () => (customerId ? debts.filter(item => item.client_id === customerId) : []),
    [debts, customerId],
  );
  const selectedDebt = useMemo(() => {
    if (collectMode !== "debt") return null;
    if (initialDebt && initialDebt.id === debtId && initialDebt.client_id === customerId) return initialDebt;
    return customerDebts.find(item => item.id === debtId) ?? null;
  }, [collectMode, customerDebts, customerId, debtId, initialDebt]);

  const pendingQrForDebt = useMemo(() => {
    if (!selectedDebt) return null;
    return activePayments.find(item =>
      item.request.debt_id === selectedDebt.id
      && (item.displayState === "pending" || item.displayState === "processing")
      && (!item.attempt || item.attempt.status === "created" || item.attempt.status === "started"),
    ) ?? null;
  }, [activePayments, selectedDebt]);

  const amountCents = toCents(amount);
  const balanceCents = selectedDebt ? toCents(selectedDebt.pending_amount) : null;
  const pilotCapCents = pilotMaxAmount ? toCents(pilotMaxAmount) : null;
  const exceedsBalance = Boolean(
    collectMode === "debt" && amountCents !== null && balanceCents !== null && amountCents > balanceCents,
  );
  const exceedsPilotCap = Boolean(
    amountCents !== null && pilotCapCents !== null && amountCents > pilotCapCents,
  );
  const sanitizedConcept = formatCodiConcept(concept);
  const estimatedAfterCents = (
    collectMode === "debt" && amountCents !== null && balanceCents !== null && amountCents <= balanceCents
  ) ? balanceCents - amountCents : null;

  const coDiAvailable = verifyMode !== undefined;
  const canReview = Boolean(
    coDiAvailable
    && canSend
    && !preparing
    && !authorizing
    && amountCents !== null
    && amountCents > BigInt(0)
    && !exceedsBalance
    && !exceedsPilotCap
    && (!concept.trim() || sanitizedConcept)
    && (collectMode === "independent" || Boolean(selectedDebt))
    && (!pendingQrForDebt || replacePending),
  );

  function selectCustomer(nextId: string) {
    setCustomerId(nextId);
    setCustomerSearch("");
    setError("");
    setErrorLink(undefined);
    setReplacePending(false);
    const nextDebts = debts.filter(item => item.client_id === nextId);
    if (nextDebts.length === 1) {
      const sole = nextDebts[0];
      setCollectMode("debt");
      setDebtId(sole.id);
      const cap = pilotMaxAmount ? toCents(pilotMaxAmount) : null;
      const bal = toCents(sole.pending_amount);
      setAmount(cap !== null && bal !== null && bal > cap ? pilotMaxAmount! : sole.pending_amount);
      setConcept(formatCodiConcept(sole.concept));
    } else if (nextDebts.length > 1) {
      setCollectMode("debt");
      setDebtId("");
      setAmount("");
      setConcept("");
    } else {
      setCollectMode("independent");
      setDebtId("");
    }
  }

  function clearCustomer() {
    setCustomerId("");
    setCollectMode("independent");
    setDebtId("");
    setReplacePending(false);
    setError("");
    setErrorLink(undefined);
  }

  function selectDebt(nextDebt: SmartCollectDebt) {
    setCollectMode("debt");
    setDebtId(nextDebt.id);
    setReplacePending(false);
    setError("");
    setErrorLink(undefined);
    const cap = pilotMaxAmount ? toCents(pilotMaxAmount) : null;
    const bal = toCents(nextDebt.pending_amount);
    setAmount(cap !== null && bal !== null && bal > cap ? pilotMaxAmount! : nextDebt.pending_amount);
    setConcept(formatCodiConcept(nextDebt.concept));
  }

  function handleModeChange(nextMode: SmartCollectMode) {
    setCollectMode(nextMode);
    setReplacePending(false);
    setError("");
    setErrorLink(undefined);
    if (nextMode === "independent") {
      setDebtId("");
      return;
    }
    if (customerDebts.length === 1) {
      selectDebt(customerDebts[0]);
    }
  }

  function handlePrepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || preparing || authorizing || !coDiAvailable) return;
    if (!canSendNow(canSend)) {
      setError(needsConnection);
      return;
    }
    if (exceedsBalance && selectedDebt) {
      setError(`El importe no puede superar el saldo actual de ${mxn(selectedDebt.pending_amount)}.`);
      return;
    }
    if (exceedsPilotCap && pilotMaxAmount) {
      setError(`Durante el piloto, cada cobro CoDi admite hasta ${mxn(pilotMaxAmount)}.`);
      return;
    }
    if (pendingQrForDebt && !replacePending) {
      setError("Ya existe un QR CoDi pendiente para este adeudo. Revísalo o confirma si deseas generar otro.");
      setErrorLink({ href: checkoutUrl(businessId, { pago: pendingQrForDebt.request.id }), label: "Ver QR pendiente" });
      return;
    }

    prepareConfirmationCue();
    const form = new FormData();
    form.set("collect_mode", collectMode);
    form.set("client", customerId);
    form.set("debt", collectMode === "debt" ? debtId : "");
    form.set("amount", amount.trim());
    form.set("concept", concept);
    form.set("confirm_replace_pending", replacePending ? "1" : "0");

    lock.current = true;
    setError("");
    setErrorLink(undefined);
    startPrepare(async () => {
      try {
        const response = await withDeadline(requestSmartCollectReview(businessId, form));
        if (response.reply.offer && response.scope) {
          setConfirmResult(undefined);
          setReview({ scope: response.scope, offer: response.reply.offer });
        } else {
          setError(response.reply.message);
          setErrorLink(response.reply.link);
        }
      } catch {
        check();
        setError("No pudimos preparar la revisión del cobro. Intenta de nuevo.");
      } finally {
        lock.current = false;
      }
    });
  }

  function closeReview() {
    const redirect = confirmResult?.redirectTo ?? confirmResult?.link?.href;
    setReview(undefined);
    setConfirmResult(undefined);
    if (redirect) {
      router.push(redirect);
      router.refresh();
      return;
    }
    requestAnimationFrame(() => reviewButton.current?.focus());
  }

  function handleConfirm(authorize: boolean) {
    if (!review || lock.current || authorizing) return;
    if (!canSendNow(canSend)) {
      setConfirmResult({ error: true, message: needsConnection });
      return;
    }
    lock.current = true;
    startAuthorize(async () => {
      try {
        if (authorize) {
          const reply = await withDeadline(
            confirmOffer(businessId, review.scope, review.offer.id, review.offer.digest),
            45_000,
          );
          setConfirmResult(reply);
          if (!reply.error && reply.redirectTo) {
            setReview(undefined);
            router.push(reply.redirectTo);
            router.refresh();
          }
        } else {
          const cancelled = await cancelOffer(businessId, review.scope, review.offer.id);
          if (cancelled.error) setError(cancelled.message);
          setReview(undefined);
          setConfirmResult(undefined);
          requestAnimationFrame(() => reviewButton.current?.focus());
        }
      } catch {
        check();
        setConfirmResult({ error: true, message: waitingForReceipt });
      } finally {
        lock.current = false;
      }
    });
  }

  async function handleRecovered() {
    if (!review) return;
    try {
      const outcome = await readOperationOutcome(businessId, "codi", review.offer.id);
      if (isCustomerId(outcome.id)) {
        const href = checkoutUrl(businessId, { pago: outcome.id });
        setReview(undefined);
        setConfirmResult(undefined);
        router.push(href);
        router.refresh();
      }
    } catch {
      /* El mensaje de VarkConfirm ya permite consultar el historial manualmente. */
    }
  }

  return (
    <div className="space-y-4">
      {initialDebtUnavailableReason && (
        <p role="alert" className="ui-alert ui-alert-error">{initialDebtUnavailableReason}</p>
      )}

      {!coDiAvailable ? (
        <SectionCard className="space-y-3 p-4 sm:p-5">
          <EmptyState
            title="Cobro rápido CoDi no disponible"
            description={coDiUnavailableReason ?? "Vuelve a abrir Cobros para consultar el estado de CoDi."}
            action={
              <Link href={fullCheckoutHref} className="ui-button ui-button-secondary">
                Registrar en efectivo o fiado
              </Link>
            }
          />
        </SectionCard>
      ) : (
        <form onSubmit={handlePrepare} noValidate className="vark-checkout-layout">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {verifyMode === "local" ? (
                <StatusBadge tone="warning">Simulación local · Sin operaciones bancarias</StatusBadge>
              ) : (
                <StatusBadge tone="info">CoDi con VARK Confirm y VARK Verify</StatusBadge>
              )}
              {pilotMaxAmount && (
                <span className="text-xs font-medium text-muted tabular-nums">
                  Piloto activo: tope {mxn(pilotMaxAmount)} por cobro
                </span>
              )}
            </div>
            <Link href={fullCheckoutHref} className="text-sm font-semibold text-action underline underline-offset-4">
              Efectivo, fiado o varios conceptos
            </Link>
          </div>

          <div className="vark-checkout-panels">
            {/* Paso 1: Cliente con búsqueda */}
            <SectionCard labelledBy="smart-collect-customer-title" className="space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="smart-collect-customer-title" className="text-lg font-semibold tracking-tight">1. Cliente</h2>
                <Link href={newCustomerHref} className="text-sm font-semibold text-action underline underline-offset-4">
                  + Nuevo cliente
                </Link>
              </div>

              {selectedCustomer ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-action/30 bg-mist px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted">Cliente seleccionado</p>
                    <p className="font-semibold text-ink [overflow-wrap:anywhere]">{selectedCustomer.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={clearCustomer}
                    className="ui-button ui-button-ghost"
                  >
                    Cambiar cliente
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <label className="block text-sm font-semibold">
                    Buscar cliente (opcional)
                    <input
                      type="search"
                      value={customerSearch}
                      onChange={event => setCustomerSearch(event.target.value)}
                      placeholder="Nombre o teléfono…"
                      className="ui-input mt-1.5 block w-full min-w-0"
                    />
                  </label>
                  <p className="text-xs text-muted">
                    Si no eliges cliente, se registrará como cobro independiente sin asignar ficha.
                  </p>
                  {customers.length > 0 && (
                    filteredCustomers.length > 0 ? (
                      <ul aria-label="Clientes disponibles" className="max-h-52 divide-y divide-line overflow-y-auto rounded-control border border-line bg-paper">
                        {filteredCustomers.slice(0, 8).map(customer => {
                          const openCount = debts.filter(item => item.client_id === customer.id).length;
                          return (
                            <li key={customer.id}>
                              <button
                                type="button"
                                onClick={() => selectCustomer(customer.id)}
                                className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus"
                              >
                                <span className="min-w-0 font-medium text-ink [overflow-wrap:anywhere]">{customer.name}</span>
                                <span className="shrink-0 text-xs text-muted tabular-nums">
                                  {openCount > 0 ? `${openCount} ${openCount === 1 ? "adeudo" : "adeudos"}` : "Sin adeudos"}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="rounded-control bg-subtle px-3 py-2 text-sm text-muted">
                        No encontramos clientes con «{customerSearch}».
                      </p>
                    )
                  )}
                </div>
              )}

              {/* Paso 2: Cobro independiente o vinculado a adeudo */}
              {selectedCustomer && (
                <div className="space-y-2.5 border-t border-line pt-3">
                  {customerDebts.length > 0 ? (
                    <>
                      <fieldset>
                        <legend className="mb-2 text-sm font-semibold">Tipo de cobro</legend>
                        <div className="grid grid-cols-2 gap-2">
                          {([
                            ["debt", "Abonar a adeudo"],
                            ["independent", "Cobro independiente"],
                          ] as const).map(([value, label]) => (
                            <label key={value} className="relative min-w-0">
                              <input
                                type="radio"
                                name="smart-collect-mode"
                                value={value}
                                checked={collectMode === value}
                                onChange={() => handleModeChange(value)}
                                className="peer sr-only"
                              />
                              <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-control border border-field px-2 text-center text-sm font-semibold hover:bg-subtle peer-checked:border-action peer-checked:bg-mist peer-checked:text-action peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-action">
                                {label}
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>

                      {collectMode === "debt" && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-muted">Elige el adeudo a cobrar</p>
                          <ul aria-label="Adeudos activos del cliente" className="space-y-2">
                            {customerDebts.map(debt => {
                              const selected = debt.id === debtId;
                              return (
                                <li key={debt.id}>
                                  <button
                                    type="button"
                                    onClick={() => selectDebt(debt)}
                                    aria-pressed={selected}
                                    className={
                                      "flex min-h-11 w-full flex-col gap-1 rounded-control border px-3 py-2.5 text-left text-sm transition "
                                      + (selected
                                        ? "border-action bg-mist text-ink"
                                        : "border-line bg-paper hover:bg-subtle")
                                    }
                                  >
                                    <div className="flex w-full items-baseline justify-between gap-2">
                                      <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{debt.concept}</span>
                                      <strong className="shrink-0 text-action tabular-nums">{mxn(debt.pending_amount)}</strong>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                                      <DebtStatus status={debt.status as "pendiente" | "parcial" | "vencido" | "pagado"} />
                                      <span>Vence <time dateTime={debt.due_date}>{financialDate(debt.due_date)}</time></span>
                                    </div>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-muted">
                      Este cliente no tiene adeudos activos. Se preparará un cobro independiente.
                    </p>
                  )}
                </div>
              )}
            </SectionCard>

            {/* Paso 3 y 4: Importe, saldo y concepto */}
            <SectionCard labelledBy="smart-collect-amount-title" className="space-y-3 p-4 sm:p-5">
              <h2 id="smart-collect-amount-title" className="text-lg font-semibold tracking-tight">2. Importe</h2>

              {selectedDebt && (
                <div className="rounded-control bg-mist px-3.5 py-2.5 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-muted">Saldo actual del adeudo</span>
                    <strong className="text-base text-action tabular-nums">{mxn(selectedDebt.pending_amount)}</strong>
                  </div>
                  {estimatedAfterCents !== null && (
                    <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-xs text-muted">
                      <span>Saldo estimado al confirmar pago</span>
                      <strong className="text-ink tabular-nums">{moneyFromCents(estimatedAfterCents)}</strong>
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-[minmax(0,0.45fr)_minmax(0,1fr)]">
                <label className="block min-w-0 text-sm font-semibold">
                  {collectMode === "debt" ? "Cantidad a aplicar (MXN)" : "Importe (MXN)"}
                  <input
                    name="amount"
                    value={amount}
                    onChange={event => {
                      setAmount(event.target.value);
                      setError("");
                      setErrorLink(undefined);
                    }}
                    inputMode="decimal"
                    placeholder="0.00"
                    aria-invalid={exceedsBalance || exceedsPilotCap}
                    className="ui-input mt-1.5 block w-full min-w-0 tabular-nums"
                  />
                </label>
                <label className="block min-w-0 text-sm font-semibold">
                  Concepto para CoDi (opcional)
                  <input
                    name="concept"
                    value={concept}
                    onChange={event => {
                      setConcept(event.target.value);
                      setError("");
                      setErrorLink(undefined);
                    }}
                    maxLength={40}
                    placeholder="Ej. Pago de pedido o abono"
                    className="ui-input mt-1.5 block w-full min-w-0"
                  />
                </label>
              </div>

              {selectedDebt && (
                <div className="flex flex-wrap gap-2">
                  {(!pilotCapCents || (balanceCents !== null && balanceCents <= pilotCapCents)) && (
                    <button
                      type="button"
                      onClick={() => setAmount(selectedDebt.pending_amount)}
                      className="ui-button ui-button-xs ui-button-xs-secondary"
                    >
                      Saldo completo ({mxn(selectedDebt.pending_amount)})
                    </button>
                  )}
                  {pilotMaxAmount && pilotCapCents !== null && balanceCents !== null && balanceCents > pilotCapCents && (
                    <button
                      type="button"
                      onClick={() => setAmount(pilotMaxAmount)}
                      className="ui-button ui-button-xs ui-button-xs-secondary"
                    >
                      Usar tope piloto ({mxn(pilotMaxAmount)})
                    </button>
                  )}
                </div>
              )}

              {exceedsBalance && selectedDebt && (
                <p role="alert" className="ui-alert ui-alert-error">
                  La cantidad a aplicar supera el saldo actual de {mxn(selectedDebt.pending_amount)}.
                </p>
              )}
              {!exceedsBalance && exceedsPilotCap && pilotMaxAmount && (
                <p role="alert" className="ui-alert ui-alert-error">
                  Durante el piloto, cada cobro CoDi admite hasta {mxn(pilotMaxAmount)}.
                </p>
              )}

              <p className="text-xs text-muted">
                {sanitizedConcept
                  ? <>Concepto visible en CoDi: <strong className="text-ink">{sanitizedConcept}</strong></>
                  : "Si agregas un concepto, usa hasta 40 caracteres."}
              </p>

              {/* Aviso de QR pendiente existente para el mismo adeudo */}
              {pendingQrForDebt && (
                <div role="status" className="space-y-2.5 rounded-control border border-warning-ink/30 bg-warning-bg p-3.5 text-sm text-warning-ink">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold">Ya existe un QR CoDi pendiente para este adeudo</p>
                      <p className="tabular-nums">
                        {mxn(pendingQrForDebt.request.amount)} · Ref. {pendingQrForDebt.request.reference}
                      </p>
                    </div>
                    {pendingQrForDebt.qrImage && (
                      // eslint-disable-next-line @next/next/no-img-element -- QR existente generado en servidor
                      <img
                        src={pendingQrForDebt.qrImage}
                        alt="QR CoDi pendiente para este adeudo"
                        width={64}
                        height={64}
                        className="size-16 shrink-0 rounded-control bg-white p-1 [image-rendering:pixelated]"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={checkoutUrl(businessId, { pago: pendingQrForDebt.request.id })}
                      className="ui-button ui-button-secondary"
                    >
                      Ver QR pendiente
                    </Link>
                  </div>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={replacePending}
                      onChange={event => setReplacePending(event.target.checked)}
                      className="size-4 shrink-0 accent-action"
                    />
                    Confirmar que quiero generar otro QR distinto para este adeudo
                  </label>
                </div>
              )}
            </SectionCard>
          </div>

          {error && (
            <div role="alert" className="ui-alert ui-alert-error flex flex-wrap items-center justify-between gap-2">
              <p>{error}</p>
              {errorLink && (
                <Link href={errorLink.href} className="ui-button ui-button-secondary">
                  {errorLink.label}
                </Link>
              )}
            </div>
          )}

          {/* Revisión clara en el flujo + botón hacia VARK Confirm */}
          <section aria-labelledby="smart-collect-summary-title" className="vark-checkout-summary">
            <div className="min-w-0 space-y-1">
              <h2 id="smart-collect-summary-title" className="font-semibold">Resumen del cobro rápido</h2>
              <p className="text-sm text-muted [overflow-wrap:anywhere]">
                {selectedCustomer ? selectedCustomer.name : "Sin cliente"} ·{" "}
                {collectMode === "debt" && selectedDebt
                  ? `Abono a ${selectedDebt.concept}`
                  : "Cobro independiente"}
                {sanitizedConcept ? ` · ${sanitizedConcept}` : ""}
              </p>
            </div>
            <div className="vark-checkout-summary-end">
              <div className="min-w-0">
                <p className="text-sm font-medium text-muted">Total a cobrar por CoDi</p>
                <p aria-live="polite" className="text-2xl font-semibold tracking-tight text-action tabular-nums [overflow-wrap:anywhere] sm:text-3xl">
                  <MotionAmount value={amountCents !== null && amountCents > BigInt(0) ? mxn(decimalFromCents(amountCents)) : "—"} />
                </p>
              </div>
              <button
                ref={reviewButton}
                type="submit"
                disabled={!canReview}
                className="ui-button ui-button-primary"
              >
                {preparing ? <><MotionSpinner /> Preparando revisión…</> : "Revisar y autorizar"}
              </button>
            </div>
          </section>
        </form>
      )}

      <VarkConfirm
        offer={review?.offer ?? null}
        business={businessName}
        simulation={verifyMode === "local"}
        pending={authorizing}
        result={confirmResult}
        onAuthorize={() => handleConfirm(true)}
        onCorrect={() => handleConfirm(false)}
        onCancel={() => handleConfirm(false)}
        onClose={closeReview}
        onRecovered={() => void handleRecovered()}
      />
    </div>
  );
}
