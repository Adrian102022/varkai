-- Prompt 019 · Emisor Pey: vinculación de cuenta, reserva única, webhooks reales simulados con fixtures.
begin;
insert into auth.users(id,email) values
 ('19000000-0000-4000-8000-000000000001','pey-sql-a@example.test'),
 ('19000000-0000-4000-8000-000000000002','pey-sql-b@example.test'),
 ('19000000-0000-4000-8000-000000000003','pey-sql-staff@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('29000000-0000-4000-8000-000000000001','Pey piloto A','19000000-0000-4000-8000-000000000001','39000000-0000-4000-8000-000000000001'),
 ('29000000-0000-4000-8000-000000000002','Pey ajeno B','19000000-0000-4000-8000-000000000002','39000000-0000-4000-8000-000000000002');
insert into public.business_members(id,business_id,user_id,role) values
 ('39000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000001','owner'),
 ('39000000-0000-4000-8000-000000000002','29000000-0000-4000-8000-000000000002','19000000-0000-4000-8000-000000000002','owner'),
 ('39000000-0000-4000-8000-000000000003','29000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000003','staff');
insert into public.customers(id,business_id,name) values
 ('49000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000001','Cliente piloto');
insert into public.debts(id,business_id,client_id,created_by,concept,original_amount,due_date) values
 ('59000000-0000-4000-8000-000000000001','29000000-0000-4000-8000-000000000001','49000000-0000-4000-8000-000000000001','19000000-0000-4000-8000-000000000001','Saldo piloto',600,'2099-01-01');

do $test$
declare
 a uuid := '29000000-0000-4000-8000-000000000001';
 b uuid := '29000000-0000-4000-8000-000000000002';
 oa uuid := '19000000-0000-4000-8000-000000000001';
 ob uuid := '19000000-0000-4000-8000-000000000002';
 st uuid := '19000000-0000-4000-8000-000000000003';
 d uuid := '59000000-0000-4000-8000-000000000001';
 api text := '01JZZZZZZZZZZZZZZZZZZZZZZA'; bank text := '01JZZZZZZZZZZZZZZZZZZZZZZB'; bank2 text := '01JZZZZZZZZZZZZZZZZZZZZZZC';
 items jsonb := '[{"concept":"Café","unit_price":"25.50","quantity":"2"}]';
 k uuid := gen_random_uuid();
 row record; again record; r uuid; ref text; code text; paid timestamptz := now();
begin
 -- Permisos: la API pública no ejecuta emisores ni lee cuentas receptoras.
 if has_function_privilege('authenticated','public.begin_pey_qr(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,integer,numeric)','EXECUTE')
   or has_function_privilege('anon','public.finish_pey_qr(uuid,text,text,text,text,integer,text,text)','EXECUTE')
   or has_function_privilege('authenticated','public.authorize_pey_account(uuid,uuid,text,text,text,boolean)','EXECUTE')
   or has_table_privilege('authenticated','public.payment_receiving_accounts','SELECT')
   or has_column_privilege('authenticated','public.pey_qr_attempts','bank_account_id','SELECT')
   or has_table_privilege('authenticated','public.pey_qr_attempts','UPDATE') then
   raise exception 'Permisos del emisor demasiado amplios';
 end if;

 -- Sin cuenta autorizada no hay cobro real.
 begin
   perform * from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago Pey piloto A',900,100);
   raise exception 'Cobro sin cuenta autorizada';
 exception when insufficient_privilege then null; end;

 -- Solo el propietario vincula; staff no.
 begin
   perform public.authorize_pey_account(a,st,api,bank,'ACTIVE',true);
   raise exception 'Staff vinculó una cuenta';
 exception when insufficient_privilege then null; end;
 -- Una cuenta pendiente no puede habilitar cobros reales.
 begin
   perform public.authorize_pey_account(a,oa,api,bank,'PENDING',true);
   raise exception 'Cuenta pendiente habilitada';
 exception when check_violation then null; end;
 perform public.authorize_pey_account(a,oa,api,bank,'ACTIVE',true);
 -- Otro negocio no puede usar la misma cuenta receptora.
 begin
   perform public.authorize_pey_account(b,ob,api,bank,'ACTIVE',false);
   raise exception 'Dos negocios con la misma cuenta';
 exception when sqlstate 'PT409' then null; end;
 -- Solo un negocio con cobros reales durante el piloto.
 begin
   perform public.authorize_pey_account(b,ob,api,bank2,'ACTIVE',true);
   raise exception 'Dos negocios en vivo';
 exception when unique_violation then null; end;
 perform public.authorize_pey_account(b,ob,api,bank2,'ACTIVE',false);
 begin
   perform * from public.begin_pey_qr(b,ob,gen_random_uuid(),items,null,null,null,null,api,bank2,'Pago B',900,100);
   raise exception 'Negocio fuera del piloto cobró';
 exception when insufficient_privilege then null; end;
 -- Configuración del servidor discrepante con la vinculación.
 begin
   perform * from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank2,'Pago A',900,100);
   raise exception 'Cuenta del servidor discrepante aceptada';
 exception when insufficient_privilege then null; end;
 -- Un usuario de otro negocio no puede emitir para A.
 begin
   perform * from public.begin_pey_qr(a,ob,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
   raise exception 'Actor ajeno emitió';
 exception when insufficient_privilege then null; end;
 -- Límite del piloto y vigencia de Pey.
 begin
   perform * from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,10);
   raise exception 'Límite del piloto ignorado';
 exception when sqlstate 'PT422' then null; end;
 begin
   perform * from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',300,100);
   raise exception 'Vigencia menor a 360 s aceptada';
 exception when invalid_parameter_value then null; end;

 -- Reserva única: el reintento no vuelve a llamar a Pey.
 select * into row from public.begin_pey_qr(a,oa,k,items,null,null,null,null,api,bank,'Pago Pey piloto A',900,100);
 if not row.claimed or row.status<>'started' or row.amount<>'51.00' or row.num_ref !~ '^[0-9]{7}$' then raise exception 'Reserva inicial %',row; end if;
 select * into again from public.begin_pey_qr(a,oa,k,items,null,null,null,null,api,bank,'Pago Pey piloto A',900,100);
 if again.claimed or again.request_id<>row.request_id or again.num_ref<>row.num_ref then raise exception 'Reintento reclamó otra llamada'; end if;
 begin
   perform * from public.begin_pey_qr(a,oa,k,'[{"concept":"Otro","unit_price":"1","quantity":"1"}]',null,null,null,null,api,bank,'Pago Pey piloto A',900,100);
   raise exception 'Clave reutilizada con otro contenido';
 exception when sqlstate 'PT409' then null; end;
 r:=row.request_id; ref:=row.num_ref;
 if (select expires_at from public.payment_requests where id=r) < now()+interval '15 minutes' then raise exception 'Vigencia interna'; end if;

 -- Webhook que llega antes de guardar el QR: no confirma.
 code:=public.ingest_verify_pey('msg_early_'||ref,'01K0000000000000000000001T','codi.qr.payment_received',51,paid,ref,api,'qr-fixture-a',bank);
 if code<>'queued' or (select state from public.payment_requests where id=r)<>'review' then raise exception 'Evento previo al QR confirmó'; end if;

 -- Flujo normal con otra solicitud.
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago Pey piloto A',900,100);
 r:=row.request_id; ref:=row.num_ref;
 code:=public.finish_pey_qr(r,'created','qr-fixture-b','https://fixture.invalid/qr','iVBORw0KGgo=',201,null,null);
 if code<>'created'
   or (select external_request from public.payment_requests where id=r)<>'qr-fixture-b' then raise exception 'QR no persistido'; end if;
 if public.finish_pey_qr(r,'failed',null,null,null,500,'X',null)<>'created' then raise exception 'Resultado sobrescrito'; end if;
 code:=public.ingest_verify_pey('msg_ok_'||ref,'01K0000000000000000000002T','codi.qr.payment_received',51,paid,ref,api,'qr-fixture-b',bank);
 if code<>'queued' or (select state from public.payment_requests where id=r)<>'confirmed'
   or (select count(*) from public.checkout_payments p join public.payment_requests q on q.operation_id=p.operation_id where q.id=r)<>1 then
   raise exception 'Webhook válido no concilió'; end if;
 -- Reentrega del mismo webhook y repetición de la misma transacción.
 if public.ingest_verify_pey('msg_ok_'||ref,'01K0000000000000000000002T','codi.qr.payment_received',51,paid,ref,api,'qr-fixture-b',bank)<>'duplicate'
   or public.ingest_verify_pey('msg_otro_'||ref,'01K0000000000000000000002T','codi.qr.payment_received',51,paid,ref,api,'qr-fixture-b',bank)<>'duplicate' then
   raise exception 'Duplicado no idempotente'; end if;
 -- Segundo pago bancario real del mismo QR: evidencia separada, sin ingreso duplicado.
 code:=public.ingest_verify_pey('msg_segundo_'||ref,'01K0000000000000000000003T','codi.qr.payment_received',51,paid,ref,api,'qr-fixture-b',bank);
 if code<>'queued' or (select state from public.payment_requests where id=r)<>'confirmed'
   or (select count(*) from public.payment_events where request_id=r)<>2
   or not exists(select 1 from public.payment_events where request_id=r and transaction_id='01K0000000000000000000003T' and outcome='review' and reason='already_confirmed')
   or (select count(*) from public.checkout_payments p join public.payment_requests q on q.operation_id=p.operation_id where q.id=r)<>1 then
   raise exception 'Segundo pago real mal registrado'; end if;

 -- Discrepancias: importe, cuenta receptora, API key, QR y pago tardío.
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
 perform public.finish_pey_qr(row.request_id,'created','qr-fixture-c','qr-c',null,201,null,null);
 perform public.ingest_verify_pey('msg_amount','01K0000000000000000000004T','codi.qr.payment_received',50.99,paid,row.num_ref,api,'qr-fixture-c',bank);
 if not exists(select 1 from public.payment_events where request_id=row.request_id and reason='amount') then raise exception 'Importe discrepante'; end if;
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
 perform public.finish_pey_qr(row.request_id,'created','qr-fixture-d','qr-d',null,201,null,null);
 perform public.ingest_verify_pey('msg_recipient','01K0000000000000000000005T','codi.qr.payment_received',51,paid,row.num_ref,api,'qr-fixture-d',bank2);
 if not exists(select 1 from public.payment_events where request_id=row.request_id and reason='recipient') then raise exception 'Cuenta incorrecta'; end if;
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
 perform public.finish_pey_qr(row.request_id,'created','qr-fixture-e','qr-e',null,201,null,null);
 perform public.ingest_verify_pey('msg_late','01K0000000000000000000006T','codi.qr.payment_received',51,now()+interval '2 hours',row.num_ref,api,'qr-fixture-e',bank);
 if not exists(select 1 from public.payment_events where request_id=row.request_id and reason='payment_time') then raise exception 'Pago tardío'; end if;
 perform public.ingest_verify_pey('msg_key','01K0000000000000000000007T','codi.qr.payment_received',51,paid,row.num_ref,'01JZZZZZZZZZZZZZZZZZZZZZZD','qr-fixture-e',bank);
 if not exists(select 1 from public.payment_events where transaction_id='01K0000000000000000000007T' and request_id is null and reason='unknown_reference') then raise exception 'API key ajena'; end if;

 -- Resultados del proveedor: rechazo definitivo y respuesta ambigua.
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
 code:=public.finish_pey_qr(row.request_id,'failed',null,null,null,429,'CALL_LIMIT_REACHED','req-1');
 if code<>'failed'
   or (select state from public.payment_requests where id=row.request_id)<>'failed' then raise exception 'Rechazo'; end if;
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
 code:=public.finish_pey_qr(row.request_id,'ambiguous',null,null,null,null,'timeout',null);
 if code<>'ambiguous'
   or (select state from public.payment_requests where id=row.request_id)<>'review' then raise exception 'Timeout ambiguo'; end if;
 -- Identificador de QR repetido por el proveedor: revisión, nunca dos solicitudes con el mismo QR.
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),items,null,null,null,null,api,bank,'Pago A',900,100);
 code:=public.finish_pey_qr(row.request_id,'created','qr-fixture-b','qr',null,201,null,null);
 if code<>'ambiguous'
   or (select state from public.payment_requests where id=row.request_id)<>'review' then raise exception 'QR repetido'; end if;

 -- Cobro compuesto: venta de 350 y abono parcial de 200 en un solo QR.
 select * into row from public.begin_pey_qr(a,oa,gen_random_uuid(),'[{"concept":"Servicio","unit_price":"350","quantity":"1"}]',
   null,d,200,null,api,bank,'Pago A',900,1000);
 if row.amount<>'550.00' then raise exception 'Compuesto %',row.amount; end if;
 perform public.finish_pey_qr(row.request_id,'created','qr-fixture-f','qr-f',null,201,null,null);
 if (select pending_amount from public.debt_balances where id=d)<>600 then raise exception 'El pendiente cambió el saldo'; end if;
 perform public.ingest_verify_pey('msg_comp','01K0000000000000000000008T','codi.qr.payment_received',550,paid,row.num_ref,api,'qr-fixture-f',bank);
 if (select state from public.payment_requests where id=row.request_id)<>'confirmed'
   or (select pending_amount from public.debt_balances where id=d)<>400
   or (select p.amount from public.checkout_payments p join public.payment_requests q on q.operation_id=p.operation_id where q.id=row.request_id)<>350
   or (select verify_provider from public.checkout_payments p join public.payment_requests q on q.operation_id=p.operation_id where q.id=row.request_id)<>'pey' then
   raise exception 'Distribución compuesta'; end if;

 -- Separación: una solicitud local nunca acepta evidencia Pey.
 r:=public.create_verify_request(a,oa,gen_random_uuid(),items,null,null,null,null,'local','LOCAL-sep','local-fixture','local-sep','cuenta-ficticia-vark',now()+interval '10 minutes');
 perform public.ingest_verify_pey('msg_sep','01K0000000000000000000009T','codi.qr.payment_received',51,paid,'LOCAL-sep','local-fixture','local-sep','cuenta-ficticia-vark');
 if (select state from public.payment_requests where id=r)<>'pending' then raise exception 'Pey tocó una simulación'; end if;
 perform set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
