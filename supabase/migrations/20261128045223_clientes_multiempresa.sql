begin;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  name text not null,
  contact text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_name_valid check (
    char_length(name) between 1 and 120
    and name = btrim(regexp_replace(name, '[[:space:]]+', ' ', 'g'))
  ),
  constraint customers_contact_valid check (
    contact is null or (
      char_length(contact) between 1 and 200
      and contact = btrim(regexp_replace(contact, '[[:space:]]+', ' ', 'g'))
    )
  )
);

create index customers_business_name_id_idx on public.customers (business_id, name, id);

create trigger customers_set_updated_at
before update on public.customers
for each row execute function public.set_vark_updated_at();

alter table public.customers enable row level security;

revoke all on table public.customers from public, anon, authenticated, service_role;
grant select, delete on table public.customers to authenticated;
grant insert (business_id, name, contact), update (name, contact) on table public.customers to authenticated;

create policy customers_select_member on public.customers
  for select to authenticated
  using (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = customers.business_id
        and member.user_id = (select auth.uid())
    )
  );

create policy customers_insert_member on public.customers
  for insert to authenticated
  with check (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = customers.business_id
        and member.user_id = (select auth.uid())
    )
  );

create policy customers_update_member on public.customers
  for update to authenticated
  using (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = customers.business_id
        and member.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = customers.business_id
        and member.user_id = (select auth.uid())
    )
  );

create policy customers_delete_manager on public.customers
  for delete to authenticated
  using (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = customers.business_id
        and member.user_id = (select auth.uid())
        and member.role in ('owner', 'admin')
    )
  );

commit;
