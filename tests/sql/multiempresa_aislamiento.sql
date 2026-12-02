-- Ejecutar únicamente en una base desechable con Supabase Auth y la migración aplicada.
-- Las identidades de prueba se simulan como el rol y los claims que entrega PostgREST.
begin;

insert into auth.users (id, email) values
  ('10000000-0000-4000-8000-000000000001', 'rls-a@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'rls-b@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'rls-c@example.test');

insert into public.profiles (id, full_name, updated_at) values
  ('10000000-0000-4000-8000-000000000001', 'Persona A', '2000-01-01T00:00:00Z'),
  ('10000000-0000-4000-8000-000000000002', 'Persona B', '2000-01-01T00:00:00Z');

-- A creó ambos negocios, pero solo tiene membresía en el primero.
insert into public.businesses (id, name, created_by, owner_membership_id, updated_at) values
  ('20000000-0000-4000-8000-000000000001', 'Negocio A', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '2000-01-01T00:00:00Z'),
  ('20000000-0000-4000-8000-000000000002', 'Negocio B', '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', '2000-01-01T00:00:00Z');

insert into public.business_members (id, business_id, user_id, role) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'owner'),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'owner'),
  ('30000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'admin'),
  ('30000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000003', 'staff');

do $test$
begin
  begin
    insert into public.business_members (business_id, user_id, role) values
      ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'staff');
    raise exception 'Se permitió una membresía duplicada';
  exception when unique_violation then null;
  end;

  begin
    insert into public.business_members (business_id, user_id, role) values
      ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'superadmin');
    raise exception 'Se permitió un rol fuera del catálogo';
  exception when check_violation then null;
  end;

  begin
    insert into public.business_members (business_id, user_id, role) values
      ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', 'staff');
    raise exception 'Se permitió una membresía para un negocio inexistente';
  exception when foreign_key_violation then null;
  end;
end;
$test$;
select 'Integridad: unicidad, catálogo de roles y FK' as resultado;

set local role authenticated;
set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}';

do $test$
declare
  business_a constant uuid := '20000000-0000-4000-8000-000000000001';
  business_b constant uuid := '20000000-0000-4000-8000-000000000002';
  user_b constant uuid := '10000000-0000-4000-8000-000000000002';
  user_c constant uuid := '10000000-0000-4000-8000-000000000003';
begin
  if (select array_agg(id) from public.businesses) is distinct from array[business_a] then
    raise exception 'A debe ver únicamente el negocio A';
  end if;

  if exists (select 1 from public.businesses where id = business_b) then
    raise exception 'A consultó el negocio B por ID';
  end if;

  update public.businesses set name = 'Intento de A' where id = business_b;
  if found then raise exception 'A modificó el negocio B'; end if;

  update public.businesses set name = 'Negocio A actualizado' where id = business_a;
  if not found then raise exception 'A debe poder renombrar su negocio'; end if;

  if (select updated_at from public.businesses where id = business_a) <= '2000-01-01T00:00:00Z'::timestamptz then
    raise exception 'El timestamp del negocio no se actualizó';
  end if;

  if (select array_agg(id) from public.profiles) is distinct from array[auth.uid()] then
    raise exception 'A debe ver únicamente su propio perfil';
  end if;

  update public.profiles set full_name = 'Intento de A' where id = user_b;
  if found then raise exception 'A modificó el perfil de B'; end if;

  update public.profiles set full_name = 'Persona A actualizada' where id = auth.uid();
  if not found then raise exception 'A debe poder editar su nombre'; end if;

  if (select updated_at from public.profiles where id = auth.uid()) <= '2000-01-01T00:00:00Z'::timestamptz then
    raise exception 'El timestamp del perfil no se actualizó';
  end if;

  if (select count(*) from public.business_members) <> 1 then
    raise exception 'A debe ver únicamente su propia membresía';
  end if;

  begin
    insert into public.profiles (id, full_name) values (user_c, 'Perfil ajeno');
    raise exception 'A creó un perfil para otro usuario';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.business_members (business_id, user_id, role) values (business_b, auth.uid(), 'owner');
    raise exception 'A se asignó el rol de propietario del negocio B';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.businesses (name, created_by) values ('Negocio sin alta', auth.uid());
    raise exception 'A pudo crear un negocio por fuera del alta administrativa';
  exception when insufficient_privilege then null;
  end;

  begin
    update public.businesses set created_by = user_c where id = business_a;
    raise exception 'A modificó el identificador del creador';
  exception when insufficient_privilege then null;
  end;
