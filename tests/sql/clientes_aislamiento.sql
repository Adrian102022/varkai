-- Usar solo en Supabase Local. Todos los fixtures y cambios de esta suite se revierten.
begin;

insert into auth.users (id, email) values
  ('11000000-0000-4000-8000-000000000001', 'clientes-a@example.test'),
  ('11000000-0000-4000-8000-000000000002', 'clientes-b@example.test'),
  ('11000000-0000-4000-8000-000000000003', 'clientes-c@example.test');

insert into public.businesses (id, name, created_by, owner_membership_id) values
  ('21000000-0000-4000-8000-000000000001', 'Clientes negocio A', '11000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001'),
  ('21000000-0000-4000-8000-000000000002', 'Clientes negocio B', '11000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000002');

insert into public.business_members (id, business_id, user_id, role) values
  ('31000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'owner'),
  ('31000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000002', 'owner'),
  ('31000000-0000-4000-8000-000000000003', '21000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000003', 'admin'),
  ('31000000-0000-4000-8000-000000000004', '21000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000003', 'staff');

insert into public.customers (id, business_id, name, updated_at) values
  ('41000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', 'Cliente vinculado A', '2000-01-01'),
  ('41000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', 'Cliente privado B', '2000-01-01');

-- Simula la restricción que deberá usar cualquier módulo con historial dependiente.
create schema vark_qa_clientes;
create table vark_qa_clientes.dependencia (
  customer_id uuid not null references public.customers (id) on delete restrict
);
insert into vark_qa_clientes.dependencia values ('41000000-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11000000-0000-4000-8000-000000000001","role":"authenticated"}';

do $test$
declare
  business_a constant uuid := '21000000-0000-4000-8000-000000000001';
  business_b constant uuid := '21000000-0000-4000-8000-000000000002';
  customer_a constant uuid := '41000000-0000-4000-8000-000000000001';
  customer_b constant uuid := '41000000-0000-4000-8000-000000000002';
  created_id uuid;
begin
  insert into public.customers (business_id, name) values (business_a, 'Nombre igual') returning id into created_id;
  insert into public.customers (business_id, name, contact) values (business_a, 'Nombre igual', 'Contacto A');
  if (select count(*) from public.customers where name = 'Nombre igual') <> 2
    or not exists (select 1 from public.customers where id = created_id and contact is null) then
    raise exception 'Deben permitirse nombres iguales y ficha sin contacto';
  end if;

  if exists (select 1 from public.customers where id = customer_b) then raise exception 'A leyó a B'; end if;
  update public.customers set name = 'Cambio ajeno' where id = customer_b;
  if found then raise exception 'A modificó a B'; end if;
  delete from public.customers where id = customer_b;
  if found then raise exception 'A eliminó a B'; end if;

  begin
    insert into public.customers (business_id, name) values (business_b, 'Alta ajena');
    raise exception 'A insertó en B';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.customers set business_id = business_b where id = created_id;
    raise exception 'A cambió el negocio de una ficha';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.customers (business_id, name) values (business_a, E' \t ');
    raise exception 'Se permitió un nombre vacío';
  exception when check_violation then null;
  end;

  update public.customers set contact = 'Contacto nuevo' where id = customer_a;
  if not found or (select updated_at from public.customers where id = customer_a) <= '2000-01-01' then
    raise exception 'La edición debe actualizar updated_at';
  end if;
  begin
    delete from public.customers where id = customer_a;
    raise exception 'Se eliminó una ficha con historial referenciado';
  exception when foreign_key_violation then null;
  end;

  delete from public.customers where id = created_id;
  if not found then raise exception 'Owner no pudo eliminar una ficha sin referencias'; end if;
end;
$test$;
select 'Owner A: alta, lectura, nombre duplicado, contacto opcional, edición, baja e historial protegido' as resultado;

set local request.jwt.claims = '{"sub":"11000000-0000-4000-8000-000000000002","role":"authenticated"}';
do $test$
begin
  insert into public.customers (business_id, name) values ('21000000-0000-4000-8000-000000000002', 'Alta de B');
  if (select count(*) from public.customers) <> 2
    or not exists (select 1 from public.customers where name = 'Cliente privado B') then
    raise exception 'B debe leer sus dos fichas';
  end if;
  if exists (select 1 from public.customers where name = 'Cliente vinculado A') then raise exception 'B leyó a A'; end if;
end;
$test$;
select 'Owner B: alta y lectura propia, lectura cruzada denegada' as resultado;

set local request.jwt.claims = '{"sub":"11000000-0000-4000-8000-000000000003","role":"authenticated"}';
do $test$
declare
  business_a constant uuid := '21000000-0000-4000-8000-000000000001';
  business_b constant uuid := '21000000-0000-4000-8000-000000000002';
  id_admin uuid;
  id_staff uuid;
begin
  insert into public.customers (business_id, name) values (business_a, 'Alta por admin') returning id into id_admin;
  insert into public.customers (business_id, name) values (business_b, 'Alta por staff') returning id into id_staff;
  update public.customers set name = 'Edición por admin' where id = id_admin;
  if not found then raise exception 'Admin no pudo editar'; end if;
  update public.customers set name = 'Edición por staff' where id = id_staff;
  if not found then raise exception 'Staff no pudo editar'; end if;
  delete from public.customers where id = id_staff;
  if found then raise exception 'Staff eliminó una ficha'; end if;
  if not exists (select 1 from public.customers where id = id_staff) then raise exception 'Staff no pudo leer su ficha'; end if;
  delete from public.customers where id = id_admin;
  if not found then raise exception 'Admin no pudo eliminar'; end if;
end;
$test$;
select 'Admin y staff: lectura, alta y edición; eliminación solo para admin' as resultado;

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $test$
begin
  begin
    perform id from public.customers;
    raise exception 'Anon consultó customers';
  exception when insufficient_privilege then null;
  end;
end;
$test$;
select 'Anon: consulta denegada' as resultado;

rollback;
