-- Comprueba un fallo tardío del RPC. Las filas y la restricción de prueba se revierten.
begin;

insert into auth.users (id, email) values
  ('13000000-0000-4000-8000-000000000001', 'checkout-sql-owner@example.test'),
  ('13000000-0000-4000-8000-000000000002', 'checkout-sql-staff@example.test');
insert into public.businesses (id, name, created_by, owner_membership_id)
  values ('23000000-0000-4000-8000-000000000001', 'Checkout local SQL',
    '13000000-0000-4000-8000-000000000001', '33000000-0000-4000-8000-000000000001');
insert into public.business_members (id, business_id, user_id, role) values
  ('33000000-0000-4000-8000-000000000001', '23000000-0000-4000-8000-000000000001', '13000000-0000-4000-8000-000000000001', 'owner'),
  ('33000000-0000-4000-8000-000000000002', '23000000-0000-4000-8000-000000000001', '13000000-0000-4000-8000-000000000002', 'staff');
insert into public.customers (id, business_id, name)
  values ('43000000-0000-4000-8000-000000000001', '23000000-0000-4000-8000-000000000001', 'Cliente SQL');

alter table public.checkout_items add constraint checkout_test_failure
  check (concept <> 'Fallo de prueba') not valid;

set local role authenticated;
set local request.jwt.claims = '{"sub":"13000000-0000-4000-8000-000000000002","role":"authenticated"}';

do $test$
declare
  v_business uuid := '23000000-0000-4000-8000-000000000001';
  v_customer uuid := '43000000-0000-4000-8000-000000000001';
  v_request uuid := gen_random_uuid();
  v_operation uuid;
  v_constraint text;
begin
  begin
    perform public.create_checkout(v_business, v_request, 'credit',
      '[{"concept":"Fallo de prueba","unit_price":"0.10","quantity":"3"}]',
      v_customer, null, '2099-01-01', null);
    raise exception 'La partida debería fallar después de insertar el adeudo';
  exception when check_violation then
    get stacked diagnostics v_constraint = CONSTRAINT_NAME;
    if v_constraint <> 'checkout_test_failure' then raise; end if;
  end;
  if exists (select 1 from public.checkout_operations where business_id = v_business)
    or exists (select 1 from public.debts where business_id = v_business) then
    raise exception 'La operación o el adeudo quedaron persistidos parcialmente';
  end if;

  v_operation := public.create_checkout(v_business, v_request, 'credit',
    '[{"concept":"Servicio válido","unit_price":"0.10","quantity":"3"}]',
    v_customer, null, '2099-01-01', null);
  if not exists (
    select 1 from public.checkout_operations o join public.debt_balances d on o.debt_id = d.id
    where o.id = v_operation and o.total_amount = 0.30 and d.pending_amount = 0.30
  ) or exists (select 1 from public.checkout_payments where operation_id = v_operation) then
    raise exception 'El fiado debería crear un saldo exacto y ninguna recepción';
  end if;
end;
$test$;

select 'OK reversión atómica, reintento tras fallo y fiado exacto por staff' as resultado;
rollback;
