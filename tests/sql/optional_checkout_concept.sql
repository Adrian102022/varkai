begin;

insert into auth.users(id,email) values ('c0470000-0000-4000-8000-000000000001','p047-sql@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('c0470000-0000-4000-8000-000000000002','Cobros ficticios','c0470000-0000-4000-8000-000000000001','c0470000-0000-4000-8000-000000000003');
insert into public.business_members(id,business_id,user_id,role) values
 ('c0470000-0000-4000-8000-000000000003','c0470000-0000-4000-8000-000000000002','c0470000-0000-4000-8000-000000000001','owner');

do $test$
declare
  actor uuid := 'c0470000-0000-4000-8000-000000000001';
  business uuid := 'c0470000-0000-4000-8000-000000000002';
  item jsonb := '[{"unit_price":"0.01","quantity":"1"}]';
  fingerprint text := repeat('c',64);
  request_key uuid := gen_random_uuid();
  binding uuid;
  operation uuid;
  attempt record;
  replay record;
  outcome text;
  reason text;
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
  operation:=public.create_checkout(business,gen_random_uuid(),'cash',item,null,null,null,'0.01');
  if not exists (select 1 from public.checkout_items where operation_id=operation and concept='') then
    raise exception 'Efectivo sin concepto no se conservó';
  end if;
  begin
    perform public.create_checkout(business,gen_random_uuid(),'credit',item,null,null,null,null);
    raise exception 'Fiado sin concepto aceptado';
  exception when invalid_parameter_value then null; end;
  binding:=public.authorize_pey_credentials(business,actor,'api_key_default',null,null,fingerprint,true,true);
  select * into attempt from public.begin_pey_qr_with_credentials(business,actor,request_key,item,
    null,null,null,null,null,'',360,0.01,'api_key_default',fingerprint);
  select * into replay from public.begin_pey_qr_with_credentials(business,actor,request_key,item,
    null,null,null,null,null,'',360,0.01,'api_key_default',fingerprint);
  if not attempt.claimed or replay.claimed or attempt.request_id <> replay.request_id or attempt.concept <> '' then
    raise exception 'Reserva sin concepto o deduplicación incorrecta';
  end if;
  perform public.finish_pey_qr(attempt.request_id,'created','fixture-p047','fixture-no-pagable',null,201,null,null);
  outcome := public.ingest_verified_pey_qr('fixture-p047-delivery','01K0000000000000000000009T',0.01,now(),
      attempt.num_ref,'01K0000000000000000000009S','fixture-p047',null,'',binding);
  select e.reason into reason from public.payment_events e where e.transaction_id='01K0000000000000000000009T';
  if outcome <> 'queued' or not exists (select 1 from public.payment_events e where request_id=attempt.request_id and e.outcome='applied') then
    raise exception 'Conciliación ficticia % (%)', outcome, reason;
  end if;
end;
$test$;

rollback;
