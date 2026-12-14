import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { SmartCollectForm } from "@/components/checkout/smart-collect";
import { OperationHistory, OperationReceipt } from "@/components/checkout/operation-records";
import { VerifyHistory, VerifyReceipt } from "@/components/checkout/verify-records";
import { PageHeader } from "@/components/ui/page-header";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { WorkspaceUnavailable } from "@/components/workspace-header";
import { WorkspaceTab } from "@/components/motion/navigation-progress";
import { WorkspaceContent } from "@/components/workspace-content";
import { readAiCheckoutDraft } from "@/lib/ai/checkout";
import { readMemberships, requireWorkspaceUser, resolveActiveMembership } from "@/lib/businesses/server";
import { checkoutUrl } from "@/lib/domain/checkout/rules";
import { checkoutPageSize, listCheckoutOperations, readCheckoutDebts, readCheckoutOperation } from "@/lib/domain/checkout/store";
import { customerUrl, isCustomerId } from "@/lib/domain/customers/rules";
import { readCustomer } from "@/lib/domain/customers/store";
import { debtCustomerOptions, listDebts, readDebt } from "@/lib/domain/debts/store";
import { PayPanel } from "@/components/checkout/codi-qr-panel";
import { ActivePaymentsPanel } from "@/components/checkout/active-payments";
import { PaymentAutoRefresh } from "@/components/checkout/payment-auto-refresh";
import { PaymentDetailRealtimeBridge } from "@/components/checkout/payment-sync";
import { readActivePaymentSnapshot } from "@/lib/payments/active";
import { peyLiveState, readPeyCheckoutStatus } from "@/lib/payments/pey-server";
import { localSimulationAvailable } from "@/lib/payments/providers";
import { readPayQrImage } from "@/lib/payments/qr-image";
import { qrDeadline } from "@/lib/payments/refresh";
import { listRequests, readRequest, verifyPageSize } from "@/lib/payments/requests";

export const metadata = { title: "Cobros - VARK AI" };

