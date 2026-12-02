begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_valid
    check (char_length(full_name) between 1 and 120 and full_name ~ '[^[:space:]]')
);

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint businesses_name_valid
    check (char_length(name) between 1 and 120 and name ~ '[^[:space:]]')
);

create table public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null,
  created_at timestamptz not null default now(),
  constraint business_members_role_valid check (role in ('owner', 'admin', 'staff')),
  constraint business_members_business_user_unique unique (business_id, user_id)
);

-- Las claves primaria y única cubren profiles.id y business_members.business_id.
create index businesses_created_by_idx on public.businesses (created_by);
create index business_members_user_id_idx on public.business_members (user_id);

create function public.set_vark_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $function$
begin
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$function$;

revoke all on function public.set_vark_updated_at() from public, anon, authenticated, service_role;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_vark_updated_at();

create trigger businesses_set_updated_at
before update on public.businesses
for each row execute function public.set_vark_updated_at();

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;

revoke all on table public.profiles, public.businesses, public.business_members
  from public, anon, authenticated, service_role;

grant select, insert (id, full_name), update (full_name)
  on table public.profiles to authenticated;
grant select, update (name) on table public.businesses to authenticated;
grant select on table public.business_members to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy business_members_select_own on public.business_members
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy businesses_select_member on public.businesses
  for select to authenticated
  using (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = businesses.id
        and member.user_id = (select auth.uid())
    )
  );

create policy businesses_update_owner_or_admin on public.businesses
  for update to authenticated
  using (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = businesses.id
        and member.user_id = (select auth.uid())
        and member.role in ('owner', 'admin')
    )
  )
  with check (
    exists (
      select 1
      from public.business_members as member
      where member.business_id = businesses.id
        and member.user_id = (select auth.uid())
        and member.role in ('owner', 'admin')
    )
  );

commit;
