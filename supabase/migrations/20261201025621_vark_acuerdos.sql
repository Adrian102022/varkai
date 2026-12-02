begin;

-- Los negocios existentes conservan la zona usada por el resto del producto.
alter table public.businesses add column agreement_time_zone text not null default 'America/Mexico_City'
  check (agreement_time_zone in ('America/Mexico_City','America/Cancun','America/Merida','America/Monterrey',
    'America/Matamoros','America/Ojinaga','America/Chihuahua','America/Ciudad_Juarez','America/Mazatlan',
    'America/Hermosillo','America/Bahia_Banderas','America/Tijuana'));
grant select (agreement_time_zone) on public.businesses to authenticated;

create table public.payment_agreements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  debt_id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  kind text not null check (kind in ('promise','plan')),
  lifecycle text not null default 'open' check (lifecycle in ('open','fulfilled','cancelled','rescheduled')),
  notes text check (char_length(notes) <= 500),
  version integer not null default 1 check (version >= 1),
  replaces uuid unique,
  created_at timestamptz not null default clock_timestamp(),
  unique (business_id,debt_id,id),
  foreign key (business_id,debt_id) references public.debts(business_id,id) on delete restrict,
  foreign key (business_id,debt_id,replaces) references public.payment_agreements(business_id,debt_id,id) on delete restrict
);
create unique index payment_agreements_active_debt_idx on public.payment_agreements(business_id,debt_id) where lifecycle='open';

create table public.agreement_installments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  debt_id uuid not null,
  agreement_id uuid not null,
  due_on date not null check (isfinite(due_on)),
  amount numeric not null check (amount > 0 and amount <= 999999999999.99 and amount = trunc(amount,2)),
  paid numeric not null default 0 check (paid >= 0 and paid <= amount and paid = trunc(paid,2)),
  unique (business_id,agreement_id,due_on),
  unique (business_id,debt_id,id),
  foreign key (business_id,debt_id,agreement_id) references public.payment_agreements(business_id,debt_id,id) on delete restrict
);

alter table public.debt_payments add constraint debt_payments_agreement_scope_key unique (business_id,debt_id,id);
create table public.agreement_allocations (
  business_id uuid not null,
  debt_id uuid not null,
  installment_id uuid not null,
  payment_id uuid not null,
  amount numeric not null check (amount > 0 and amount <= 999999999999.99 and amount = trunc(amount,2)),
  origin text not null check (origin in ('manual','verified','simulation')),
  created_at timestamptz not null default clock_timestamp(),
  primary key (payment_id,installment_id),
  foreign key (business_id,debt_id,payment_id) references public.debt_payments(business_id,debt_id,id) on delete restrict,
  foreign key (business_id,debt_id,installment_id) references public.agreement_installments(business_id,debt_id,id) on delete restrict
);
create index agreement_allocations_installment_idx on public.agreement_allocations(business_id,debt_id,installment_id);

create table public.agreement_history (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  debt_id uuid not null,
  agreement_id uuid not null,
  actor uuid not null references auth.users(id) on delete restrict,
  event text not null check (event in ('created','rescheduled','cancelled','payment','fulfilled')),
  detail jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  foreign key (business_id,debt_id,agreement_id) references public.payment_agreements(business_id,debt_id,id) on delete restrict
);
create index agreement_history_scope_idx on public.agreement_history(business_id,agreement_id,created_at desc,id);

do $policies$
declare name text;
begin
  foreach name in array array['payment_agreements','agreement_installments','agreement_allocations','agreement_history'] loop
    execute format('alter table public.%I enable row level security',name);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role',name);
    execute format('grant select on public.%I to authenticated',name);
    execute format('create policy agreement_member_read on public.%I for select to authenticated using (
      coalesce((select auth.jwt())->>''is_anonymous'',''false'') <> ''true'' and exists (
        select 1 from public.business_members m where m.business_id=%I.business_id and m.user_id=(select auth.uid())))',name,name);
  end loop;
end $policies$;

create view public.agreement_overview with (security_invoker=true) as
select a.id,a.business_id,a.debt_id,d.client_id,d.client_name,d.concept,d.pending_amount as balance,a.kind,a.lifecycle,
  a.notes,a.version,a.replaces,a.created_at,cal.committed,cal.paid,cal.committed-cal.paid as outstanding,
  cal.next_due,cal.due_today,cal.upcoming,
  case when a.lifecycle <> 'open' then a.lifecycle when cal.next_due < zoned.today then 'overdue'
    when cal.paid > 0 then 'partial' else 'pending' end as status
from public.payment_agreements a
join public.debt_balances d on d.business_id=a.business_id and d.id=a.debt_id
join public.businesses b on b.id=a.business_id
cross join lateral (select (statement_timestamp() at time zone b.agreement_time_zone)::date as today) zoned
cross join lateral (
  select coalesce(sum(i.amount),0) as committed,coalesce(sum(i.paid),0) as paid,
    min(i.due_on) filter (where i.paid < i.amount) as next_due,
    coalesce(bool_or(i.paid < i.amount and i.due_on=zoned.today),false) as due_today,
    coalesce(bool_or(i.paid < i.amount and i.due_on>zoned.today),false) as upcoming
  from public.agreement_installments i where i.business_id=a.business_id and i.agreement_id=a.id
) cal;
revoke all on public.agreement_overview from public, anon, authenticated, service_role;
grant select on public.agreement_overview to authenticated;

