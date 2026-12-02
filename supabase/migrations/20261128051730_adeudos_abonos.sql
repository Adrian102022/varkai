begin;

alter table public.customers
  add constraint customers_business_id_id_key unique (business_id, id);

create table public.debts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  client_id uuid not null,
  created_by uuid not null default auth.uid() references auth.users (id) on delete restrict,
  concept text not null,
  description text,
  original_amount numeric not null,
  due_date date not null check (isfinite(due_date)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, client_id) references public.customers (business_id, id) on delete restrict,
  check (char_length(concept) between 1 and 120 and concept ~ '[^[:space:]]'),
  check (description is null or char_length(description) <= 500),
  check (original_amount > 0 and original_amount <= 999999999999.99 and original_amount = trunc(original_amount, 2))
);

create index debts_business_due_id_idx on public.debts (business_id, due_date, id);
create index debts_business_client_idx on public.debts (business_id, client_id);
create index debts_created_by_idx on public.debts (created_by);

create table public.debt_payments (
  id uuid primary key,
  business_id uuid not null,
  debt_id uuid not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  amount numeric not null,
  payment_method text not null check (payment_method in ('efectivo', 'transferencia', 'otro')),
  reference text check (reference is null or char_length(reference) <= 160),
  notes text check (notes is null or char_length(notes) <= 500),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (business_id, debt_id) references public.debts (business_id, id) on delete restrict,
  check (amount > 0 and amount <= 999999999999.99 and amount = trunc(amount, 2))
);

create index debt_payments_history_idx on public.debt_payments (business_id, debt_id, paid_at desc, id);
create index debt_payments_created_by_idx on public.debt_payments (created_by);

create trigger debts_set_updated_at before update on public.debts
  for each row execute function public.set_vark_updated_at();

alter table public.debts enable row level security;
alter table public.debt_payments enable row level security;

revoke all on public.debts, public.debt_payments from public, anon, authenticated, service_role;
grant select on public.debts, public.debt_payments to authenticated;
grant insert (business_id, client_id, concept, description, original_amount, due_date) on public.debts to authenticated;

create policy debts_select_member on public.debts for select to authenticated using (
  exists (select 1 from public.business_members m
    where m.business_id = debts.business_id and m.user_id = (select auth.uid()))
);

create policy debts_insert_member on public.debts for insert to authenticated with check (
  created_by = (select auth.uid())
  and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  and exists (select 1 from public.business_members m
    where m.business_id = debts.business_id and m.user_id = (select auth.uid()))
  and exists (select 1 from public.customers c
    where c.business_id = debts.business_id and c.id = debts.client_id)
);

create policy debt_payments_select_member on public.debt_payments for select to authenticated using (
  exists (select 1 from public.business_members m
    where m.business_id = debt_payments.business_id and m.user_id = (select auth.uid()))
);

create view public.debt_balances with (security_invoker = true) as
select d.id, d.business_id, d.client_id, c.name as client_name, d.created_by, d.concept,
  d.description, d.original_amount, totals.total_paid, amounts.pending_amount,
  d.due_date, d.created_at, d.updated_at,
  case
    when amounts.pending_amount = 0 then 'pagado'
    when d.due_date < (statement_timestamp() at time zone 'America/Mexico_City')::date then 'vencido'
    when totals.total_paid > 0 then 'parcial'
    else 'pendiente'
  end as status
from public.debts d
join public.customers c on c.business_id = d.business_id and c.id = d.client_id
cross join lateral (
  select coalesce(sum(p.amount), 0::numeric) as total_paid
  from public.debt_payments p where p.business_id = d.business_id and p.debt_id = d.id
) totals
cross join lateral (select d.original_amount - totals.total_paid as pending_amount) amounts;

revoke all on public.debt_balances from public, anon, authenticated, service_role;
grant select on public.debt_balances to authenticated;

create function public.debt_overview(p_business_id uuid, p_client_id uuid default null)
returns table (pending_count bigint, overdue_count bigint, paid_count bigint, total_pending text)
language sql stable security invoker set search_path = ''
as $function$
  select count(*) filter (where pending_amount > 0),
    count(*) filter (where status = 'vencido'),
    count(*) filter (where status = 'pagado'),
    coalesce(sum(pending_amount), 0::numeric)::text
  from public.debt_balances
  where business_id = p_business_id and (p_client_id is null or client_id = p_client_id);
$function$;

revoke all on function public.debt_overview(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.debt_overview(uuid, uuid) to authenticated;

-- La función es el único camino de escritura de abonos para las cuentas de la API.
create function public.register_debt_payment(
  p_business_id uuid, p_debt_id uuid, p_request_id uuid,
  p_amount numeric, p_method text, p_reference text default null, p_notes text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  original numeric;
  remaining numeric;
  prior public.debt_payments%rowtype;
  clean_reference text := nullif(pg_catalog.btrim(p_reference), '');
  clean_notes text := nullif(pg_catalog.btrim(p_notes), '');
begin
  if actor_id is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada.';
  end if;

  perform 1 from public.business_members m
    where m.business_id = p_business_id and m.user_id = actor_id
      and m.role in ('owner', 'admin', 'staff') for share;
  if not found then
    raise exception using errcode = '42501', message = 'Adeudo no disponible.';
  end if;

  if p_request_id is null or p_amount is null or p_amount <= 0 or p_amount > 999999999999.99
    or p_amount <> pg_catalog.trunc(p_amount, 2)
    or p_method is null or p_method not in ('efectivo', 'transferencia', 'otro')
    or pg_catalog.char_length(clean_reference) > 160 or pg_catalog.char_length(clean_notes) > 500 then
    raise exception using errcode = '22023', message = 'Revisa los datos del abono.';
  end if;

  select d.original_amount into original from public.debts d
    where d.business_id = p_business_id and d.id = p_debt_id for update;
  if not found then
    raise exception using errcode = '42501', message = 'Adeudo no disponible.';
  end if;

  select * into prior from public.debt_payments p
    where p.business_id = p_business_id and p.debt_id = p_debt_id and p.id = p_request_id;
  if found then
    if prior.created_by = actor_id and prior.amount = p_amount and prior.payment_method = p_method
      and prior.reference is not distinct from clean_reference and prior.notes is not distinct from clean_notes then
      return prior.id;
    end if;
    raise exception using errcode = '23505', message = 'La solicitud ya se usó con otros datos.';
  end if;

  select original - coalesce(sum(p.amount), 0::numeric) into remaining
    from public.debt_payments p where p.business_id = p_business_id and p.debt_id = p_debt_id;
  if p_amount > remaining then
    raise exception using errcode = 'PT409', message = 'El abono supera el saldo disponible o el adeudo está liquidado.';
  end if;

  insert into public.debt_payments (id, business_id, debt_id, created_by, amount, payment_method, reference, notes)
    values (p_request_id, p_business_id, p_debt_id, actor_id, p_amount, p_method, clean_reference, clean_notes);

  -- La nueva versión de la fila también protege a transacciones con snapshot repetible.
  update public.debts set updated_at = pg_catalog.statement_timestamp()
    where business_id = p_business_id and id = p_debt_id;
  return p_request_id;
end;
$function$;

revoke all on function public.register_debt_payment(uuid, uuid, uuid, numeric, text, text, text) from public, anon, authenticated, service_role;
grant execute on function public.register_debt_payment(uuid, uuid, uuid, numeric, text, text, text) to authenticated;

commit;
