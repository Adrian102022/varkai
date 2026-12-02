begin;

create schema vark_ai_private;
revoke all on schema vark_ai_private from public, anon, authenticated, service_role;
grant usage on schema vark_ai_private to authenticated;

create table vark_ai_private.sessions (
  actor uuid not null references auth.users(id) on delete cascade,
  auth_session uuid not null,
  business uuid not null references public.businesses(id) on delete cascade,
  scope uuid not null default gen_random_uuid(),
  turn integer not null default 0,
  slots jsonb not null default '{}',
  touched_at timestamptz not null default now(),
  window_start timestamptz not null default now(),
  requests integer not null default 0,
  primary key (actor, auth_session),
  check (jsonb_typeof(slots) = 'object' and octet_length(slots::text) <= 6000)
);

create table vark_ai_private.proposals (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null,
  auth_session uuid not null,
  business uuid not null references public.businesses(id) on delete cascade,
  scope uuid not null,
  kind text not null check (kind in ('customer', 'debt', 'payment', 'checkout')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 3500),
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  confirmed_at timestamptz,
  result_id uuid,
  foreign key (actor, auth_session) references vark_ai_private.sessions(actor, auth_session) on delete cascade,
  check ((confirmed_at is null) = (result_id is null))
);
create index ai_proposals_session_idx on vark_ai_private.proposals(actor, auth_session, issued_at desc);
alter table vark_ai_private.sessions enable row level security;
alter table vark_ai_private.proposals enable row level security;

-- The private functions own the storage and use the JWT context, never a client-supplied actor.
create function vark_ai_private.lock_session(p_business uuid, p_open boolean default false)
returns vark_ai_private.sessions language plpgsql set search_path = '' as $$
declare
  caller uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id','')::uuid;
  current_session vark_ai_private.sessions;
begin
  if caller is null or sid is null or coalesce(auth.jwt() ->> 'is_anonymous','false') = 'true' then
    raise exception using errcode = '42501', message = 'Auth session required';
  end if;
  perform 1 from public.business_members m where m.business_id = p_business and m.user_id = caller for share;
  if not found then raise exception using errcode = '42501', message = 'Business unavailable'; end if;

  if p_open then
    insert into vark_ai_private.sessions (actor,auth_session,business) values (caller,sid,p_business)
      on conflict (actor,auth_session) do nothing;
  end if;
  select * into current_session from vark_ai_private.sessions
    where actor=caller and auth_session=sid for update;
  if not found then raise exception using errcode = 'PT409', message = 'Conversation inactive'; end if;
  if p_open and (current_session.business <> p_business or current_session.touched_at < now() - interval '20 minutes') then
    update vark_ai_private.sessions set business=p_business, scope=gen_random_uuid(), slots='{}', touched_at=now()
      where actor=caller and auth_session=sid returning * into current_session;
  end if;
  if current_session.business <> p_business or current_session.touched_at < now() - interval '20 minutes' then
    raise exception using errcode = 'PT409', message = 'Conversation inactive';
  end if;
  return current_session;
end;
$$;

