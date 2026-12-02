begin;

create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  created_by uuid not null references auth.users(id),
  request_key uuid not null,
  fingerprint bytea not null,
  client_id uuid,
  operation_id uuid,
  debt_id uuid,
  sale_amount numeric(14,2) not null check (sale_amount >= 0),
  debt_amount numeric(14,2) not null check (debt_amount >= 0),
  amount numeric(14,2) generated always as (sale_amount + debt_amount) stored,
  currency text not null default 'MXN' check (currency = 'MXN'),
  method text not null default 'codi' check (method = 'codi'),
  provider text not null check (provider in ('local', 'pey')),
  provider_key text not null,
  external_request text not null,
  recipient text not null,
  reference text not null check (char_length(reference) between 1 and 128),
  state text not null default 'pending' check (state in ('pending','processing','confirmed','failed','expired','cancelled','review')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > created_at and isfinite(expires_at)),
  confirmed_at timestamptz,
  unique (business_id,id), unique (business_id,request_key),
  unique (provider,provider_key,reference), unique (provider,provider_key,external_request),
  unique (business_id,operation_id),
  foreign key (business_id,client_id) references public.customers(business_id,id),
  foreign key (business_id,operation_id) references public.checkout_operations(business_id,id),
  foreign key (business_id,debt_id) references public.debts(business_id,id),
  check ((operation_id is not null) = (sale_amount > 0)),
  check ((debt_id is not null) = (debt_amount > 0)),
  check (sale_amount + debt_amount > 0),
  check ((state = 'confirmed') = (confirmed_at is not null))
);

create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid,
  request_id uuid,
  provider text not null check (provider in ('local','pey')),
  transaction_id text not null check (char_length(transaction_id) between 1 and 160),
  delivery_id text not null check (char_length(delivery_id) between 1 and 200),
  amount numeric not null check (amount > 0 and amount <= 999999999999.99 and amount = trunc(amount,2)),
  currency text not null check (char_length(currency) between 1 and 8),
  reference text not null check (char_length(reference) between 1 and 128),
  provider_key text not null,
  external_request text,
  recipient text,
  paid_at timestamptz not null check (isfinite(paid_at)),
  outcome text not null check (outcome in ('applied','review')),
  reason text,
  received_at timestamptz not null default now(),
  foreign key (business_id,request_id) references public.payment_requests(business_id,id) match full,
  unique (provider,transaction_id), unique (provider,delivery_id)
);
create unique index payment_events_one_applied on public.payment_events(request_id) where outcome = 'applied';

create table public.payment_request_history (
  id bigint generated always as identity primary key,
  business_id uuid not null,
  request_id uuid not null,
  state text not null,
  changed_at timestamptz not null default now(),
  foreign key (business_id,request_id) references public.payment_requests(business_id,id)
);
create index payment_request_history_lookup on public.payment_request_history(business_id,request_id,id);
create index payment_requests_business_time on public.payment_requests(business_id,created_at desc,id);
create index payment_requests_debt_lookup on public.payment_requests(business_id,debt_id);
create index payment_requests_client_lookup on public.payment_requests(business_id,client_id);
create index payment_requests_author_lookup on public.payment_requests(created_by);
create index payment_events_request_lookup on public.payment_events(business_id,request_id);
alter table public.checkout_payments add column verify_provider text
  check (verify_provider is null or (verify_provider in ('local','pey') and verification = 'verified'));

alter table public.payment_requests enable row level security;
alter table public.payment_events enable row level security;
alter table public.payment_request_history enable row level security;
revoke all on public.payment_requests,public.payment_events,public.payment_request_history from public,anon,authenticated,service_role;
grant select (id,business_id,client_id,operation_id,debt_id,sale_amount,debt_amount,amount,currency,method,provider,reference,state,created_at,expires_at,confirmed_at)
  on public.payment_requests to authenticated;
grant select (id,business_id,request_id,provider,transaction_id,amount,currency,reference,paid_at,outcome,reason,received_at)
  on public.payment_events to authenticated;
