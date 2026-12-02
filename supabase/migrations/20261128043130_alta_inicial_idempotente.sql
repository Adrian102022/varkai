begin;

create or replace function public.create_business(p_name text)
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

  -- Serializa las altas del mismo usuario sin impedir altas de otros usuarios.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('vark.business.create:' || actor_id::text, 0)
  );

  -- La cabecera solo restringe esta llamada a la primera membresía.
  if (nullif(pg_catalog.current_setting('request.headers', true), '')::jsonb ->> 'x-vark-onboarding') = 'first-business'
    and exists (select 1 from public.business_members where user_id = actor_id) then
    raise exception using
      errcode = 'PT409',
      message = 'La cuenta ya tiene un espacio de negocio.';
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

commit;