end;
$test$;

-- Aislamiento: B no ve intentos, QR ni solicitudes de A.
set local role authenticated;
do $test$
begin
 if exists(select 1 from public.pey_qr_attempts where business_id='29000000-0000-4000-8000-000000000001')
   or exists(select 1 from public.payment_requests where business_id='29000000-0000-4000-8000-000000000001') then
   raise exception 'Exposición entre empresas'; end if;
 if not exists(select 1 from public.pey_qr_attempts) then null; end if;
end;
$test$;
reset role;
select set_config('request.jwt.claims','{"sub":"19000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
set local role authenticated;
do $test$
begin
 if not exists(select qr_string from public.pey_qr_attempts where business_id='29000000-0000-4000-8000-000000000001' and status='created') then
   raise exception 'El negocio no ve su QR'; end if;
end;
$test$;
select 'OK Pey: cuenta única por negocio, piloto único, reserva sin reintento, QR, duplicados, segundo pago, discrepancias, compuesto, separación y RLS' as resultado;
reset role;

do $test$
declare
  business uuid := '29000000-0000-4000-8000-000000000001';
  owner_id uuid := '19000000-0000-4000-8000-000000000001';
  credential text := repeat('a',64);
  signed_key text := '01JZZZZZZZZZZZZZZZZZZZZZZA';
  tx_id text := '01K0000000000000000000009X';
  items jsonb := '[{"concept":"Piloto","unit_price":"0.01","quantity":"1"}]';
  binding uuid;
  request_key uuid := gen_random_uuid();
  attempt record;
  replay record;
  poll_attempt record;
  commercial_amount numeric;
  first_claim record;
  second_claim record;
  poll_transaction text := '01K0000000000000000000009Y';
begin
  if has_function_privilege('authenticated','public.ingest_verified_pey_qr(text,text,numeric,timestamptz,text,text,text,text,text,uuid)','EXECUTE') then
    raise exception 'Conciliación accesible a una sesión';
  end if;
  begin
    perform public.authorize_pey_credentials(business,owner_id,'api_key_default',null,null,credential,false,true);
    raise exception 'Autorización sin cotejo del portal';
  exception when invalid_parameter_value then null; end;
  binding := public.authorize_pey_credentials(business,owner_id,'api_key_default',null,null,credential,true,true);
  foreach commercial_amount in array array[0.01,20,100,500,1000] loop
    select * into attempt from public.begin_pey_qr_with_credentials(business,owner_id,gen_random_uuid(),
      jsonb_build_array(jsonb_build_object('concept','Prueba','unit_price',commercial_amount::text,'quantity','1')),
      null,null,null,null,null,'Prueba',360,1000,'api_key_default',credential);
    if not attempt.claimed or attempt.amount::numeric <> commercial_amount then
      raise exception 'La reserva simulada cambió el importe %', commercial_amount;
    end if;
  end loop;
  begin
    perform * from public.begin_pey_qr_with_credentials(business,owner_id,gen_random_uuid(),items,null,null,null,null,null,
      'Piloto',360,1000.01,'api_key_default',credential);
    raise exception 'Se aceptó un tope superior al máximo interno';
  exception when invalid_parameter_value then null; end;
  begin
    perform * from public.begin_pey_qr_with_credentials(business,owner_id,request_key,items,null,null,null,null,null,
      'Piloto',360,0.01,'api_key_default',repeat('b',64));
    raise exception 'Se aceptó otra credencial';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.begin_pey_qr_with_credentials(business,owner_id,request_key,
      '[{"concept":"Piloto","unit_price":"0.02","quantity":"1"}]',null,null,null,null,null,'Piloto',360,0.01,'api_key_default',credential);
    raise exception 'Se reservó más de un centavo';
  exception when sqlstate 'PT422' then null; end;
  select * into attempt from public.begin_pey_qr_with_credentials(business,owner_id,request_key,items,null,null,null,null,null,
    'Piloto',360,0.01,'api_key_default',credential);
  select * into replay from public.begin_pey_qr_with_credentials(business,owner_id,request_key,items,null,null,null,null,null,
    'Piloto',360,0.01,'api_key_default',credential);
  if not attempt.claimed or replay.claimed or attempt.request_id <> replay.request_id then
    raise exception 'Reserva repetible de QR';
  end if;
  perform public.finish_pey_qr(attempt.request_id,'created','fixture-credential-qr','qr',null,201,null,null);
  if (select state from public.payment_requests where id=attempt.request_id) <> 'pending' then raise exception '201 alteró pago'; end if;
  begin
    perform public.ingest_verified_pey_qr('msg_bad_signed_key',tx_id,0.01,now(),attempt.num_ref,null,
      'fixture-credential-qr',null,'Piloto',binding);
    raise exception 'Evidencia sin el ID firmado';
  exception when invalid_parameter_value then null; end;
  if public.ingest_verified_pey_qr('msg_wrong_binding','01K0000000000000000000009V',0.01,now(),attempt.num_ref,signed_key,
      'fixture-credential-qr',null,'Piloto',gen_random_uuid()) <> 'queued'
     or (select state from public.payment_requests where id=attempt.request_id) <> 'pending' then
    raise exception 'Una credencial ajena afectó el pago';
  end if;
  if public.ingest_verified_pey_qr('msg_new_credentials',tx_id,0.01,now(),attempt.num_ref,signed_key,
      'fixture-credential-qr',null,'Piloto',binding) <> 'queued' then raise exception 'Evidencia no aceptada'; end if;
  if (select state from public.payment_requests where id=attempt.request_id) <> 'confirmed'
    or (select provider_key from public.payment_events where payment_events.transaction_id=tx_id) <> signed_key then
    raise exception 'Conciliación de credenciales incorrecta';
  end if;
  if public.ingest_verified_pey_qr('msg_new_credentials_retry',tx_id,0.01,now(),attempt.num_ref,signed_key,
      'fixture-credential-qr',null,'Piloto',binding) <> 'duplicate' then raise exception 'Transacción repetida'; end if;
  if public.ingest_verified_pey_qr('msg_new_credentials','01K0000000000000000000009W',0.01,now(),attempt.num_ref,signed_key,
      'fixture-credential-qr',null,'Piloto',binding) <> 'duplicate' then raise exception 'Entrega repetida'; end if;

  select * into poll_attempt from public.begin_pey_qr_with_credentials(business,owner_id,gen_random_uuid(),items,
    null,null,null,null,null,'Piloto',360,0.01,'api_key_default',credential);
  perform public.finish_pey_qr(poll_attempt.request_id,'created','fixture-polled-qr','qr',null,201,null,null);
  if has_function_privilege('authenticated',
    'public.finish_pey_qr_reconciliation(uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text)','EXECUTE') then
    raise exception 'El respaldo es ejecutable con una sesión de usuario';
  end if;
  if not exists (select 1 from public.list_pey_qr_reconciliation(business,credential,now()-interval '1 minute') c
    where c.request_id=poll_attempt.request_id and c.qr_id='fixture-polled-qr' and c.reference=poll_attempt.num_ref)
    or exists (select 1 from public.list_pey_qr_reconciliation(business,repeat('b',64),now()-interval '1 minute'))
    or exists (select 1 from public.list_pey_qr_reconciliation(business,credential,now()+interval '1 second')) then
    raise exception 'El listado no respeta el alcance del respaldo';
  end if;
  if public.finish_pey_qr_reconciliation(business,poll_attempt.request_id,'fixture-polled-qr','9999999',credential,
    'paid',null,poll_transaction,0.01,'MXN',now(),'Piloto') <> 'skipped' then
    raise exception 'El respaldo aceptó una referencia ajena';
  end if;
  perform public.record_signed_pey_qr_receipt(poll_attempt.request_id,binding,'fixture-polled-qr',
    poll_attempt.num_ref,0.02,date_trunc('second',now()),'Piloto',null);
  if (select state from public.payment_requests where id=poll_attempt.request_id) <> 'pending' then
    raise exception 'Una alerta con importe incorrecto cambió el estado';
  end if;
  perform public.record_signed_pey_qr_receipt(poll_attempt.request_id,binding,'fixture-polled-qr',
    poll_attempt.num_ref,0.01,date_trunc('second',now()),'Piloto',null);
  if (select state from public.payment_requests where id=poll_attempt.request_id) <> 'processing'
    or exists (select 1 from public.payment_events where request_id=poll_attempt.request_id) then
    raise exception 'La recepción solo debe dejar el pago en verificación';
  end if;

  if has_function_privilege('authenticated','public.claim_pey_qr_status_retry(uuid,text,uuid)','EXECUTE') then
    raise exception 'Una cuenta puede solicitar una reserva directa';
  end if;
  if (select status from public.claim_pey_qr_status_retry(gen_random_uuid(),credential,poll_attempt.request_id)) <> 'inactive' then
    raise exception 'El reintento permitió consultar otro negocio';
  end if;
  select * into first_claim from public.claim_pey_qr_reconciliation(business,credential,now()-interval '1 minute',poll_attempt.request_id);
  if (select status from public.claim_pey_qr_status_retry(business,credential,poll_attempt.request_id)) <> 'waiting' then
    raise exception 'La consulta de estado no respetó la reserva del respaldo';
  end if;
  if first_claim.lease_id is null or exists (
    select 1 from public.claim_pey_qr_reconciliation(business,credential,now()-interval '1 minute',poll_attempt.request_id)
  ) then raise exception 'Dos procesos reservaron la misma solicitud'; end if;
  if public.complete_pey_qr_reconciliation(first_claim.lease_id,business,poll_attempt.request_id,
    'fixture-polled-qr',poll_attempt.num_ref,credential,
    'provider_error','http_503',null,null,null,null,null) <> 'provider_error' then
    raise exception 'El error del proveedor no se registró';
  end if;
  if (select state from public.payment_requests where id=poll_attempt.request_id) <> 'processing'
    or exists (select 1 from public.claim_pey_qr_reconciliation(business,credential,now()-interval '1 minute') c
      where c.request_id=poll_attempt.request_id) then
    raise exception 'El error del proveedor no se registró con espera';
  end if;

  if (select status from public.claim_pey_qr_status_retry(business,credential,poll_attempt.request_id)) <> 'unavailable'
    or exists (select 1 from vark_verify_private.pey_poll_leases where request_id=poll_attempt.request_id) then
    raise exception 'El reintento omitió la espera después del error';
  end if;
  update public.pey_qr_reconciliation_checks set checked_at=now()-interval '16 minutes' where request_id=poll_attempt.request_id;
  select * into first_claim from public.claim_pey_qr_status_retry(business,credential,poll_attempt.request_id);
  update vark_verify_private.pey_poll_leases set expires_at=now()-interval '1 second' where request_id=poll_attempt.request_id;
  select * into second_claim from public.claim_pey_qr_reconciliation(business,credential,now()-interval '1 minute',poll_attempt.request_id);
  if second_claim.lease_id is null or second_claim.lease_id is not distinct from first_claim.lease_id
    or public.complete_pey_qr_reconciliation(first_claim.lease_id,business,poll_attempt.request_id,
      'fixture-polled-qr',poll_attempt.num_ref,credential,'paid',null,poll_transaction,0.01,'MXN',
      date_trunc('second',now()),'Piloto') <> 'lease_expired' then
    raise exception 'Un proceso interrumpido bloqueó o reanudó una reserva vencida';
  end if;
  if public.complete_pey_qr_reconciliation(second_claim.lease_id,business,poll_attempt.request_id,
    'fixture-polled-qr',poll_attempt.num_ref,credential,
    'paid',null,poll_transaction,0.01,'MXN',date_trunc('second', now()),'Piloto') <> 'confirmed' then
    raise exception 'El respaldo no confirmó el pago autenticado';
  end if;
  if (select state from public.payment_requests where id=poll_attempt.request_id) <> 'confirmed'
    or (select count(*) from public.payment_events where transaction_id=poll_transaction and delivery_id is null
      and outcome='applied') <> 1 then
    raise exception 'El respaldo no aplicó un único pago autenticado';
  end if;
  if public.ingest_verified_pey_qr('msg_signed_after_poll',poll_transaction,0.01,date_trunc('second', now()),
    poll_attempt.num_ref,signed_key,'fixture-polled-qr',null,'Piloto',binding) <> 'queued' then
    raise exception 'La entrega auténtica posterior no quedó registrada';
  end if;
  if public.ingest_verified_pey_qr('msg_signed_after_poll',poll_transaction,0.01,date_trunc('second', now()),
    poll_attempt.num_ref,signed_key,'fixture-polled-qr',null,'Piloto',binding) <> 'duplicate'
    or public.finish_pey_qr_reconciliation(business,poll_attempt.request_id,'fixture-polled-qr',poll_attempt.num_ref,credential,
      'paid',null,poll_transaction,0.01,'MXN',date_trunc('second', now()),'Piloto') <> 'duplicate'
    or (select count(*) from public.checkout_payments p join public.payment_requests r on r.operation_id=p.operation_id
      where r.id=poll_attempt.request_id and p.verify_provider='pey' and p.amount=0.01) <> 1
    or (select count(*) from public.pey_webhook_events where transaction_id=poll_transaction) <> 1 then
    raise exception 'El respaldo y el webhook no deduplicaron el mismo pago';
  end if;
  if exists (select 1 from public.claim_pey_qr_reconciliation(business,credential,now()-interval '1 minute',poll_attempt.request_id)) then
    raise exception 'El respaldo volvió a reservar un pago conciliado';
  end if;
end;
$test$;
select 'OK Pey: vinculación por credenciales, reserva de un centavo y evidencia doble sin duplicados' as resultado;
rollback;