create function vark_ai_private.open_workspace(p_business uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare current_session vark_ai_private.sessions;
begin
  current_session := vark_ai_private.lock_session(p_business,true);
  return current_session.scope;
end;
$$;

create function vark_ai_private.take_turn(p_business uuid, p_scope uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare current_session vark_ai_private.sessions;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope <> p_scope then
    raise exception using errcode='PT409', message='Conversation changed';
  end if;
  if current_session.window_start > now() - interval '1 minute' and current_session.requests >= 12 then
    raise exception using errcode='PT429', message='Too many turns';
  end if;
  update vark_ai_private.sessions set turn=turn+1, touched_at=now(),
      requests=case when window_start <= now() - interval '1 minute' then 1 else requests+1 end,
      window_start=case when window_start <= now() - interval '1 minute' then now() else window_start end
    where actor=current_session.actor and auth_session=current_session.auth_session returning * into current_session;
  return jsonb_build_object('actor',current_session.actor,'session',current_session.auth_session,
    'turn',current_session.turn,'slots',current_session.slots);
end;
$$;

-- Server-only. A concurrent turn or business change invalidates the interpretation.
-- The conversation holds typed slots, not a transcript.
create function vark_ai_private.complete_turn(p_business uuid,p_actor uuid,p_session uuid,p_scope uuid,
  p_turn integer,p_slots jsonb,p_kind text default null,p_payload jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare offer vark_ai_private.proposals;
begin
  update vark_ai_private.sessions set slots=p_slots
    where actor=p_actor and auth_session=p_session and business=p_business and scope=p_scope and turn=p_turn
      and exists (select 1 from public.business_members m where m.user_id=p_actor and m.business_id=p_business);
  if not found then raise exception using errcode='PT409', message='Conversation changed'; end if;
  if p_kind is null then return '{}'::jsonb; end if;
  insert into vark_ai_private.proposals(actor,auth_session,business,scope,kind,payload)
    values (p_actor,p_session,p_business,p_scope,p_kind,p_payload) returning * into offer;
  return jsonb_build_object('id',offer.id,'expiresAt',offer.expires_at);
end;
$$;

create function vark_ai_private.confirm(p_business uuid,p_scope uuid,p_offer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  current_session vark_ai_private.sessions;
  offer vark_ai_private.proposals;
  args jsonb;
  customer uuid;
  debt uuid;
  amount numeric;
  current_balance numeric;
  target_balance numeric;
  outcome uuid;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope <> p_scope then raise exception using errcode='PT409', message='Conversation changed'; end if;
  select * into offer from vark_ai_private.proposals where id=p_offer and actor=current_session.actor
    and auth_session=current_session.auth_session and business=p_business and scope=p_scope for update;
  if not found then raise exception using errcode='42501', message='Proposal unavailable'; end if;
  if offer.confirmed_at is not null then
    return jsonb_build_object('kind',offer.kind,'id',offer.result_id,'debt',offer.payload->>'debt');
  end if;
  if offer.expires_at <= now() then raise exception using errcode='PT410', message='Proposal expired'; end if;
  args := offer.payload;
  customer := (args->>'customer')::uuid;
  debt := (args->>'debt')::uuid;
  amount := (args->>'amount')::numeric;

  if customer is not null then
    perform 1 from public.customers where business_id=p_business and id=customer for key share;
    if not found then raise exception using errcode='42501', message='Customer unavailable'; end if;
  end if;
  if offer.kind in ('debt','payment') or debt is not null then
    if amount is null or amount <= 0 or amount > 999999999999.99 or trunc(amount,2) <> amount then
      raise exception using errcode='22023', message='Invalid amount';
    end if;
  end if;

  -- Acquire the same debt lock as manual and verified payments before comparing the reviewed balance.
  if debt is not null then
    perform 1 from public.debts d where d.business_id=p_business and d.id=debt and d.client_id=customer for update;
    if not found then raise exception using errcode='42501', message='Debt unavailable'; end if;
    select d.pending_amount into current_balance from public.debt_balances d where d.business_id=p_business and d.id=debt;
    if current_balance is distinct from (args->>'balance')::numeric
      or coalesce((args->>'allocation')::numeric, amount) > current_balance then
      raise exception using errcode='PT409', message='Balance changed';
    end if;
  end if;

  case offer.kind
  when 'customer' then
    insert into public.customers (business_id,name)
      values (p_business,args->>'name') returning id into outcome;
  when 'debt' then
    -- Client-scoped outstanding total is checked again for the preview.
    select coalesce(sum(d.pending_amount),0) into target_balance from public.debt_balances d
      where d.business_id=p_business and d.client_id=customer;
    if target_balance is distinct from (args->>'balance')::numeric then
      raise exception using errcode='PT409', message='Balance changed';
    end if;
    insert into public.debts(business_id,client_id,concept,original_amount,due_date)
      values (p_business,customer,args->>'concept',amount,(args->>'due')::date) returning id into outcome;
  when 'payment' then
    outcome := public.register_debt_payment(p_business,debt,offer.id,amount,args->>'method');
  when 'checkout' then
    -- Checkout receives only a draft. The existing workspace handles all capture and CoDi gates.
    outcome := offer.id;
  end case;

  update vark_ai_private.proposals set confirmed_at=now(), result_id=outcome where id=offer.id;
  return jsonb_build_object('kind',offer.kind,'id',outcome,'debt',debt);
end;
$$;

create function vark_ai_private.checkout_draft(p_business uuid,p_offer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare current_session vark_ai_private.sessions;
declare draft jsonb;
begin
  current_session := vark_ai_private.lock_session(p_business);
  select payload into draft from vark_ai_private.proposals where id=p_offer and kind='checkout'
    and actor=current_session.actor and auth_session=current_session.auth_session and business=p_business
    and scope=current_session.scope and confirmed_at is not null and expires_at > now();
  return draft;
end;
$$;

create function public.ai_open_workspace(p_business uuid) returns uuid language sql set search_path='' as $$
  select vark_ai_private.open_workspace(p_business);
$$;
create function public.ai_take_turn(p_business uuid,p_scope uuid) returns jsonb language sql set search_path='' as $$
  select vark_ai_private.take_turn(p_business,p_scope);
$$;
create function public.ai_confirm(p_business uuid,p_scope uuid,p_offer uuid) returns jsonb language sql set search_path='' as $$
  select vark_ai_private.confirm(p_business,p_scope,p_offer);
$$;
create function public.ai_checkout_draft(p_business uuid,p_offer uuid) returns jsonb language sql set search_path='' as $$
  select vark_ai_private.checkout_draft(p_business,p_offer);
$$;
create function public.ai_complete_turn(p_business uuid,p_actor uuid,p_session uuid,p_scope uuid,
  p_turn integer,p_slots jsonb,p_kind text default null,p_payload jsonb default null) returns jsonb
language sql set search_path='' as $$
  select vark_ai_private.complete_turn(p_business,p_actor,p_session,p_scope,p_turn,p_slots,p_kind,p_payload);
$$;

-- Both ledgers use their existing RLS. Confirmed composed payments split between them.
create function public.ai_income_day(p_business uuid,p_day date) returns jsonb language sql set search_path='' as $$
  with bounds as (select p_day::timestamp at time zone 'America/Mexico_City' as start_at,
    (p_day + 1)::timestamp at time zone 'America/Mexico_City' as end_at),
  sales as (select coalesce(sum(p.amount),0) amount from public.checkout_payments p,bounds b
    where p.business_id=p_business and p.paid_at>=b.start_at and p.paid_at<b.end_at),
  payments as (select coalesce(sum(p.amount),0) amount from public.debt_payments p,bounds b
    where p.business_id=p_business and p.paid_at>=b.start_at and p.paid_at<b.end_at)
  select jsonb_build_object('sales',sales.amount::text,'payments',payments.amount::text,'total',(sales.amount+payments.amount)::text)
    from sales,payments
    where exists (select 1 from public.business_members m where m.business_id=p_business and m.user_id=auth.uid());
$$;

revoke all on all functions in schema vark_ai_private from public,anon,authenticated,service_role;
grant execute on function vark_ai_private.open_workspace(uuid),vark_ai_private.take_turn(uuid,uuid),
  vark_ai_private.confirm(uuid,uuid,uuid),vark_ai_private.checkout_draft(uuid,uuid) to authenticated;
revoke all on function public.ai_open_workspace(uuid),public.ai_take_turn(uuid,uuid),public.ai_confirm(uuid,uuid,uuid),
  public.ai_checkout_draft(uuid,uuid),public.ai_income_day(uuid,date),
  public.ai_complete_turn(uuid,uuid,uuid,uuid,integer,jsonb,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ai_open_workspace(uuid),public.ai_take_turn(uuid,uuid),public.ai_confirm(uuid,uuid,uuid),
  public.ai_checkout_draft(uuid,uuid),public.ai_income_day(uuid,date) to authenticated;

-- Issuance is available to trusted application code through this RPC alone.
grant execute on function public.ai_complete_turn(uuid,uuid,uuid,uuid,integer,jsonb,text,jsonb) to service_role;
grant usage on schema vark_ai_private to service_role;
grant execute on function vark_ai_private.complete_turn(uuid,uuid,uuid,uuid,integer,jsonb,text,jsonb) to service_role;

commit;
