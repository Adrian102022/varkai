-- SQL transaccional para las condiciones de tiempo y cambio de negocio.
begin;

insert into auth.users(id,email) values ('20000000-1920-4000-8000-000000000001','intelligence-sql@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('20000000-1920-4000-8000-000000000002','Intelligence SQL A','20000000-1920-4000-8000-000000000001','20000000-1920-4000-8000-000000000004'),
 ('20000000-1920-4000-8000-000000000003','Intelligence SQL B','20000000-1920-4000-8000-000000000001','20000000-1920-4000-8000-000000000005');
insert into public.business_members(id,business_id,user_id,role) values
 ('20000000-1920-4000-8000-000000000004','20000000-1920-4000-8000-000000000002','20000000-1920-4000-8000-000000000001','owner'),
 ('20000000-1920-4000-8000-000000000005','20000000-1920-4000-8000-000000000003','20000000-1920-4000-8000-000000000001','owner');
select set_config('request.jwt.claims','{"sub":"20000000-1920-4000-8000-000000000001","session_id":"20000000-1920-4000-8000-000000000006","role":"authenticated"}',true);

do $test$
declare
  a uuid := '20000000-1920-4000-8000-000000000002';
  b uuid := '20000000-1920-4000-8000-000000000003';
  scope uuid := public.ai_open_workspace(a);
  next_scope uuid;
  turn jsonb := public.ai_take_turn(a,scope);
  proposal uuid;
  correction jsonb;
begin
  proposal := (public.ai_complete_turn(a,(turn->>'actor')::uuid,(turn->>'session')::uuid,scope,
    (turn->>'turn')::int,'{"customer":"20000000-1920-4000-8000-000000000007","review":{"operation":"customers"}}','customer','{"name":"Cambio de negocio"}')->>'id')::uuid;
  update vark_ai_private.proposals set expires_at = now() - interval '1 second' where id=proposal;
  begin
    perform public.ai_confirm(a,scope,proposal);
    raise exception 'Accepted expired proposal';
  exception when sqlstate 'PT410' then null;
  end;
  update vark_ai_private.proposals set expires_at = now() + interval '4 minutes' where id=proposal;
  correction := public.ai_take_turn(a,scope);
  if correction->'slots'->'review'->>'operation' is distinct from 'customers' then raise exception 'Correction lost review'; end if;
  begin
    perform public.ai_confirm(a,scope,proposal);
    raise exception 'Accepted superseded proposal';
  exception when sqlstate 'PT410' then null;
  end;
  if (public.ai_take_turn(a,scope)->'slots') ? 'review' then raise exception 'Review reused after invalidation'; end if;
  perform public.ai_open_workspace(b);
  next_scope := public.ai_open_workspace(a);
  if next_scope=scope then raise exception 'Scope was reused'; end if;
  if public.ai_take_turn(a,next_scope)->'slots' <> '{}'::jsonb then raise exception 'Slots survived switch'; end if;
  begin
    perform public.ai_confirm(a,next_scope,proposal);
    raise exception 'Accepted proposal from the old business context';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.ai_complete_turn(a,(turn->>'actor')::uuid,(turn->>'session')::uuid,scope,
      (turn->>'turn')::int,'{}','customer','{"name":"Turno obsoleto"}');
    raise exception 'Accepted out-of-order turn';
  exception when sqlstate 'PT409' then null;
  end;
  if exists (select 1 from public.customers where business_id=a) then raise exception 'Unexpected write'; end if;
end;
$test$;
select 'OK propuestas expiradas, cambio de negocio y turnos obsoletos' resultado;
rollback;
