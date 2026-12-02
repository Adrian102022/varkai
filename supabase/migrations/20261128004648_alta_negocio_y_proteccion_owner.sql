begin;

alter table public.business_members
  add column owner_membership_id uuid generated always as (
    case when role = 'owner' then id end
  ) stored,
  add constraint business_members_business_owner_membership_key
    unique (business_id, owner_membership_id);

alter table public.businesses add column owner_membership_id uuid;

update public.businesses as business
set owner_membership_id = (
  select member.id
  from public.business_members as member
  where member.business_id = business.id and member.role = 'owner'
  order by (member.user_id = business.created_by) desc, member.created_at, member.id
  limit 1
);

do $migration$
begin
  if exists (select 1 from public.businesses where owner_membership_id is null) then
    raise exception using
      errcode = '23514',
      message = 'Hay negocios sin owner. Revisa sus membresías antes de aplicar la migración.';
  end if;
end;
$migration$;

-- La membresía referenciada tiene que ser owner del mismo negocio al confirmar la transacción.
alter table public.businesses
  alter column owner_membership_id set not null,
  add constraint businesses_owner_membership_fkey
    foreign key (id, owner_membership_id)
    references public.business_members (business_id, owner_membership_id)
    on delete no action on update no action
    deferrable initially deferred;

create function public.create_business(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor_id uuid := auth.uid();
  business_name text := pg_catalog.btrim(p_name);
  new_business_id uuid;
  new_membership_id uuid;
begin
  if actor_id is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true' then
    raise exception using
      errcode = '42501',
      message = 'Se requiere una cuenta autenticada para crear un negocio.';
  end if;

  if business_name is null
    or pg_catalog.char_length(business_name) not between 1 and 120
    or business_name !~ '[^[:space:]]' then
    raise exception using
      errcode = '22023',
      message = 'El nombre del negocio debe tener entre 1 y 120 caracteres.';
  end if;

  new_membership_id := pg_catalog.gen_random_uuid();

  insert into public.businesses (name, created_by, owner_membership_id)
  values (business_name, actor_id, new_membership_id)
  returning id into new_business_id;

  insert into public.business_members (id, business_id, user_id, role)
  values (new_membership_id, new_business_id, actor_id, 'owner');

  return new_business_id;
end;
$function$;

revoke all on function public.create_business(text) from public, anon, authenticated, service_role;
grant execute on function public.create_business(text) to authenticated;

commit;
