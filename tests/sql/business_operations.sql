begin;

do $test$
declare
  owner_id uuid := gen_random_uuid();
  employee uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  session_id uuid := gen_random_uuid();
  business uuid;
  invitation uuid;
  member uuid;
  client uuid := gen_random_uuid();
  debt uuid := gen_random_uuid();
  agreement uuid := gen_random_uuid();
  installment uuid := gen_random_uuid();
  payment uuid := gen_random_uuid();
  reversal uuid;
  scope uuid;
  turn jsonb;
  review jsonb;
  payload jsonb;
  expired uuid;
  processing uuid;
  within_grace uuid;
  funded uuid;
  today date := (statement_timestamp() at time zone 'America/Mexico_City')::date;
begin
  insert into auth.users(id,email,email_confirmed_at) values
    (owner_id,'operaciones-owner@example.test',now()),
    (employee,'operaciones-staff@example.test',null),
    (outsider,'operaciones-other@example.test',now());

  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','session_id',session_id)::text,true);
  execute 'set local role authenticated';
  business := public.create_business('Operación SQL');
  perform public.manage_business_team(business,'invite',null,' OPERACIONES-STAFF@example.test ','staff');
  select i.id into strict invitation from public.business_invitations i where i.business_id=business;
  execute 'reset role';

  perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  if exists(select 1 from public.list_my_business_invitations())
    or exists(select 1 from public.list_business_team(business))
    or exists(select 1 from public.business_invitations where id=invitation) then
    raise exception 'Una cuenta ajena pudo consultar el equipo o la invitación';
  end if;
  begin
    perform public.accept_business_invitation(invitation);
    raise exception 'Una cuenta ajena aceptó la invitación';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';

  perform set_config('request.jwt.claims',jsonb_build_object('sub',employee,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  begin
    perform public.accept_business_invitation(invitation);
    raise exception 'Una cuenta sin correo confirmado aceptó la invitación';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';

  update auth.users set email_confirmed_at=now() where id=employee;
  execute 'set local role authenticated';
  if not exists(select 1 from public.list_my_business_invitations() where id=invitation)
    or public.accept_business_invitation(invitation) is distinct from business then
    raise exception 'La cuenta invitada no pudo entrar';
  end if;
  select id into strict member from public.business_members where business_id=business and user_id=employee and role='staff';
  begin
    perform public.update_business_settings(business,'Cambiado','America/Mexico_City',1::smallint);
    raise exception 'Personal pudo cambiar la configuración';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';

  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated','session_id',session_id)::text,true);
  execute 'set local role authenticated';
  perform public.manage_business_team(business,'role',member,null,'admin');
  begin
    perform public.manage_business_team(business,'role',member,null,'owner');
    raise exception 'Se asignó el permiso de propietario';
  exception when insufficient_privilege then null;
  end;
  perform public.update_business_settings(business,'  Negocio    de prueba  ','America/Mexico_City',2::smallint);
  if not exists (select 1 from public.businesses where id=business and name='Negocio de prueba' and reminder_days=2)
    or not exists (select 1 from public.list_business_team(business) where id=member and role='admin') then
    raise exception 'No se guardó la configuración ni el cambio de permiso';
  end if;
  execute 'reset role';

  insert into public.customers(id,business_id,name) values(client,business,'Cliente ficticio');
  insert into public.debts(id,business_id,client_id,concept,original_amount,due_date)
    values(debt,business,client,'Adeudo ficticio',200,today+3);
  insert into public.payment_agreements(id,business_id,debt_id,created_by,kind)
    values(agreement,business,debt,owner_id,'promise');
  insert into public.agreement_installments(id,business_id,debt_id,agreement_id,due_on,amount)
    values(installment,business,debt,agreement,today+3,100.50);
  execute 'set local role authenticated';
  if exists(select 1 from public.agreement_reminders where id=agreement) then
    raise exception 'El recordatorio apareció antes de lo configurado';
  end if;
  perform public.update_business_settings(business,'Negocio de prueba','America/Mexico_City',3::smallint);
  if not exists(select 1 from public.agreement_reminders where id=agreement) then
    raise exception 'El recordatorio no apareció al entrar en el plazo';
  end if;
  perform public.register_debt_payment(business,debt,payment,100.50,'efectivo');
  if exists(select 1 from public.agreement_reminders where id=agreement) then
    raise exception 'Se mostró un recordatorio después de cubrir la cuota';
  end if;
  scope := public.ai_open_workspace(business);
  turn := public.ai_take_turn(business,scope);
  execute 'reset role';

  payload := jsonb_build_object('debt',debt,'payment',payment,'balance','99.50','amount','100.50','reason','Registro duplicado');
  review := vark_ai_private.complete_turn(business,owner_id,(turn->>'session')::uuid,scope,(turn->>'turn')::int,'{}','reversal',payload);
  reversal := (review->>'id')::uuid;
  execute 'set local role authenticated';
  begin
    perform public.ai_confirm_reviewed(business,scope,reversal,repeat('0',64));
    raise exception 'Se autorizó la reversión sin la huella revisada';
  exception when sqlstate 'PT409' then null;
  end;
  perform public.ai_confirm_reviewed(business,scope,reversal,review->>'digest');
  if not (public.ai_confirm_reviewed(business,scope,reversal,review->>'digest')->>'replayed')::boolean then
    raise exception 'La reversión no fue idempotente';
  end if;
  if not exists(select 1 from public.debt_payment_history where id=payment and reversed and amount=100.50)
    or not exists(select 1 from public.debt_payment_history where id=reversal and reversal_of=payment and
      amount=-100.50 and created_by=owner_id and notes='Registro duplicado')
    or not exists(select 1 from public.debt_balances where id=debt and total_paid=0 and pending_amount=200)
    or not exists(select 1 from public.agreement_reminders where id=agreement and paid=0 and lifecycle='open')
    or not exists(select 1 from public.agreement_history where agreement_id=agreement and event='reversal') then
    raise exception 'El reverso, saldo, acuerdo o auditoría no coinciden';
  end if;
  execute 'reset role';

  funded := public.create_verify_request(business,owner_id,gen_random_uuid(),'[]',null,debt,10,null,
    'local','ops-fund','ops','ops-fund','receiving',now()+interval '10 minutes');
  perform public.ingest_verify_local(funded,'ops-delivery','ops-transaction');
  if not exists (select 1 from public.payment_events e join public.debt_payment_history h on h.id=e.id
      where e.request_id=funded and e.outcome='applied' and not h.reversible) then
    raise exception 'La evidencia verificada se ofreció como abono reversible';
  end if;

  expired := public.create_verify_request(business,owner_id,gen_random_uuid(),'[]',null,debt,15,null,
    'local','ops-expire','ops','ops-expire','receiving',now()+interval '10 minutes');
  processing := public.create_verify_request(business,owner_id,gen_random_uuid(),'[]',null,debt,20,null,
    'local','ops-processing','ops','ops-processing','receiving',now()+interval '10 minutes');
  within_grace := public.create_verify_request(business,owner_id,gen_random_uuid(),'[]',null,debt,25,null,
    'local','ops-grace','ops','ops-grace','receiving',now()+interval '10 minutes');
  update public.payment_requests set created_at=now()-interval '25 minutes', expires_at=now()-interval '6 minutes'
    where id in (expired,processing,funded);
  update public.payment_requests set state='processing' where id=processing;
  update public.payment_requests set created_at=now()-interval '25 minutes', expires_at=now()-interval '2 minutes'
    where id=within_grace;
  perform vark_verify_private.expire_requests();
  perform vark_verify_private.expire_requests();
  if (select count(*) from public.payment_request_history where request_id in (expired,processing) and state='expired')<>2
    or exists(select 1 from public.payment_requests where (id in (expired,processing) and state<>'expired')
      or (id=funded and state<>'confirmed') or (id=within_grace and state<>'pending')) then
    raise exception 'La expiración cambió un estado incorrecto o duplicó el historial';
  end if;
  if not exists(select 1 from cron.job where jobname='vark-expire-payment-requests' and active)
    or has_function_privilege('authenticated','vark_verify_private.expire_requests()','EXECUTE')
    or has_function_privilege('authenticated','vark_ai_private.reverse_debt_payment(uuid,uuid,uuid,jsonb)','EXECUTE') then
    raise exception 'El trabajo programado o los permisos internos no son correctos';
  end if;

  execute 'set local role authenticated';
  perform public.manage_business_team(business,'remove',member,null,null);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',employee,'role','authenticated')::text,true);
  if exists(select 1 from public.debt_payment_history where business_id=business)
    or exists(select 1 from public.agreement_reminders where business_id=business)
    or exists(select 1 from public.businesses where id=business) then
    raise exception 'El usuario retirado conserva acceso al negocio';
  end if;
  execute 'reset role';
end $test$;

do $codi$
declare
  owner_id uuid := gen_random_uuid();
  business uuid;
  binding uuid;
  fingerprint text := repeat('e',64);
  attempt record;
  claim record;
  i integer;
  requests uuid[] := '{}';
  refs text[] := '{}';
  paid_at timestamptz := date_trunc('second', now()) - interval '24 hours 10 minutes';
  transaction_id text := '01K0000000000000000000009Z';
  signed_key text := '01JZZZZZZZZZZZZZZZZZZZZZZB';
begin
  insert into auth.users(id,email) values(owner_id,'operaciones-codi@example.test');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',owner_id,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  business := public.create_business('CoDi de prueba');
  execute 'reset role';
  binding := public.authorize_pey_credentials(business,owner_id,'api_key_default',null,null,fingerprint,true,true);
  for i in 1..3 loop
    select * into attempt from public.begin_pey_qr_with_credentials(business,owner_id,gen_random_uuid(),
      '[{"concept":"CoDi ficticio","unit_price":"0.01","quantity":"1"}]',null,null,null,null,null,
      'CoDi ficticio',360,0.01,'api_key_default',fingerprint);
    perform public.finish_pey_qr(attempt.request_id,'created','ops-codi-' || i,'fixture',null,201,null,null);
    requests := array_append(requests,attempt.request_id);
    refs := array_append(refs,attempt.num_ref);
  end loop;

  update public.payment_requests set created_at=now()-interval '24 hours 15 minutes',
    expires_at=now()-interval '23 hours 59 minutes' where id=requests[1];
  update public.payment_requests set created_at=now()-interval '25 hours 15 minutes',
    expires_at=now()-interval '25 hours' where id in (requests[2],requests[3]);
  perform public.record_signed_pey_qr_receipt(requests[1],binding,'ops-codi-1',refs[1],0.01,paid_at,'CoDi ficticio',null);
  select * into claim from public.claim_pey_qr_reconciliation(business,fingerprint,now()-interval '2 days',requests[3]);
  if claim.lease_id is null then raise exception 'No se reservó la corroboración dirigida'; end if;
  perform vark_verify_private.expire_requests();
  if (select state from public.payment_requests where id=requests[1]) <> 'processing'
    or (select state from public.payment_requests where id=requests[2]) <> 'expired'
    or (select state from public.payment_requests where id=requests[3]) <> 'pending' then
    raise exception 'La expiración no respetó el plazo CoDi o la reserva en curso';
  end if;

  if public.ingest_verified_pey_qr('ops-codi-delivery',transaction_id,0.01,paid_at,refs[1],signed_key,
      'ops-codi-1',null,'CoDi ficticio',binding) <> 'queued' then
    raise exception 'Se rechazó un pago hecho a tiempo y corroborado antes de las 24 horas';
  end if;
  if public.ingest_verified_pey_qr('ops-codi-repeat',transaction_id,0.01,paid_at,refs[1],signed_key,
      'ops-codi-1',null,'CoDi ficticio',binding) <> 'duplicate'
    or (select count(*) from public.payment_events where request_id=requests[1] and outcome='applied') <> 1
    or (select count(*) from public.checkout_payments p join public.payment_requests r on r.operation_id=p.operation_id
      where r.id=requests[1] and p.verify_provider='pey') <> 1 then
    raise exception 'El reintento duplicó evidencia o ingresos';
  end if;

  -- Una corroboración tardía puede confirmar un pago oportuno. Un pago
  -- realizado después de la vigencia sigue enviándose a revisión.
  if public.complete_pey_qr_reconciliation(claim.lease_id,business,requests[3],'ops-codi-3',refs[3],fingerprint,
    'paid',null,'01K0000000000000000000009X',0.01,'MXN',paid_at,'CoDi ficticio') <> 'review' then
    raise exception 'Se aceptó un pago realizado después de la vigencia del QR';
  end if;
  if not exists(select 1 from public.payment_events where request_id=requests[3] and reason='payment_time') then
    raise exception 'Falta evidencia del pago fuera de vigencia';
  end if;
end $codi$;

select 'OK configuración, permisos, recordatorios, reversiones y expiración CoDi' resultado;
rollback;
