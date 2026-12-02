begin;
insert into auth.users(id,email) values
 ('18000000-0000-4000-8000-000000000001','verify-sql-a@example.test'),
 ('18000000-0000-4000-8000-000000000002','verify-sql-b@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('28000000-0000-4000-8000-000000000001','Verify local A','18000000-0000-4000-8000-000000000001','38000000-0000-4000-8000-000000000001'),
 ('28000000-0000-4000-8000-000000000002','Verify local B','18000000-0000-4000-8000-000000000002','38000000-0000-4000-8000-000000000002');
insert into public.business_members(id,business_id,user_id,role) values
 ('38000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000001','18000000-0000-4000-8000-000000000001','owner'),
 ('38000000-0000-4000-8000-000000000002','28000000-0000-4000-8000-000000000002','18000000-0000-4000-8000-000000000002','owner');
insert into public.customers(id,business_id,name) values
 ('48000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000001','Ana');
insert into public.debts(id,business_id,client_id,created_by,concept,original_amount,due_date) values
 ('58000000-0000-4000-8000-000000000001','28000000-0000-4000-8000-000000000001','48000000-0000-4000-8000-000000000001','18000000-0000-4000-8000-000000000001','Saldo de prueba',600,'2099-01-01');

-- Falla después de insertar evidencia, solo para el importe de esta prueba.
alter table public.checkout_payments add constraint verify_test_failure
 check (business_id<>'28000000-0000-4000-8000-000000000001' or amount<>99.99) not valid;

do $test$
declare
 b uuid := '28000000-0000-4000-8000-000000000001';
 a uuid := '18000000-0000-4000-8000-000000000001';
 d uuid := '58000000-0000-4000-8000-000000000001';
 k uuid := gen_random_uuid();
 r uuid;
 comp uuid;
 changed uuid;
 bad uuid;
 broken uuid;
 scenario text;
 code text;
 ex timestamptz := now()+interval '10 minutes';
begin
 if has_function_privilege('authenticated','public.ingest_verify_local(uuid,text,text)','EXECUTE')
   or has_function_privilege('anon','public.ingest_verify_pey(text,text,text,numeric,timestamptz,text,text,text,text)','EXECUTE')
   or has_table_privilege('authenticated','public.payment_requests','UPDATE') then
   raise exception 'El usuario de API puede modificar pagos';
 end if;
 r:=public.create_verify_request(b,a,k,'[{"concept":"Mercancía","unit_price":"50.00","quantity":"3"}]',
   null,null,null,null,'local','producto','local-key','producto','cuenta',ex);
 if (select amount from public.payment_requests where id=r)<>150
    or exists(select 1 from public.checkout_payments where business_id=b) then raise exception 'Solicitud pendiente incorrecta'; end if;
 if public.create_verify_request(b,a,k,'[{"concept":"Mercancía","unit_price":"50.00","quantity":"3"}]',
   null,null,null,null,'local','producto','local-key','producto','cuenta',ex)<>r then raise exception 'Alta idempotente'; end if;
 if public.ingest_verify_local(r,'test-018-producto','txn-018-producto')<>'confirmed'
   or public.ingest_verify_local(r,'test-018-producto-ret','txn-018-producto')<>'duplicate' then raise exception 'Dedupe'; end if;
 perform public.ingest_verify_local(r,'test-018-producto-segundo','txn-018-producto-segundo');
 if (select state from public.payment_requests where id=r)<>'confirmed'
   or (select count(*) from public.checkout_payments where business_id=b)<>1 then raise exception 'Segundo pago de QR duplicó ingresos'; end if;

 r:=public.create_verify_request(b,a,gen_random_uuid(),'[]',null,d,200,null,'local','parcial','local-key','parcial','cuenta',ex);
 if (select pending_amount from public.debt_balances where id=d)<>600 then raise exception 'Un pendiente cambió el saldo'; end if;
 code:=public.ingest_verify_local(r,'test-018-parcial','txn-018-parcial');
 if code<>'confirmed' or (select pending_amount from public.debt_balances where id=d)<>400 then raise exception 'Saldo parcial incorrecto'; end if;

 comp:=public.create_verify_request(b,a,gen_random_uuid(),'[{"concept":"Servicio","unit_price":"350","quantity":"1"}]',
   null,d,200,null,'local','compuesto','local-key','compuesto','cuenta',ex);
 if (select amount from public.payment_requests where id=comp)<>550 then raise exception 'Compuesto incorrecto'; end if;
 perform public.ingest_verify_local(comp,'test-018-compuesto','txn-018-compuesto');
 if (select sum(amount) from public.checkout_payments where business_id=b)<>500
   or (select pending_amount from public.debt_balances where id=d)<>200
   or (select sum(amount) from public.debt_payments where debt_id=d)<>400 then raise exception 'Distribución incorrecta'; end if;

 changed:=public.create_verify_request(b,a,gen_random_uuid(),'[]',null,d,200,null,'local','cambio','local-key','cambio','cuenta',ex);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 perform public.register_debt_payment(b,d,gen_random_uuid(),100,'efectivo');
 code:=public.ingest_verify_local(changed,'test-018-cambio','txn-018-cambio');
 if code<>'review'
   or (select pending_amount from public.debt_balances where id=d)<>100 then raise exception 'Abono preexistente ignorado'; end if;

 foreach scenario in array array['amount','recipient','currency','payment_time','request_identity'] loop
   bad:=public.create_verify_request(b,a,gen_random_uuid(),'[{"concept":"Revisión","unit_price":"1","quantity":"1"}]',
      null,null,null,null,'local',scenario,'local-key',scenario,'cuenta',ex);
   code:=vark_verify_private.match_event('local','test-018-'||scenario,'txn-018-'||scenario,scenario,'local-key',
      case when scenario<>'request_identity' then scenario end,case when scenario<>'recipient' then 'cuenta' end,
      case when scenario='amount' then 2 else 1 end,case when scenario='currency' then 'USD' else 'MXN' end,
      case when scenario='payment_time' then ex+interval '1 second' else now() end);
   if code<>'review' or not exists(select 1 from public.payment_events where request_id=bad and reason=scenario) then
      raise exception 'Revisión falló %',scenario;
   end if;
 end loop;
 if vark_verify_private.match_event('local','test-018-unknown','txn-018-unknown','desconocida','local-key','x','cuenta',1,'MXN',now())<>'review'
   then raise exception 'Referencia desconocida aplicada'; end if;

 broken:=public.create_verify_request(b,a,gen_random_uuid(),'[{"concept":"Fallo","unit_price":"99.99","quantity":"1"}]',
   null,null,null,null,'local','fallo','local-key','fallo','cuenta',ex);
 begin
   perform public.ingest_verify_local(broken,'test-018-fallo','txn-018-fallo');
   raise exception 'Se esperaba falla de persistencia';
 exception when check_violation then null; end;
 if exists(select 1 from public.payment_events where request_id=broken) or (select state from public.payment_requests where id=broken)<>'pending'
   then raise exception 'Persistencia parcial'; end if;

 perform set_config('request.jwt.claims','{"sub":"18000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
end;
$test$;

set local role authenticated;
do $test$
begin
 if exists(select id from public.payment_requests where business_id='28000000-0000-4000-8000-000000000001')
   or exists(select id from public.payment_events where business_id='28000000-0000-4000-8000-000000000001')
   then raise exception 'Exposición entre empresas'; end if;
end;
$test$;
select 'OK VARK Verify: pendiente, idempotencia, parcial, compuesto, evidencia, revisión, atomicidad y RLS' as resultado;
rollback;
