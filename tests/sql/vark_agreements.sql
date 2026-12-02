begin;

insert into auth.users(id,email) values
 ('21000000-0000-4000-8000-000000000001','acuerdos-sql-a@example.test'),
 ('21000000-0000-4000-8000-000000000002','acuerdos-sql-b@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id,agreement_time_zone) values
 ('21000000-0000-4000-8000-000000000011','Acuerdos SQL','21000000-0000-4000-8000-000000000001','21000000-0000-4000-8000-000000000021','America/Tijuana');
insert into public.business_members(id,business_id,user_id,role) values
 ('21000000-0000-4000-8000-000000000021','21000000-0000-4000-8000-000000000011','21000000-0000-4000-8000-000000000001','owner');
insert into public.customers(id,business_id,name) values
 ('21000000-0000-4000-8000-000000000031','21000000-0000-4000-8000-000000000011','Cliente de prueba');
insert into public.debts(id,business_id,client_id,created_by,concept,original_amount,due_date) values
 ('21000000-0000-4000-8000-000000000041','21000000-0000-4000-8000-000000000011','21000000-0000-4000-8000-000000000031',
  '21000000-0000-4000-8000-000000000001','Adeudo de prueba',599.99,'2099-01-01');

do $test$
declare
  b uuid := '21000000-0000-4000-8000-000000000011';
  u uuid := '21000000-0000-4000-8000-000000000001';
  c uuid := '21000000-0000-4000-8000-000000000031';
  d uuid := '21000000-0000-4000-8000-000000000041';
  today date := (statement_timestamp() at time zone 'America/Tijuana')::date;
  scope uuid;
  turn jsonb;
  payload jsonb;
  proposal jsonb;
  agreement uuid;
  r uuid;
begin
  if has_table_privilege('authenticated','public.agreement_history','INSERT')
    or has_table_privilege('anon','public.agreement_overview','SELECT')
    or has_table_privilege('authenticated','public.agreement_allocations','UPDATE')
    or has_function_privilege('authenticated','vark_ai_private.apply_agreement(uuid,uuid,uuid,jsonb)','EXECUTE') then
    raise exception 'La API tiene acceso de escritura adicional';
  end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated','session_id','21000000-0000-4000-8000-000000000051')::text,true);
  scope := public.ai_open_workspace(b);
  turn := public.ai_take_turn(b,scope);
  payload := jsonb_build_object('action','create','debt',d,'customer',c,'balance','599.99','scheduleKind','promise',
    'schedule',jsonb_build_array(jsonb_build_object('due',today,'amount','600.00')));
  proposal := vark_ai_private.complete_turn(b,u,(turn->>'session')::uuid,scope,(turn->>'turn')::int,'{}','agreement',payload);
  begin
    perform public.ai_confirm_reviewed(b,scope,(proposal->>'id')::uuid,proposal->>'digest');
    raise exception 'El compromiso superó el saldo';
  exception when sqlstate 'PT409' then null; end;

  turn := public.ai_take_turn(b,scope);
  payload := jsonb_set(payload,'{schedule,0,amount}','"100.00"');
  proposal := vark_ai_private.complete_turn(b,u,(turn->>'session')::uuid,scope,(turn->>'turn')::int,'{}','agreement',payload);
  agreement := (proposal->>'id')::uuid;
  perform public.ai_confirm_reviewed(b,scope,agreement,proposal->>'digest');
  if (select count(*) from public.debts where business_id=b)<>1 or exists(select 1 from public.debt_payments where debt_id=d)
    or not exists(select 1 from public.agreement_overview where id=agreement and due_today and balance=599.99 and paid=0) then
    raise exception 'La promesa alteró el libro o la agenda de hoy es incorrecta';
  end if;

  -- Simula la llegada de mañana, con rollback del fixture.
  update public.agreement_installments set due_on=today-1 where agreement_id=agreement;
  if (select status from public.agreement_overview where id=agreement)<>'overdue' then raise exception 'No marcó la cuota vencida'; end if;

  -- Evidencia bancaria ficticia, insertada por la ruta normal de Verify. No hay llamada de red.
  r := public.create_verify_request(b,u,gen_random_uuid(),'[]',null,d,150,null,'pey','acuerdo-test-pey','key-qa',
    'acuerdo-ext-qa','beneficiario-qa',now()+interval '10 minutes');
  if not exists (select 1 from public.payment_requests where id=r and state='pending')
    or (select paid from public.agreement_overview where id=agreement)<>0 then raise exception 'Pendiente alteró la cuota'; end if;
  if vark_verify_private.match_event('pey','acuerdo-entrega-qa','acuerdo-txn-qa','acuerdo-test-pey','key-qa','acuerdo-ext-qa',
    'beneficiario-qa',150,'MXN',now())<>'confirmed' then raise exception 'La evidencia ficticia no se aplicó'; end if;
  if not exists (select 1 from public.agreement_overview where id=agreement and status='fulfilled' and paid=100 and balance=449.99)
    or not exists (select 1 from public.agreement_allocations where debt_id=d and origin='verified' and amount=100) then
    raise exception 'El excedente se asignó al compromiso o el origen quedó mal clasificado';
  end if;
  perform set_config('request.jwt.claims','{"sub":"21000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
end $test$;

set local role authenticated;
do $test$
begin
  if exists(select 1 from public.agreement_overview where business_id='21000000-0000-4000-8000-000000000011')
    or exists(select 1 from public.agreement_history where business_id='21000000-0000-4000-8000-000000000011')
    or exists(select 1 from public.agreement_allocations where business_id='21000000-0000-4000-8000-000000000011') then
    raise exception 'Fuga de datos de acuerdos entre negocios';
  end if;
end $test$;
reset role;
select 'OK acuerdos: calendario, saldo exacto, vencimiento, CoDi pendiente, evidencia ficticia y RLS' resultado;
rollback;
