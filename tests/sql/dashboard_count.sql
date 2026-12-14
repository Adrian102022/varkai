begin;

do $test$
declare
  first_user uuid := gen_random_uuid();
  second_user uuid := gen_random_uuid();
  business uuid;
  client uuid := gen_random_uuid();
  other_client uuid := gen_random_uuid();
  settled_client uuid := gen_random_uuid();
  settled_debt uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (first_user, 'dash-count-a@example.test'), (second_user, 'dash-count-b@example.test');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', first_user, 'role', 'authenticated')::text, true);
  business := public.create_business('Conteo de cartera');
  insert into public.customers(id, business_id, name) values
    (client, business, 'Varias deudas'), (other_client, business, 'Una deuda'), (settled_client, business, 'Ya pagó');
  insert into public.debts(business_id, client_id, concept, original_amount, due_date)
    select business, client, 'Adeudo ' || i, 10, current_date from generate_series(1, 260) as count(i);
  insert into public.debts(id, business_id, client_id, concept, original_amount, due_date) values
    (gen_random_uuid(), business, other_client, 'Saldo activo', 10, current_date),
    (settled_debt, business, settled_client, 'Saldo liquidado', 8, current_date);
  perform public.register_debt_payment(business, settled_debt, gen_random_uuid(), 8, 'efectivo');
  execute 'set local role authenticated';
  if public.count_customers_with_balance(business) <> 2 then
    raise exception 'El conteo duplicó clientes o incluyó un saldo liquidado';
  end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', second_user, 'role', 'authenticated')::text, true);
  if public.count_customers_with_balance(business) <> 0 then
    raise exception 'El conteo incluyó clientes de otro negocio';
  end if;
  execute 'reset role';
end $test$;

select 'OK conteo de clientes únicos y aislamiento' resultado;
rollback;