grant select on public.payment_request_history to authenticated;
grant select on public.payment_requests,public.payment_events,public.payment_request_history to service_role;
create policy verify_request_read on public.payment_requests for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id=(select auth.uid())));
create policy verify_event_read on public.payment_events for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id=(select auth.uid())));
create policy verify_history_read on public.payment_request_history for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id=(select auth.uid())));

create schema vark_verify_private;
revoke all on schema vark_verify_private from public,anon,authenticated,service_role;
grant usage on schema vark_verify_private to service_role;

create function vark_verify_private.request_history() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.state = old.state then return new; end if;
    if not (
      (old.state = 'pending' and new.state in ('processing','confirmed','failed','expired','cancelled','review'))
      or (old.state = 'processing' and new.state in ('confirmed','failed','expired','cancelled','review'))
      or (old.state in ('expired','failed','cancelled') and new.state='review')
    ) then raise exception using errcode='PT409', message='Invalid payment transition'; end if;
  end if;
  insert into public.payment_request_history(business_id,request_id,state)
    values(new.business_id,new.id,new.state);
  return new;
end;
$$;
revoke all on function vark_verify_private.request_history() from public,anon,authenticated,service_role;
create trigger verify_request_history after insert or update of state on public.payment_requests
for each row execute function vark_verify_private.request_history();