export default async function CheckoutPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { supabase, user } = await requireWorkspaceUser("/app/cobros");
  const { data: memberships, error } = await readMemberships(supabase, user.id);
  if (error) return <WorkspaceUnavailable />;
  const params = await searchParams;
  const active = resolveActiveMembership(memberships, params.negocio);
  if (!active) {
    if (params.negocio !== undefined) notFound();
    redirect("/configurar-negocio");
  }
  const { id: businessId } = active.business;
  if (params.folio !== undefined && !isCustomerId(params.folio)) notFound();
  if (params.pago !== undefined && !isCustomerId(params.pago)) notFound();
  if (params.borrador !== undefined && !isCustomerId(params.borrador)) notFound();
  if (params.cliente !== undefined && !isCustomerId(params.cliente)) notFound();
  const operationId = isCustomerId(params.folio) ? params.folio : undefined;
  const paymentId = isCustomerId(params.pago) ? params.pago : undefined;
  if (operationId && paymentId) notFound();
  const history = !operationId && !paymentId && params.vista === "historial";
  const paymentsTab = !operationId && !paymentId && params.vista === "pagos";
  const capturing = !history && !paymentsTab && !operationId && !paymentId;
  const draftId = capturing && isCustomerId(params.borrador) ? params.borrador : undefined;
  const draft = draftId ? await readAiCheckoutDraft(supabase, businessId, draftId) : null;
  const fullMode = Boolean(draftId) || params.modo === "completo";
  const smartCollectMode = capturing && !fullMode;
  // La simulación y el cobro real se excluyen: la simulación solo existe en loopback y sin Pey activo.
  const showActivePayments = capturing || paymentsTab;
  const simulation = (capturing || paymentsTab || paymentId) ? await localSimulationAvailable() : false;
  const peyStatus = capturing && !simulation ? await readPeyCheckoutStatus(businessId) : null;
  const verifyMode = !capturing ? undefined : simulation ? "local" as const : peyStatus?.available ? "pey" as const : undefined;
  const liveState = capturing && !simulation && peyStatus?.available ? peyLiveState() : null;
  const pilotMaxAmount = liveState?.enabled ? liveState.config.maxAmount : null;
  const coDiUnavailableReason = draftId
    ? "Abre un nuevo cobro sin el borrador del asistente para solicitar un QR real."
    : peyStatus?.available === false ? peyStatus.notice : undefined;
  const verifyEnabled = verifyMode !== undefined;
  const selectedDebt = draft?.debt ?? (isCustomerId(params.adeudo) ? params.adeudo : undefined);
  const selectedCustomer = draft?.customer ?? (isCustomerId(params.cliente) ? params.cliente : undefined);
  const page = typeof params.pagina === "string" && /^[1-9]\d{0,6}$/.test(params.pagina) ? Number(params.pagina) : 1;
  // eslint-disable-next-line react-hooks/purity -- Hora de la petición autenticada para hidratar los vencimientos.
  const observedAt = Date.now();
  const [operation, operations, customers, payments, payment, activeSnapshot, openDebts, overdueDebts, focusDebt, focusCustomer] = await Promise.all([
    operationId ? readCheckoutOperation(supabase, businessId, operationId) : null,
    history ? listCheckoutOperations(supabase, businessId, page) : null,
    capturing ? debtCustomerOptions(supabase, businessId) : null,
    paymentsTab ? listRequests(supabase, businessId, page) : null,
    paymentId ? readRequest(supabase, businessId, paymentId) : null,
    showActivePayments ? readActivePaymentSnapshot(supabase, businessId, simulation, observedAt) : null,
    capturing ? listDebts(supabase, businessId, { status: "vigentes", size: 100 }) : null,
    capturing ? listDebts(supabase, businessId, { status: "vencido", size: 100 }) : null,
    capturing && selectedDebt ? readDebt(supabase, businessId, selectedDebt) : null,
    capturing && !draftId && selectedCustomer ? readCustomer(supabase, businessId, selectedCustomer) : null,
  ]);
  if (operation && !operation.error && !operation.data) notFound();
  if (payment && !payment.request.error && !payment.request.data) notFound();
  if (focusDebt && !focusDebt.error && !focusDebt.data) notFound();
  if (focusCustomer && !focusCustomer.error && !focusCustomer.data) notFound();
  if (payment?.request.data?.provider === "local" && !simulation) notFound();
  const payRequest = payment?.request.data;
  const presentation = payment?.presentation.data ?? null;
  const qrAttempt = payment?.attempt.data ?? null;
  const providerDeadline = qrAttempt ? qrDeadline(qrAttempt.finished_at, qrAttempt.expiration_seconds) : null;
  const deadline = Math.min(Date.parse(payRequest?.expires_at ?? ""), providerDeadline ?? Infinity);
  const qrImage = payRequest && payRequest.state === "pending" && observedAt < deadline
    && (qrAttempt || presentation?.channel === "qr") ? await readPayQrImage(payRequest, qrAttempt) : null;
  const listUrl = checkoutUrl(businessId, { vista: "historial" });
  if (operations?.status === 416 && page > 1) redirect(listUrl);
  if (payments?.status === 416 && page > 1) redirect(checkoutUrl(businessId, { vista: "pagos" }));
  const rows = operations?.data ?? (operation?.data ? [operation.data] : []);
  const linkedDebt = payment?.request.data?.debt_id;
  const debts = await readCheckoutDebts(supabase, businessId, [...rows.flatMap(row => row.debt_id ? [row.debt_id] : []), ...(linkedDebt ? [linkedDebt] : [])]);
  const eligible = new Map([...overdueDebts?.data ?? [], ...openDebts?.data ?? []].map(row => [row.id, row]));
  if (focusDebt?.data && focusDebt.data.status !== "pagado") eligible.set(focusDebt.data.id, focusDebt.data);
  const initialDebt = focusDebt?.data && focusDebt.data.status !== "pagado" ? focusDebt.data : null;
  const initialDebtUnavailableReason = selectedDebt && focusDebt?.data?.status === "pagado"
    ? "Ese adeudo ya está pagado. Puedes hacer un cobro independiente o elegir otro adeudo."
    : undefined;
  const preloadParams = {
    ...(selectedCustomer ? { cliente: selectedCustomer } : {}),
    ...(selectedDebt ? { adeudo: selectedDebt } : {}),
  };
  const smartCollectHref = checkoutUrl(businessId, preloadParams);
  const fullCheckoutHref = checkoutUrl(businessId, { ...preloadParams, modo: "completo" });
  const dictateHref = "/app/inteligencia?" + new URLSearchParams({ negocio: businessId }).toString();
  const title = paymentId ? "Detalle del pago" : paymentsTab ? "Historial de pagos" : operationId ? "Detalle de la operación" : history ? "Historial de cobros" : "Cobros";
  const description = capturing ? "Elige Cobro rápido para generar un QR CoDi en segundos o Dictar cobro con VARK Intelligence." : paymentId ? "Consulta el estado y la evidencia registrada en VARK Verify." : undefined;

  return (
    <WorkspaceContent>
      <PageHeader title={title} description={description} actions={!capturing ? <Link href={checkoutUrl(businessId)} className="ui-button ui-button-primary">+ Nuevo cobro</Link> : undefined} />
      <nav aria-label="Punto de cobro" className="ui-workspace-tabs">
        <WorkspaceTab href={checkoutUrl(businessId)} aria-current={capturing ? "page" : undefined}>Captura</WorkspaceTab>
        <WorkspaceTab href={listUrl} aria-current={history ? "page" : operationId ? "location" : undefined}>Historial</WorkspaceTab>
        <WorkspaceTab href={checkoutUrl(businessId, { vista: "pagos" })} aria-current={paymentsTab ? "page" : paymentId ? "location" : undefined}>Pagos</WorkspaceTab>
      </nav>
      {capturing && !draftId && (
        <nav aria-label="Acciones de cobro" className="grid gap-3 sm:grid-cols-2">
          <Link
            href={smartCollectHref}
            aria-current={smartCollectMode ? "page" : undefined}
            className={`group flex items-start justify-between gap-3 rounded-panel border px-4 py-3.5 transition-colors ${
              smartCollectMode
                ? "border-action bg-mist text-ink shadow-soft"
                : "border-line bg-paper text-ink hover:border-action/50 hover:bg-mist/60"
            }`}
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-control ${smartCollectMode ? "bg-action text-white" : "bg-mist text-action"}`}>
                <WorkspaceGlyph name="cobros" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-semibold tracking-tight">1. Cobro rápido</p>
                <p className="mt-0.5 text-sm text-muted">Cliente, adeudo opcional, revisión y QR CoDi directo.</p>
              </div>
            </div>
            <span className="shrink-0 rounded-pill border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold text-action">
              {smartCollectMode ? "Activo" : "Abrir"}
            </span>
          </Link>

          <Link
            href={dictateHref}
            className="group flex items-start justify-between gap-3 rounded-panel border border-line bg-paper px-4 py-3.5 text-ink transition-colors hover:border-action/50 hover:bg-mist/60"
          >
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-control bg-mist text-action">
                <WorkspaceGlyph name="voz" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-semibold tracking-tight">2. Dictar cobro</p>
                <p className="mt-0.5 text-sm text-muted">Usa VARK Voice o texto desde VARK Intelligence.</p>
              </div>
            </div>
            <span className="mt-1 inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-action">
              Ir <WorkspaceGlyph name="flecha" size={14} />
            </span>
          </Link>
        </nav>
      )}
      {(operation?.error || operations?.error || customers?.error || payments?.error || payment?.request.error || activeSnapshot?.error || debts.error || openDebts?.error || overdueDebts?.error || focusDebt?.error || focusCustomer?.error) && <p role="alert" className="ui-alert ui-alert-error">Algunos datos no se pudieron cargar. Vuelve a intentar.</p>}
      {draftId && (draft
        ? <p className="ui-alert bg-info-bg text-info-text">Borrador de VARK Intelligence. Revisa los datos antes de registrar el cobro.</p>
        : <p role="alert" className="ui-alert ui-alert-error">El borrador venció o los datos cambiaron. Puedes preparar otro desde el asistente.</p>)}
      {customers && !customers.error && (
        smartCollectMode ? (
          <SmartCollectForm
            key={businessId + ":" + (selectedCustomer ?? "") + ":" + (selectedDebt ?? "")}
            businessId={businessId}
            businessName={active.business.name}
            customers={customers.options}
            debts={[...eligible.values()].map(({ id, client_id, client_name, concept, pending_amount, due_date, status }) => ({
              id, client_id, client_name, concept, pending_amount, due_date, status,
            }))}
            activePayments={activeSnapshot && !activeSnapshot.error ? activeSnapshot.items : []}
            verifyMode={verifyMode}
            coDiUnavailableReason={coDiUnavailableReason}
            pilotMaxAmount={pilotMaxAmount}
            initialCustomerId={selectedCustomer}
            initialDebt={initialDebt ? {
              id: initialDebt.id,
              client_id: initialDebt.client_id,
              client_name: initialDebt.client_name,
              concept: initialDebt.concept,
              pending_amount: initialDebt.pending_amount,
              due_date: initialDebt.due_date,
              status: initialDebt.status,
            } : null}
            initialDebtUnavailableReason={initialDebtUnavailableReason}
            newCustomerHref={customerUrl(businessId, { vista: "nuevo" })}
            fullCheckoutHref={fullCheckoutHref}
          />
        ) : (
          <CheckoutForm key={businessId + (draftId ?? "")} businessId={businessId} businessName={active.business.name} draftKey={"vark-checkout:" + user.id + ":" + businessId + (draftId ? ":" + draftId : "")}
            initialRequest={draft && draftId ? draftId : crypto.randomUUID()} customers={customers.options} assistantDraft={draft}
            newCustomer={customerUrl(businessId, { vista: "nuevo" })} selectedDebt={selectedDebt} selectedCustomer={selectedCustomer}
            verifyMode={verifyMode} pilotMaxAmount={pilotMaxAmount} coDiUnavailableReason={coDiUnavailableReason}
            verifyDebts={verifyEnabled ? [...eligible.values()].map(({ id, concept, client_name, pending_amount }) => ({ id, concept, client_name, pending_amount })) : undefined}
          />
        )
      )}
      {showActivePayments && activeSnapshot && !activeSnapshot.error && (
        <ActivePaymentsPanel
          business={businessId}
          items={activeSnapshot.items}
          observedAt={observedAt}
          initialFingerprint={activeSnapshot.fingerprint}
        />
      )}
      {operations?.data && <OperationHistory businessId={businessId} operations={operations.data} debts={debts.data}
        previous={page > 1 ? checkoutUrl(businessId, { vista: "historial", pagina: String(page - 1) }) : undefined}
        next={(operations.count ?? 0) > page * checkoutPageSize ? checkoutUrl(businessId, { vista: "historial", pagina: String(page + 1) }) : undefined}
      />}
      {operation?.data && <OperationReceipt businessId={businessId} operation={operation.data}
        debt={operation.data.debt_id ? debts.data[operation.data.debt_id] : undefined}
      />}
      {payments?.data && <VerifyHistory rows={payments.data} business={businessId} page={page}
        more={(payments.count ?? 0) > page * verifyPageSize} observedAt={observedAt} />}
      {payRequest && <PaymentDetailRealtimeBridge business={businessId} paymentId={payRequest.id} />}
      {payRequest && <PaymentAutoRefresh key={payRequest.id} business={businessId} paymentId={payRequest.id} state={payRequest.state}
        attempt={qrAttempt?.status ?? null} expiresAt={payRequest.expires_at} events={payment?.events.count ?? 0} provider={payRequest.provider} />}
      {payRequest && (payment?.attempt.error || payment?.presentation.error
        ? <p role="alert" className="ui-alert ui-alert-error">No se pudo cargar la modalidad de cobro. Revisa el estado antes de iniciar otro.</p>
        : <PayPanel request={payRequest} attempt={qrAttempt} presentation={presentation} source={qrImage}
            deadline={deadline} observedAt={observedAt} />)}
      {capturing && verifyMode === "pey" && (
        <p className="text-xs text-muted">Para las pruebas autorizadas de CoDi, usa $0.01 MXN por cobro.</p>
      )}
      {payment?.request.data && <VerifyReceipt business={businessId} payment={payment} deadline={deadline} observedAt={observedAt}
        balance={linkedDebt ? debts.data[linkedDebt]?.pending_amount : undefined} />}
    </WorkspaceContent>
  );
}