end;
$test$;
select 'A: perfil propio y acceso solo al negocio A, incluso al consultar por ID' as resultado;

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $test$
begin
  if (select array_agg(name) from public.businesses) is distinct from array['Negocio B'] then
    raise exception 'B debe ver únicamente su negocio y conservar el nombre original';
  end if;
end;
$test$;
select 'B: acceso al negocio B y cambios ajenos rechazados' as resultado;

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","user_metadata":{"role":"owner"}}';
do $test$
declare
  business_a constant uuid := '20000000-0000-4000-8000-000000000001';
  business_b constant uuid := '20000000-0000-4000-8000-000000000002';
begin
  if (select count(*) from public.businesses) <> 2 or (select count(*) from public.business_members) <> 2 then
    raise exception 'C debe ver sus dos negocios y membresías';
  end if;

  insert into public.profiles (id, full_name) values (auth.uid(), 'Persona C');
  if (select count(*) from public.profiles) <> 1 then
    raise exception 'C debe poder crear y ver solo su perfil';
  end if;

  update public.businesses set name = 'Negocio A editado por admin' where id = business_a;
  if not found then raise exception 'El rol admin debe poder renombrar'; end if;

  update public.businesses set name = 'Intento de staff' where id = business_b;
  if found then raise exception 'El rol staff consiguió renombrar con metadatos manipulados'; end if;

  begin
    update public.business_members set role = 'owner' where business_id = business_b and user_id = auth.uid();
    raise exception 'C elevó su propio rol a propietario';
  exception when insufficient_privilege then null;
  end;
end;
$test$;
select 'Roles: admin puede renombrar, staff y metadatos manipulados no elevan permisos' as resultado;

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $test$
declare
  table_name text;
begin
  foreach table_name in array array['profiles', 'businesses', 'business_members'] loop
    begin
      execute format('select id from public.%I', table_name);
      raise exception 'El rol anon pudo consultar %', table_name;
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$test$;
select 'Anon: las tres tablas rechazan lectura' as resultado;

do $test$
begin
  begin
    perform public.create_business('Negocio de visitante');
    raise exception 'Anon pudo ejecutar la función de alta';
  exception when insufficient_privilege then null;
  end;
end;
$test$;

set local role authenticated;
do $test$
declare
  claims text;
begin
  foreach claims in array array[
    '{"role":"authenticated"}',
    '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":true}'
  ] loop
    perform set_config('request.jwt.claims', claims, true);
    begin
      perform public.create_business('Negocio sin identidad válida');
      raise exception 'La función permitió un alta sin identidad válida';
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$test$;
select 'Alta anónima: denegada con anon, sin UID o con inicio anónimo de Auth' as resultado;

set local request.jwt.claims = '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}';
do $test$
declare
  new_business uuid;
  bad_name text;
  restricted_statement text;
begin
  new_business := public.create_business('  Negocio por RPC  ');
  if not exists (
    select 1
    from public.businesses as business
    join public.business_members as member on member.id = business.owner_membership_id
    where business.id = new_business and business.name = 'Negocio por RPC'
      and business.created_by = auth.uid()
      and member.business_id = business.id and member.user_id = auth.uid() and member.role = 'owner'
  ) then
    raise exception 'El negocio nuevo debe aparecer con su membresía owner';
  end if;

  if (select count(*) from public.business_members where business_id = new_business) <> 1 then
    raise exception 'El alta debe crear una sola membresía';
  end if;

  foreach bad_name in array array[null::text, '', E'\t\n', repeat('x', 121)] loop
    begin
      perform public.create_business(bad_name);
      raise exception 'La función aceptó un nombre inválido';
    exception when invalid_parameter_value then null;
    end;
  end loop;

  begin
    perform public.create_business(p_name => 'Negocio ajeno', p_user_id => '10000000-0000-4000-8000-000000000002'::uuid);
    raise exception 'La función permitió elegir otro propietario';
  exception when undefined_function then null;
  end;

  begin
    perform public.create_business(p_name => 'Negocio admin', p_role => 'admin'::text);
    raise exception 'La función aceptó un rol de entrada';
  exception when undefined_function then null;
  end;

  begin
    insert into public.business_members (business_id, user_id, role)
    values (new_business, '10000000-0000-4000-8000-000000000002', 'admin');
    raise exception 'El owner pudo asignar el rol admin por escritura directa';
  exception when insufficient_privilege then null;
  end;

  foreach restricted_statement in array array[
    'update public.profiles set updated_at = updated_at',
    'update public.businesses set owner_membership_id = owner_membership_id',
    'update public.businesses set updated_at = updated_at',
    'delete from public.profiles',
    'delete from public.businesses',
    'delete from public.business_members'
  ] loop
    begin
      execute restricted_statement;
      raise exception 'Se permitió una escritura restringida (%).', restricted_statement;
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$test$;
set constraints public.businesses_owner_membership_fkey immediate;
set constraints public.businesses_owner_membership_fkey deferred;
select 'Alta autenticada: negocio y owner juntos, validación de nombre y permisos por columna' as resultado;