-- Only the backend sets provider coordinates. The caller is still checked against membership.
create function vark_verify_private.make_request(p_business uuid,p_actor uuid,p_key uuid,p_items jsonb,p_client uuid,
  p_debt uuid,p_debt_amount numeric,p_notes text,p_provider text,p_reference text,p_provider_key text,
  p_external text,p_recipient text,p_expires timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  prior public.payment_requests%rowtype;
  line jsonb;
  concept text;
  price numeric;
  sale numeric := 0;
  allocated numeric := coalesce(p_debt_amount,0);
  debtor uuid;
  original numeric;
  client uuid := p_client;
  operation uuid;
  result uuid;
  fingerprint bytea;
begin
  perform 1 from public.business_members where business_id=p_business and user_id=p_actor for share;
  if not found then raise exception using errcode='42501',message='Business unavailable'; end if;
  if p_key is null or p_provider is null or p_provider not in ('local','pey')
    or coalesce(char_length(p_reference),0) not between 1 and 128
    or coalesce(char_length(p_provider_key),0) not between 1 and 200
    or coalesce(char_length(p_external),0) not between 1 and 200
    or coalesce(char_length(p_recipient),0) not between 1 and 200
    or char_length(p_notes)>500 or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode='22023',message='Invalid payment request';
  end if;
  if jsonb_array_length(p_items)>30 or allocated<0 or allocated>999999999999.99
    or trunc(allocated,2)<>allocated or ((p_debt is not null) <> (allocated>0)) then
    raise exception using errcode='22023',message='Invalid allocations';
  end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(p_items,p_client,p_debt,allocated,p_notes,p_provider,p_reference,
    p_provider_key,p_external,p_recipient)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('verify:'||p_business::text||':'||p_key::text,0));
  select * into prior from public.payment_requests where business_id=p_business and request_key=p_key;
  if found then
    if prior.created_by<>p_actor or prior.fingerprint<>fingerprint then
      raise exception using errcode='PT409',message='Request key already used'; end if;
    return prior.id;
  end if;
  if p_expires is null or not isfinite(p_expires) or p_expires<=now() then
    raise exception using errcode='22023',message='Invalid expiry';
  end if;

  if p_debt is not null then
    select client_id,original_amount into debtor,original from public.debts where business_id=p_business and id=p_debt for update;
    if not found or (client is not null and client<>debtor) then
      raise exception using errcode='42501',message='Debt unavailable';
    end if;
    client:=debtor;
    if allocated>original-coalesce((select sum(amount) from public.debt_payments where business_id=p_business and debt_id=p_debt),0) then
      raise exception using errcode='PT409', message='Allocation exceeds balance';
    end if;
  end if;
  if client is not null and not exists(select 1 from public.customers where business_id=p_business and id=client) then
    raise exception using errcode='42501',message='Customer unavailable';
  end if;

  for line in select value from jsonb_array_elements(p_items) loop
    concept:=btrim(line->>'concept');
    if coalesce(char_length(concept),0) not between 1 and 120 or concept !~ '[^[:space:]]'
      or coalesce(line->>'quantity','') !~ '^[1-9][0-9]{0,2}$'
      or coalesce(line->>'unit_price','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
      raise exception using errcode='22023',message='Invalid line';
    end if;
    price:=(line->>'unit_price')::numeric;
    if price<=0 then raise exception using errcode='22023',message='Invalid price'; end if;
    sale:=sale+price*(line->>'quantity')::int;
  end loop;
  if sale+allocated not between 0.01 and 999999999999.99 then
    raise exception using errcode='22023',message='Invalid total';
  end if;
  if sale>0 then
    insert into public.checkout_operations(business_id,request_id,request_fingerprint,created_by,client_id,modality,total_amount,notes)
      values(p_business,gen_random_uuid(),fingerprint,p_actor,client,'codi',sale,nullif(p_notes,'')) returning id into operation;
    insert into public.checkout_items(business_id,operation_id,position,concept,unit_price,quantity)
      select p_business,operation,n,btrim(item->>'concept'),(item->>'unit_price')::numeric,(item->>'quantity')::int
      from jsonb_array_elements(p_items) with ordinality as parts(item,n);
  end if;
  insert into public.payment_requests(business_id,created_by,request_key,fingerprint,client_id,operation_id,debt_id,
    sale_amount,debt_amount,provider,reference,provider_key,external_request,recipient,expires_at)
    values(p_business,p_actor,p_key,fingerprint,client,operation,p_debt,sale,allocated,p_provider,p_reference,p_provider_key,
      p_external,p_recipient,p_expires) returning id into result;
  return result;
end;
$$;

create function public.create_verify_request(p_business uuid,p_actor uuid,p_key uuid,p_items jsonb,p_client uuid,
  p_debt uuid,p_debt_amount numeric,p_notes text,p_provider text,p_reference text,p_provider_key text,
  p_external text,p_recipient text,p_expires timestamptz) returns uuid
language sql set search_path = '' as $$
  select vark_verify_private.make_request(p_business,p_actor,p_key,p_items,p_client,p_debt,p_debt_amount,p_notes,
    p_provider,p_reference,p_provider_key,p_external,p_recipient,p_expires);
$$;

create function vark_verify_private.match_event(p_provider text,p_delivery text,p_transaction text,p_reference text,
  p_key text,p_external text,p_recipient text,p_amount numeric,p_currency text,p_paid timestamptz) returns text
language plpgsql security definer set search_path = '' as $$
declare
  req public.payment_requests%rowtype;
  problem text;
  evidence uuid;
  original numeric;
begin
  select * into req from public.payment_requests
    where provider=p_provider and reference=p_reference and provider_key=p_key for update;
  if not found then problem:='unknown_reference';
  elsif req.state='confirmed' then problem:='already_confirmed';
  elsif req.state not in ('pending','processing') then problem:='request_not_open';
  elsif p_external is distinct from req.external_request then problem:='request_identity';
  elsif p_recipient is distinct from req.recipient then problem:='recipient';
  elsif p_currency is distinct from req.currency then problem:='currency';
  elsif p_amount is distinct from req.amount then problem:='amount';
  -- Provider dates are second-granular.
  elsif p_paid<date_trunc('second',req.created_at) or p_paid>=req.expires_at or p_paid>now()+interval '1 minute'
    then problem:='payment_time';
  end if;

  if problem is null and req.debt_id is not null then
    -- Same debt lock and row update as register_debt_payment().
    select original_amount into original from public.debts where business_id=req.business_id and id=req.debt_id for update;
    if req.debt_amount>original-coalesce((select sum(amount) from public.debt_payments
      where business_id=req.business_id and debt_id=req.debt_id),0) then problem:='balance_changed'; end if;
  end if;

  insert into public.payment_events(business_id,request_id,provider,delivery_id,transaction_id,reference,
    provider_key,external_request,recipient,amount,currency,paid_at,outcome,reason)
    values(req.business_id,req.id,p_provider,p_delivery,p_transaction,p_reference,p_key,p_external,p_recipient,
      p_amount,p_currency,p_paid,case when problem is null then 'applied' else 'review' end,problem)
    on conflict do nothing returning id into evidence;
  if evidence is null then return 'duplicate'; end if;

  if problem is not null then
    if req.id is not null and req.state not in ('confirmed','review') then
      update public.payment_requests set state='review' where id=req.id;
    end if;
    return 'review';
  end if;

  if req.operation_id is not null then
    insert into public.checkout_payments(business_id,operation_id,amount,verification,paid_at,verify_provider)
      values(req.business_id,req.operation_id,req.sale_amount,'verified',p_paid,p_provider);
  end if;
  if req.debt_id is not null then
    insert into public.debt_payments(id,business_id,debt_id,created_by,amount,payment_method,reference,notes,paid_at)
      values(evidence,req.business_id,req.debt_id,req.created_by,req.debt_amount,'otro',req.reference,
        case p_provider when 'local' then 'VARK Verify · Simulación local' else 'VARK Verify · CoDi' end,p_paid);
    update public.debts set updated_at=statement_timestamp() where business_id=req.business_id and id=req.debt_id;
  end if;
  update public.payment_requests set state='confirmed',confirmed_at=p_paid where id=req.id;
  return 'confirmed';
end;
$$;

create function public.ingest_verify_local(p_request uuid,p_delivery text,p_transaction text) returns text
language sql set search_path = '' as $$
  select vark_verify_private.match_event('local',p_delivery,p_transaction,r.reference,r.provider_key,
    r.external_request,r.recipient,r.amount,r.currency,now()) from public.payment_requests r
    where r.id=p_request and r.provider='local';
$$;

create function vark_verify_private.ingest_pey(p_delivery text,p_transaction text,p_type text,p_amount numeric,
  p_paid timestamptz,p_reference text,p_key text,p_external text,p_recipient text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.pey_webhook_events(webhook_id,transaction_id,event_type,amount,paid_at,bank_reference)
    values(p_delivery,p_transaction,p_type,p_amount,p_paid,p_reference) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  perform vark_verify_private.match_event('pey',p_delivery,p_transaction,p_reference,p_key,
    case when p_type='codi.qr.payment_received' then p_external end,p_recipient,p_amount,'MXN',p_paid);
  return 'queued';
end;
$$;

create function public.ingest_verify_pey(p_delivery text,p_transaction text,p_type text,p_amount numeric,
  p_paid timestamptz,p_reference text,p_key text,p_external text,p_recipient text) returns text
language sql set search_path = '' as $$
  select vark_verify_private.ingest_pey(p_delivery,p_transaction,p_type,p_amount,p_paid,p_reference,p_key,p_external,p_recipient);
$$;

create function vark_verify_private.move_request(p_business uuid,p_request uuid,p_state text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_state is null or p_state not in ('processing','failed','expired','cancelled','review') then
    raise exception using errcode='22023',message='Invalid administrative state';
  end if;
  update public.payment_requests set state=p_state where id=p_request and business_id=p_business
    and state in ('pending','processing') and (p_state<>'expired' or expires_at<=now());
  return found;
end;
$$;
create function public.move_verify_request(p_business uuid,p_request uuid,p_state text) returns boolean
language sql set search_path = '' as $$
  select vark_verify_private.move_request(p_business,p_request,p_state);
$$;

revoke execute on all functions in schema vark_verify_private from public,anon,authenticated,service_role;
grant execute on function vark_verify_private.make_request(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,text,text,timestamptz),
  vark_verify_private.match_event(text,text,text,text,text,text,text,numeric,text,timestamptz),
  vark_verify_private.ingest_pey(text,text,text,numeric,timestamptz,text,text,text,text),
  vark_verify_private.move_request(uuid,uuid,text) to service_role;

revoke execute on function public.create_verify_request(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,text,text,timestamptz),
  public.ingest_verify_local(uuid,text,text), public.ingest_verify_pey(text,text,text,numeric,timestamptz,text,text,text,text),
  public.move_verify_request(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.create_verify_request(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,text,text,timestamptz),
  public.ingest_verify_local(uuid,text,text),public.ingest_verify_pey(text,text,text,numeric,timestamptz,text,text,text,text),
  public.move_verify_request(uuid,uuid,text) to service_role;
commit;