create function public.agreement_metrics(p_business uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object(
    'today',count(*) filter (where lifecycle='open' and due_today),
    'upcoming',count(*) filter (where lifecycle='open' and upcoming),
    'overdue',count(*) filter (where status='overdue'),
    'active',count(*) filter (where lifecycle='open'),
    'fulfilled',count(*) filter (where lifecycle='fulfilled'),
    'outstanding',coalesce(sum(outstanding) filter (where lifecycle='open'),0)::text)
  from public.agreement_overview where business_id=p_business;
$$;
revoke all on function public.agreement_metrics(uuid) from public, anon, authenticated, service_role;
grant execute on function public.agreement_metrics(uuid) to authenticated;

-- Todos los escritores existentes de debt_payments ya toman primero el lock del adeudo.
-- La evidencia aplicada se inserta antes del abono verificado y comparte su id.
create function vark_ai_private.allocate_agreement_payment() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  agreement uuid;
  installment record;
  remaining numeric := new.amount;
  portion numeric;
  allocated numeric := 0;
  origin text;
  completed boolean;
begin
  select a.id into agreement from public.payment_agreements a
    where a.business_id=new.business_id and a.debt_id=new.debt_id and a.lifecycle='open' for update;
  if agreement is null then return new; end if;

  select case e.provider when 'local' then 'simulation' else 'verified' end into origin
    from public.payment_events e where e.id=new.id and e.business_id=new.business_id and e.outcome='applied';
  origin := coalesce(origin,'manual');
  for installment in select i.id,i.amount-i.paid as pending from public.agreement_installments i
    where i.business_id=new.business_id and i.agreement_id=agreement and i.paid<i.amount order by i.due_on,i.id
  loop
    exit when remaining=0;
    portion := least(remaining,installment.pending);
    insert into public.agreement_allocations(business_id,debt_id,installment_id,payment_id,amount,origin)
      values(new.business_id,new.debt_id,installment.id,new.id,portion,origin) on conflict do nothing;
    if found then
      update public.agreement_installments set paid=paid+portion where id=installment.id;
      remaining := remaining-portion;
      allocated := allocated+portion;
    end if;
  end loop;
  if allocated=0 then return new; end if;
  completed := not exists (select 1 from public.agreement_installments where agreement_id=agreement and paid<amount);
  update public.payment_agreements set version=version+1,lifecycle=case when completed then 'fulfilled' else 'open' end where id=agreement;
  insert into public.agreement_history(business_id,debt_id,agreement_id,actor,event,detail)
    values(new.business_id,new.debt_id,agreement,new.created_by,'payment',jsonb_build_object('payment',new.id,'amount',allocated::text,'origin',origin));
  if completed then
    insert into public.agreement_history(business_id,debt_id,agreement_id,actor,event)
      values(new.business_id,new.debt_id,agreement,new.created_by,'fulfilled');
  end if;
  return new;
end;
$$;
revoke all on function vark_ai_private.allocate_agreement_payment() from public,anon,authenticated,service_role;
create trigger apply_debt_payment_to_agreement after insert on public.debt_payments
  for each row execute function vark_ai_private.allocate_agreement_payment();

-- La única llamada viene de VARK Confirm, con sesión y propuesta ya bloqueadas.
create function vark_ai_private.apply_agreement(p_business uuid,p_actor uuid,p_offer uuid,p_args jsonb) returns uuid
language plpgsql set search_path='' as $$
declare
  target_debt uuid := (p_args->>'debt')::uuid;
  previous uuid := (p_args->>'agreement')::uuid;
  action text := p_args->>'action';
  kind text := p_args->>'scheduleKind';
  balance numeric;
  today date;
  old public.payment_agreements;
  item jsonb;
  schedule jsonb := p_args->'schedule';
  due date;
  last_due date;
  amount numeric;
  total numeric := 0;
begin
  perform 1 from public.debts d where d.business_id=p_business and d.id=target_debt and d.client_id=(p_args->>'customer')::uuid for update;
  if not found then raise exception using errcode='42501',message='Debt unavailable'; end if;
  select pending_amount into balance from public.debt_balances where business_id=p_business and id=target_debt;
  if balance is distinct from (p_args->>'balance')::numeric then raise exception using errcode='PT409',message='Balance changed'; end if;
  select * into old from public.payment_agreements where business_id=p_business and debt_id=target_debt and lifecycle='open' for update;
  if action is null or action not in ('create','reschedule','cancel') then raise exception using errcode='22023',message='Invalid agreement action'; end if;
  if action='create' then
    if previous is not null or old.id is not null then raise exception using errcode='PT409',message='Active agreement exists'; end if;
  elsif previous is null or old.id is distinct from previous or old.version is distinct from (p_args->>'version')::int then
    raise exception using errcode='PT409',message='Agreement changed';
  end if;
  if action='cancel' then
    update public.payment_agreements set lifecycle='cancelled',version=version+1 where id=previous;
    insert into public.agreement_history(business_id,debt_id,agreement_id,actor,event)
      values(p_business,target_debt,previous,p_actor,'cancelled');
    return previous;
  end if;

  if kind is null or kind not in ('promise','plan') or jsonb_typeof(schedule) is distinct from 'array' then
    raise exception using errcode='22023',message='Invalid schedule';
  end if;
  if (kind='promise' and jsonb_array_length(schedule)<>1) or (kind='plan' and jsonb_array_length(schedule) not between 2 and 24) then
    raise exception using errcode='22023',message='Invalid installment count';
  end if;
  select (statement_timestamp() at time zone b.agreement_time_zone)::date into today from public.businesses b where b.id=p_business;
  for item in select value from jsonb_array_elements(schedule) loop
    if coalesce(item->>'due','') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(item->>'amount','') !~ '^\d{1,12}(\.\d{1,2})?$' then
      raise exception using errcode='22023',message='Invalid installment';
    end if;
    due := (item->>'due')::date;
    amount := (item->>'amount')::numeric;
    if due<today or (last_due is not null and due<=last_due) or amount<=0 then
      raise exception using errcode='22023',message='Invalid installment';
    end if;
    last_due := due;
    total := total+amount;
  end loop;
  if total>balance then raise exception using errcode='PT409',message='Schedule exceeds balance'; end if;
  if action='reschedule' then
    update public.payment_agreements set lifecycle='rescheduled',version=version+1 where id=previous;
    insert into public.agreement_history(business_id,debt_id,agreement_id,actor,event,detail)
      values(p_business,target_debt,previous,p_actor,'rescheduled',jsonb_build_object('replacement',p_offer));
  end if;
  insert into public.payment_agreements(id,business_id,debt_id,created_by,kind,notes,replaces)
    values(p_offer,p_business,target_debt,p_actor,kind,nullif(btrim(p_args->>'notes'),''),previous);
  insert into public.agreement_installments(business_id,debt_id,agreement_id,due_on,amount)
    select p_business,target_debt,p_offer,(value->>'due')::date,(value->>'amount')::numeric from jsonb_array_elements(schedule);
  insert into public.agreement_history(business_id,debt_id,agreement_id,actor,event,detail)
    values(p_business,target_debt,p_offer,p_actor,'created',jsonb_build_object('balance',balance,'committed',total,'previous',previous));
  return p_offer;
end;
$$;
revoke all on function vark_ai_private.apply_agreement(uuid,uuid,uuid,jsonb) from public,anon,authenticated,service_role;

alter table vark_ai_private.proposals drop constraint proposals_kind_check,
  add constraint proposals_kind_check check (kind in ('customer','debt','payment','checkout','agreement'));

create or replace function vark_ai_private.confirm_reviewed(p_business uuid,p_scope uuid,p_offer uuid,p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  current_session vark_ai_private.sessions;
  offer vark_ai_private.proposals;
  outcome jsonb;
  agreement uuid;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope is distinct from p_scope then raise exception using errcode='PT409',message='Conversation changed'; end if;
  select * into offer from vark_ai_private.proposals where id=p_offer and actor=current_session.actor
    and auth_session=current_session.auth_session and business=p_business and scope=p_scope for update;
  if not found then raise exception using errcode='42501',message='Proposal unavailable'; end if;
  if offer.digest is null or offer.digest is distinct from p_digest then raise exception using errcode='PT409',message='Proposal changed'; end if;
  if offer.cancelled_at is not null then raise exception using errcode='PT410',message='Proposal cancelled'; end if;
  if offer.confirmed_at is not null then
    return jsonb_build_object('kind',offer.kind,'id',offer.result_id,'debt',offer.payload->>'debt',
      'method',offer.payload->>'method','action',offer.payload->>'action','replayed',true);
  end if;
  if offer.kind='agreement' then
    if offer.expires_at<=now() then raise exception using errcode='PT410',message='Proposal expired'; end if;
    agreement := vark_ai_private.apply_agreement(p_business,current_session.actor,offer.id,offer.payload);
    update vark_ai_private.proposals set confirmed_at=now(),result_id=agreement where id=offer.id;
    return jsonb_build_object('kind',offer.kind,'id',agreement,'debt',offer.payload->>'debt','action',offer.payload->>'action','replayed',false);
  end if;
  if offer.kind='payment' and offer.payload ? 'agreement' then
    perform 1 from public.debts d where d.business_id=p_business and d.id=(offer.payload->>'debt')::uuid for update;
    if not exists (select 1 from public.payment_agreements a where a.business_id=p_business and a.id=(offer.payload->>'agreement')::uuid
      and a.debt_id=(offer.payload->>'debt')::uuid and a.version=(offer.payload->>'version')::int and a.lifecycle='open') then
      raise exception using errcode='PT409',message='Agreement changed';
    end if;
  end if;
  outcome := vark_ai_private.confirm(p_business,p_scope,p_offer);
  return outcome || jsonb_build_object('method',offer.payload->>'method','replayed',false);
end;
$$;

commit;