reset role;
create function pg_temp.vark_rechazar_membresia_de_prueba()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if exists (
    select 1 from public.businesses
    where id = new.business_id and name = 'Negocio para revertir'
  ) then
    raise exception using errcode = 'P7101', message = 'Fallo de prueba en la inserción de membresía';
  end if;
  return new;
end;
$function$;

create trigger vark_rechazar_membresia_de_prueba
before insert on public.business_members
for each row execute function pg_temp.vark_rechazar_membresia_de_prueba();

set local role authenticated;
do $test$
begin
  begin
    perform public.create_business('Negocio para revertir');
    raise exception 'El alta no propagó el error de la segunda inserción';
  exception when sqlstate 'P7101' then null;
  end;
end;
$test$;

reset role;
do $test$
begin
  if exists (select 1 from public.businesses where name = 'Negocio para revertir') then
    raise exception 'El negocio quedó persistido tras fallar la inserción del owner';
  end if;
end;
$test$;
select 'Atomicidad: el fallo de la segunda inserción revierte el alta' as resultado;

do $test$
declare
  business_b constant uuid := '20000000-0000-4000-8000-000000000002';
  owner_a constant uuid := '30000000-0000-4000-8000-000000000001';
  owner_b constant uuid := '30000000-0000-4000-8000-000000000002';
  staff_b constant uuid := '30000000-0000-4000-8000-000000000004';
  user_a constant uuid := '10000000-0000-4000-8000-000000000001';
  user_b constant uuid := '10000000-0000-4000-8000-000000000002';
  invalid_change text;
begin
  foreach invalid_change in array array[
    format('delete from public.business_members where id = %L', owner_b),
    format('update public.business_members set role = %L where id = %L', 'staff', owner_b),
    format('delete from auth.users where id = %L', user_b),
    format('delete from auth.users where id = %L', user_a),
    format('update public.businesses set owner_membership_id = %L where id = %L', staff_b, business_b),
    format('update public.businesses set owner_membership_id = %L where id = %L', owner_a, business_b)
  ] loop
    begin
      execute invalid_change;
      set constraints public.businesses_owner_membership_fkey immediate;
      raise exception 'La base aceptó un cambio de owner inválido (%).', invalid_change;
    exception when foreign_key_violation or restrict_violation then null;
    end;
  end loop;

  -- Simula una transferencia administrativa dentro de una sola transacción.
  update public.business_members set role = 'owner' where id = staff_b;
  update public.businesses set owner_membership_id = staff_b where id = business_b;
  update public.business_members set role = 'staff' where id = owner_b;
  set constraints public.businesses_owner_membership_fkey immediate;

  delete from auth.users where id = user_b;
  if exists (select 1 from public.profiles where id = user_b)
    or exists (select 1 from public.business_members where id = owner_b) then
    raise exception 'La baja válida debía eliminar perfil y membresía por cascada';
  end if;

  if not exists (
    select 1 from public.businesses
    where id = business_b and created_by = user_a and owner_membership_id = staff_b
  ) then
    raise exception 'La transferencia cambió la autoría o perdió la referencia al nuevo owner';
  end if;

  delete from public.businesses where id = business_b;
  if exists (select 1 from public.business_members where business_id = business_b) then
    raise exception 'El borrado administrativo del negocio dejó membresías';
  end if;
end;
$test$;
select 'Integridad de owner: baja, degradación y referencias inválidas bloqueadas, transferencia válida verificada' as resultado;

rollback;
