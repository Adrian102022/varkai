-- Prompt 020.6 · VARK Confirm: la autorización exige la versión revisada, la sesión propia y una sola ejecución.
begin;
insert into auth.users(id,email) values
 ('20600000-0000-4000-8000-000000000001','confirm-a@example.test'),
 ('20600000-0000-4000-8000-000000000002','confirm-b@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('20600000-0000-4000-8000-00000000000a','Confirm A','20600000-0000-4000-8000-000000000001','20600000-0000-4000-8000-0000000000a1'),
 ('20600000-0000-4000-8000-00000000000b','Confirm B','20600000-0000-4000-8000-000000000002','20600000-0000-4000-8000-0000000000b1');
insert into public.business_members(id,business_id,user_id,role) values
 ('20600000-0000-4000-8000-0000000000a1','20600000-0000-4000-8000-00000000000a','20600000-0000-4000-8000-000000000001','owner'),
 ('20600000-0000-4000-8000-0000000000b1','20600000-0000-4000-8000-00000000000b','20600000-0000-4000-8000-000000000002','owner');
insert into public.customers(id,business_id,name) values
 ('20600000-0000-4000-8000-0000000000c1','20600000-0000-4000-8000-00000000000a','Clienta ficticia');
insert into public.debts(id,business_id,client_id,created_by,concept,original_amount,due_date) values
 ('20600000-0000-4000-8000-0000000000d1','20600000-0000-4000-8000-00000000000a','20600000-0000-4000-8000-0000000000c1',
  '20600000-0000-4000-8000-000000000001','Saldo ficticio',600,'2099-01-01');

create temp table t_ctx(name text primary key, value text) on commit drop;
grant all on t_ctx to authenticated;
select set_config('request.jwt.claims','{"sub":"20600000-0000-4000-8000-000000000001","session_id":"20600000-0000-4000-8000-0000000000e1","role":"authenticated"}',true);

-- Prepara una propuesta de abono como lo hace el servidor (rol de servicio) y guarda su id y huella.
create function pg_temp.prepare(p_amount text, p_balance text) returns void language plpgsql as $$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; turn jsonb; offer jsonb;
begin
  scope := coalesce((select value from t_ctx where name='scope')::uuid, public.ai_open_workspace(a));
  turn := public.ai_take_turn(a,scope);
  offer := public.ai_complete_turn(a,(turn->>'actor')::uuid,(turn->>'session')::uuid,scope,(turn->>'turn')::int,'{}','payment',
    jsonb_build_object('customer','20600000-0000-4000-8000-0000000000c1','debt','20600000-0000-4000-8000-0000000000d1',
      'amount',p_amount,'method','efectivo','balance',p_balance));
  insert into t_ctx values ('scope',scope::text),('offer',offer->>'id'),('digest',offer->>'digest'),('risk',offer->>'risk')
    on conflict (name) do update set value=excluded.value;
end;
$$;
grant execute on function pg_temp.prepare(text,text) to authenticated;

select pg_temp.prepare('150.00','600.00');
do $t$ begin
  if (select value from t_ctx where name='risk') <> 'high' then raise exception 'Riesgo de abono distinto de alto'; end if;
  if (select digest from vark_ai_private.proposals where id=(select value from t_ctx where name='offer')::uuid)
     <> encode(sha256(convert_to((select payload::text from vark_ai_private.proposals where id=(select value from t_ctx where name='offer')::uuid),'UTF8')),'hex')
  then raise exception 'Huella distinta del contenido'; end if;
end $t$;

set local role authenticated;
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; offer uuid; digest text; result jsonb;
begin
  select value::uuid into scope from t_ctx where name='scope';
  select value::uuid into offer from t_ctx where name='offer';
  select value into digest from t_ctx where name='digest';
  begin perform public.ai_confirm(a,scope,offer); raise exception 'Ruta sin huella abierta';
  exception when insufficient_privilege then null; end;
  begin perform * from vark_ai_private.proposals; raise exception 'Propuestas legibles por el cliente';
  exception when insufficient_privilege then null; end;
  begin perform public.ai_confirm_reviewed(a,scope,offer,repeat('0',64)); raise exception 'Huella ajena aceptada';
  exception when sqlstate 'PT409' then null; end;
  begin perform public.ai_confirm_reviewed(a,scope,offer,null); raise exception 'Huella vacía aceptada';
  exception when sqlstate 'PT409' then null; end;
  if exists (select 1 from public.debt_payments where debt_id='20600000-0000-4000-8000-0000000000d1') then raise exception 'Escritura sin autorización'; end if;
  result := public.ai_confirm_reviewed(a,scope,offer,digest);
  if result->>'kind' <> 'payment' or (result->>'replayed')::boolean then raise exception 'Primera autorización %', result; end if;
  result := public.ai_confirm_reviewed(a,scope,offer,digest);
  if not (result->>'replayed')::boolean then raise exception 'Segunda autorización ejecutó otra vez'; end if;
  if (select count(*) from public.debt_payments where debt_id='20600000-0000-4000-8000-0000000000d1') <> 1 then raise exception 'Abono duplicado'; end if;
  if (select pending_amount from public.debt_balances where id='20600000-0000-4000-8000-0000000000d1') <> 450 then raise exception 'Saldo resultante'; end if;
end $t$;
reset role;

-- Cancelar invalida la propuesta.
select pg_temp.prepare('50.00','450.00');
set local role authenticated;
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; offer uuid; digest text;
begin
  select value::uuid into scope from t_ctx where name='scope'; select value::uuid into offer from t_ctx where name='offer';
  select value into digest from t_ctx where name='digest';
  if not public.ai_cancel_proposal(a,scope,offer) then raise exception 'Cancelación no aplicada'; end if;
  if public.ai_cancel_proposal(a,scope,offer) then raise exception 'Cancelación repetida'; end if;
  begin perform public.ai_confirm_reviewed(a,scope,offer,digest); raise exception 'Propuesta cancelada autorizada';
  exception when sqlstate 'PT410' then null; end;
end $t$;
reset role;

-- Corregir (un turno nuevo) invalida la propuesta anterior.
select pg_temp.prepare('60.00','450.00');
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; offer uuid; digest text;
begin
  select value::uuid into scope from t_ctx where name='scope'; select value::uuid into offer from t_ctx where name='offer';
  select value into digest from t_ctx where name='digest';
  perform public.ai_take_turn(a,scope);
  begin perform public.ai_confirm_reviewed(a,scope,offer,digest); raise exception 'Propuesta corregida autorizada';
  exception when sqlstate 'PT410' then null; end;
end $t$;

-- Saldo distinto del revisado: se rechaza al ejecutar.
select pg_temp.prepare('70.00','999.00');
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; offer uuid; digest text;
begin
  select value::uuid into scope from t_ctx where name='scope'; select value::uuid into offer from t_ctx where name='offer';
  select value into digest from t_ctx where name='digest';
  begin perform public.ai_confirm_reviewed(a,scope,offer,digest); raise exception 'Saldo cambiado aceptado';
  exception when sqlstate 'PT409' then null; end;
end $t$;

-- Vencida.
select pg_temp.prepare('80.00','450.00');
update vark_ai_private.proposals set expires_at=now()-interval '1 second' where id=(select value from t_ctx where name='offer')::uuid;
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; offer uuid; digest text;
begin
  select value::uuid into scope from t_ctx where name='scope'; select value::uuid into offer from t_ctx where name='offer';
  select value into digest from t_ctx where name='digest';
  begin perform public.ai_confirm_reviewed(a,scope,offer,digest); raise exception 'Propuesta vencida autorizada';
  exception when sqlstate 'PT410' then null; end;
end $t$;

-- Otra sesión del mismo usuario y otro negocio no pueden autorizarla.
select pg_temp.prepare('90.00','450.00');
select set_config('request.jwt.claims','{"sub":"20600000-0000-4000-8000-000000000001","session_id":"20600000-0000-4000-8000-0000000000e2","role":"authenticated"}',true);
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; other uuid; offer uuid; digest text;
begin
  select value::uuid into scope from t_ctx where name='scope'; select value::uuid into offer from t_ctx where name='offer';
  select value into digest from t_ctx where name='digest';
  other := public.ai_open_workspace(a);
  begin perform public.ai_confirm_reviewed(a,other,offer,digest); raise exception 'Otra sesión autorizó';
  exception when insufficient_privilege then null; end;
end $t$;
select set_config('request.jwt.claims','{"sub":"20600000-0000-4000-8000-000000000002","session_id":"20600000-0000-4000-8000-0000000000e3","role":"authenticated"}',true);
do $t$
declare b uuid := '20600000-0000-4000-8000-00000000000b'; a uuid := '20600000-0000-4000-8000-00000000000a';
  scope uuid; offer uuid; digest text;
begin
  select value::uuid into offer from t_ctx where name='offer'; select value into digest from t_ctx where name='digest';
  scope := public.ai_open_workspace(b);
  begin perform public.ai_confirm_reviewed(b,scope,offer,digest); raise exception 'Otro negocio autorizó';
  exception when insufficient_privilege then null; end;
  begin perform public.ai_confirm_reviewed(a,scope,offer,digest); raise exception 'Usuario ajeno autorizó';
  exception when insufficient_privilege then null; end;
end $t$;

-- Un cobro CoDi autorizado es un borrador, nunca un pago recibido.
select set_config('request.jwt.claims','{"sub":"20600000-0000-4000-8000-000000000001","session_id":"20600000-0000-4000-8000-0000000000e1","role":"authenticated"}',true);
do $t$
declare a uuid := '20600000-0000-4000-8000-00000000000a'; scope uuid; turn jsonb; offer jsonb; result jsonb;
begin
  select value::uuid into scope from t_ctx where name='scope';
  turn := public.ai_take_turn(a,scope);
  offer := public.ai_complete_turn(a,(turn->>'actor')::uuid,(turn->>'session')::uuid,scope,(turn->>'turn')::int,'{}','checkout',
    '{"amount":"350.00","concept":"reparación","method":"codi","customer":"20600000-0000-4000-8000-0000000000c1","allocation":"200.00","debt":"20600000-0000-4000-8000-0000000000d1","balance":"450.00"}');
  result := public.ai_confirm_reviewed(a,scope,(offer->>'id')::uuid,offer->>'digest');
  if result->>'kind' <> 'checkout' or result->>'id' <> offer->>'id' then raise exception 'Cobro %', result; end if;
  if exists (select 1 from public.checkout_payments where business_id=a) or exists (select 1 from public.payment_requests where business_id=a)
    or (select count(*) from public.debt_payments where debt_id='20600000-0000-4000-8000-0000000000d1') <> 1
  then raise exception 'La autorización registró dinero recibido'; end if;
end $t$;
select 'OK VARK Confirm: huella revisada, ruta única, idempotencia, cancelación, corrección, saldo, vigencia, sesión, negocio y CoDi como borrador' resultado;
rollback;
