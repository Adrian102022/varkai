begin;

create schema vark_checkout_private;
revoke all on schema vark_checkout_private from public, anon, authenticated, service_role;
grant usage on schema vark_checkout_private to authenticated;

create table public.checkout_operations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  request_id uuid not null,
  request_fingerprint bytea not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  client_id uuid,
  debt_id uuid,
  modality text not null check (modality in ('cash', 'credit', 'codi')),
  total_amount numeric(14,2) not null check (total_amount > 0),
  notes text check (char_length(notes) <= 500),
  created_at timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, request_id),
  unique (business_id, debt_id),
  foreign key (business_id, client_id) references public.customers(business_id, id) on delete restrict,
  foreign key (business_id, debt_id) references public.debts(business_id, id) on delete restrict,
  check ((modality = 'credit') = (debt_id is not null)),
  check (modality <> 'credit' or client_id is not null)
);

create table public.checkout_items (
  business_id uuid not null,
  operation_id uuid not null,
  position integer not null check (position between 1 and 30),
  concept text not null check (char_length(concept) between 1 and 120 and concept ~ '[^[:space:]]'),
  unit_price numeric(14,2) not null check (unit_price > 0),
  quantity integer not null check (quantity between 1 and 999),
  primary key (business_id, operation_id, position),
  foreign key (business_id, operation_id) references public.checkout_operations(business_id, id) on delete restrict
);

create table public.checkout_payments (
  business_id uuid not null,
  operation_id uuid not null,
  amount numeric(14,2) not null check (amount > 0),
  received_amount numeric(14,2),
  change_amount numeric(14,2) generated always as (received_amount - amount) stored,
  verification text not null check (verification in ('manual', 'verified')),
  paid_at timestamptz not null default now(),
  primary key (business_id, operation_id),
  foreign key (business_id, operation_id) references public.checkout_operations(business_id, id) on delete restrict,
  check ((verification = 'manual') = (received_amount is not null)),
  check (received_amount is null or received_amount >= amount)
);

create index checkout_operations_history_idx on public.checkout_operations(business_id, created_at desc, id);
create index checkout_operations_client_idx on public.checkout_operations(business_id, client_id);
create index checkout_operations_created_by_idx on public.checkout_operations(created_by);

alter table public.checkout_operations enable row level security;
alter table public.checkout_items enable row level security;
alter table public.checkout_payments enable row level security;

revoke all on public.checkout_operations, public.checkout_items, public.checkout_payments from public, anon, authenticated, service_role;
grant select (id, business_id, client_id, debt_id, modality, total_amount, notes, created_at)
  on public.checkout_operations to authenticated;
grant select on public.checkout_items, public.checkout_payments to authenticated;

create policy checkout_operations_select_member on public.checkout_operations for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id = (select auth.uid()))
);
create policy checkout_items_select_member on public.checkout_items for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id = (select auth.uid()))
);
create policy checkout_payments_select_member on public.checkout_payments for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id = (select auth.uid()))
);

-- The privileged implementation is outside the Data API schemas. It is the only
-- application write path for checkout and checks identity and membership itself.
create function vark_checkout_private.create_checkout(
  p_business_id uuid, p_request_id uuid, p_modality text, p_items jsonb,
  p_client_id uuid, p_notes text, p_due_date date, p_received_amount text
) returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_notes text := nullif(btrim(p_notes), '');
  v_items jsonb := '[]'::jsonb;
  v_item jsonb;
  v_concept text;
  v_quantity integer;
  v_price numeric(14,2);
  v_total numeric := 0;
  v_received numeric(14,2);
  v_operation uuid;
  v_debt uuid;
  v_fingerprint bytea;
  v_stored_fingerprint bytea;
  v_stored_user uuid;
