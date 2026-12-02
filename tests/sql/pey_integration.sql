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
rollback;
