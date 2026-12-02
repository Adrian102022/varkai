-- Fixtures de Supabase Local. Toda la suite se revierte.
begin;

insert into auth.users (id, email) values
  ('12000000-0000-4000-8000-000000000001', 'finanzas-owner@example.test'),
  ('12000000-0000-4000-8000-000000000002', 'finanzas-staff@example.test'),
  ('12000000-0000-4000-8000-000000000003', 'finanzas-admin@example.test');
insert into public.businesses (id, name, created_by, owner_membership_id) values
  ('22000000-0000-4000-8000-000000000001', 'Finanzas A', '12000000-0000-4000-8000-000000000001', '32000000-0000-4000-8000-000000000001'),
  ('22000000-0000-4000-8000-000000000002', 'Finanzas B', '12000000-0000-4000-8000-000000000003', '32000000-0000-4000-8000-000000000004');
insert into public.business_members (id, business_id, user_id, role) values
  ('32000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 'owner'),
  ('32000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000002', 'staff'),
  ('32000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000003', 'admin'),
  ('32000000-0000-4000-8000-000000000004', '22000000-0000-4000-8000-000000000002', '12000000-0000-4000-8000-000000000003', 'owner');
insert into public.customers (id, business_id, name) values
  ('42000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'Cliente financiero A'),
  ('42000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000002', 'Cliente financiero B');
insert into public.debts (id, business_id, client_id, created_by, concept, original_amount, due_date) values
  ('52000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 'Adeudo vencido A', 0.30, '2000-01-01');

do $test$
begin
  begin
    insert into public.debts (business_id, client_id, created_by, concept, original_amount, due_date)
      values ('22000000-0000-4000-8000-000000000002','42000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000003','Cliente ajeno',1,'2099-01-01');
    raise exception 'La FK permitió un cliente de otro negocio';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.debt_payments (id, business_id, debt_id, created_by, amount, payment_method)
      values (gen_random_uuid(),'22000000-0000-4000-8000-000000000002','52000000-0000-4000-8000-000000000001','12000000-0000-4000-8000-000000000003',1,'efectivo');
    raise exception 'La FK permitió un abono sin adeudo en su negocio';
  exception when foreign_key_violation then null;
  end;
end;
$test$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"12000000-0000-4000-8000-000000000002","role":"authenticated"}';
insert into public.debts (business_id, client_id, concept, original_amount, due_date)
  values ('22000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001','Alta staff',1,'2099-01-01');
select public.register_debt_payment('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000001',0.10,'efectivo');
do $test$
begin
  if not exists (select 1 from public.debt_balances where status = 'vencido' and pending_amount = 0.20) then
    raise exception 'Debe prevalecer vencido con saldo y calcular 0.30 - 0.10 exactamente';
  end if;
end;
$test$;

set local request.jwt.claims = '{"sub":"12000000-0000-4000-8000-000000000003","role":"authenticated"}';
insert into public.debts (business_id, client_id, concept, original_amount, due_date)
  values ('22000000-0000-4000-8000-000000000001','42000000-0000-4000-8000-000000000001','Alta admin',1,'2099-01-01');
select public.register_debt_payment('22000000-0000-4000-8000-000000000001','52000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000002',0.20,'transferencia');

set local request.jwt.claims = '{"sub":"12000000-0000-4000-8000-000000000001","role":"authenticated"}';
do $test$
begin
  if not exists (select 1 from public.debt_balances where status = 'pagado' and pending_amount = 0 and total_paid = 0.30) then
    raise exception 'El saldo liquidado y el total abonado deben ser exactos';
  end if;
  begin
    delete from public.customers where id = '42000000-0000-4000-8000-000000000001';
    raise exception 'Se borró una ficha con historial financiero';
  exception when foreign_key_violation then null;
  end;
end;
$test$;
select 'OK staff y admin registran; roles aislados, FKs restrictivas y centavos exactos' as resultado;
rollback;