begin
  if v_user is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true'
    or not exists (
      select 1 from public.business_members m
      where m.business_id = p_business_id and m.user_id = v_user
    ) then
    raise exception using errcode = '42501', message = 'Checkout access denied';
  end if;

  if p_request_id is null or p_modality is null or p_modality not in ('cash', 'credit')
    or char_length(v_notes) > 500
    or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid checkout';
  end if;
  if jsonb_array_length(p_items) not between 1 and 30 then
    raise exception using errcode = '22023', message = 'Invalid item count';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_concept := regexp_replace(btrim(v_item ->> 'concept'), '[[:space:]]+', ' ', 'g');
    v_concept := btrim(v_concept);
    if coalesce(char_length(v_concept), 0) not between 1 and 120
      or coalesce(v_item ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$'
      or coalesce(v_item ->> 'unit_price', '') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
      raise exception using errcode = '22023', message = 'Invalid item';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_price := (v_item ->> 'unit_price')::numeric;
    if v_price <= 0 then
      raise exception using errcode = '22023', message = 'Invalid unit price';
    end if;
    v_total := v_total + v_price * v_quantity;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'concept', v_concept, 'unit_price', v_price, 'quantity', v_quantity
    ));
  end loop;
  if v_total > 999999999999.99 then
    raise exception using errcode = '22023', message = 'Invalid total';
  end if;

  if p_modality = 'credit' then
    if p_client_id is null or p_due_date is null or p_due_date not between date '1000-01-01' and date '9999-12-31'
      or p_received_amount is not null then
      raise exception using errcode = '22023', message = 'Credit requires customer and due date';
    end if;
  else
    if p_due_date is not null or coalesce(p_received_amount, '') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
      raise exception using errcode = '22023', message = 'Invalid cash amount';
    end if;
    v_received := p_received_amount::numeric;
    if v_received < v_total then
      raise exception using errcode = '22023', message = 'Insufficient cash';
    end if;
  end if;

  v_fingerprint := sha256(convert_to(jsonb_build_array(
    p_modality, p_client_id, v_notes, p_due_date, v_received, v_items
  )::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text || ':' || p_request_id::text, 0));
  select o.id, o.request_fingerprint, o.created_by
    into v_operation, v_stored_fingerprint, v_stored_user
    from public.checkout_operations o where o.business_id = p_business_id and o.request_id = p_request_id;
  if found then
    if v_stored_user <> v_user or v_stored_fingerprint <> v_fingerprint then
      raise exception using errcode = 'PT409', message = 'Checkout request already used';
    end if;
    return v_operation;
  end if;

  if p_client_id is not null and not exists (
    select 1 from public.customers c where c.business_id = p_business_id and c.id = p_client_id
  ) then
    raise exception using errcode = '42501', message = 'Customer unavailable';
  end if;
  if p_modality = 'credit' then
    insert into public.debts (business_id, client_id, created_by, concept, description, original_amount, due_date)
      values (p_business_id, p_client_id, v_user,
        case when jsonb_array_length(v_items) = 1 then v_items -> 0 ->> 'concept'
          else left(v_items -> 0 ->> 'concept', 100) || ' (' || jsonb_array_length(v_items) || ' conceptos)' end,
        v_notes, v_total, p_due_date)
      returning id into v_debt;
  end if;

  insert into public.checkout_operations
    (business_id, request_id, request_fingerprint, created_by, client_id, debt_id, modality, total_amount, notes)
    values (p_business_id, p_request_id, v_fingerprint, v_user, p_client_id, v_debt, p_modality, v_total, v_notes)
    returning id into v_operation;

  insert into public.checkout_items (business_id, operation_id, position, concept, unit_price, quantity)
    select p_business_id, v_operation, position, item ->> 'concept', (item ->> 'unit_price')::numeric,
      (item ->> 'quantity')::integer from jsonb_array_elements(v_items) with ordinality as i(item, position);

  if p_modality = 'cash' then
    insert into public.checkout_payments (business_id, operation_id, amount, received_amount, verification)
      values (p_business_id, v_operation, v_total, v_received, 'manual');
  end if;

  return v_operation;
end;
$function$;

create function public.create_checkout(
  p_business_id uuid, p_request_id uuid, p_modality text, p_items jsonb,
  p_client_id uuid, p_notes text, p_due_date date, p_received_amount text
) returns uuid
language sql security invoker set search_path = ''
as $function$
  select vark_checkout_private.create_checkout(
    p_business_id, p_request_id, p_modality, p_items, p_client_id, p_notes, p_due_date, p_received_amount
  );
$function$;

revoke all on function vark_checkout_private.create_checkout(uuid, uuid, text, jsonb, uuid, text, date, text)
  from public, anon, authenticated, service_role;
revoke all on function public.create_checkout(uuid, uuid, text, jsonb, uuid, text, date, text)
  from public, anon, authenticated, service_role;
grant execute on function vark_checkout_private.create_checkout(uuid, uuid, text, jsonb, uuid, text, date, text) to authenticated;
grant execute on function public.create_checkout(uuid, uuid, text, jsonb, uuid, text, date, text) to authenticated;

commit;
