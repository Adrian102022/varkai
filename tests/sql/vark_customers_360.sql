-- VARK Customers 2.0: ficha 360°, línea de tiempo, directorio y notas privadas.
-- Ejecuta en Supabase Local. Todo se revierte al final.
begin;

do $test$
declare
  owner_a uuid := gen_random_uuid();
  staff_a uuid := gen_random_uuid();
  admin_a uuid := gen_random_uuid();
  owner_b uuid := gen_random_uuid();
  business_a uuid;
  business_b uuid;
  c_none uuid := gen_random_uuid();
  c_old uuid := gen_random_uuid();
  c_one uuid := gen_random_uuid();
  c_multi uuid := gen_random_uuid();
  c_verify uuid := gen_random_uuid();
  c_long uuid := gen_random_uuid();
  c_settled uuid := gen_random_uuid();
  c_b uuid := gen_random_uuid();
  d_one uuid := gen_random_uuid();
  d_partial uuid := gen_random_uuid();
  d_overdue uuid := gen_random_uuid();
  d_paid uuid := gen_random_uuid();
  d_verify uuid := gen_random_uuid();
  d_settled uuid := gen_random_uuid();
  p_manual uuid := gen_random_uuid();
  p_verified uuid := gen_random_uuid();
  p_simulated uuid := gen_random_uuid();
  req_verified uuid := gen_random_uuid();
  req_simulated uuid := gen_random_uuid();
  req_pending uuid := gen_random_uuid();
  agreement uuid := gen_random_uuid();
  note_owner uuid;
  note_staff uuid;
  profile jsonb;
  total integer;
  seen text[] := '{}';
  cursor_at timestamptz;
  cursor_key text;
  previous_at timestamptz;
  previous_key text;
  page_rows integer;
  row record;
  affected integer;
begin
  insert into auth.users(id, email) values
    (owner_a, 'c360-owner-a@example.test'), (staff_a, 'c360-staff-a@example.test'),
    (admin_a, 'c360-admin-a@example.test'), (owner_b, 'c360-owner-b@example.test');
  insert into public.profiles(id, full_name) values (owner_a, 'Dueña A'), (staff_a, 'Cajero A')
    on conflict (id) do update set full_name = excluded.full_name;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_b, 'role', 'authenticated')::text, true);
  business_b := public.create_business('Negocio B 360');
  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_a, 'role', 'authenticated')::text, true);
  business_a := public.create_business('Negocio A 360');
  insert into public.business_members(business_id, user_id, role) values (business_a, staff_a, 'staff'), (business_a, admin_a, 'admin');

  insert into public.customers(id, business_id, name, contact) values
    (c_none, business_a, 'José Ñúñez', '55 1234 5678'),
    (c_old, business_a, 'Cliente Antiguo', null),
    (c_one, business_a, 'Una Deuda', 'una@example.test'),
    (c_multi, business_a, 'Varias Deudas', null),
    (c_verify, business_a, 'Pagos Verificados', null),
    (c_long, business_a, 'Historial Extenso', null),
    (c_settled, business_a, 'Ya Liquidó', null),
    (c_b, business_b, 'Cliente de B', null);
  -- Cliente sin actividad reciente: alta hace 100 días y sin movimientos.
  update public.customers set created_at = now() - interval '100 days' where id = c_old;

  insert into public.debts(id, business_id, client_id, concept, original_amount, due_date) values
    (d_one, business_a, c_one, 'Mercancía', 100, current_date + 10),
    (d_partial, business_a, c_multi, 'Parcial', 100, current_date + 5),
    (d_overdue, business_a, c_multi, 'Vencido', 50, current_date - 3),
    (d_paid, business_a, c_multi, 'Pagado', 20, current_date + 1),
    (d_verify, business_a, c_verify, 'Con CoDi', 200, current_date + 7),
    (d_settled, business_a, c_settled, 'Liquidado', 40, current_date + 2);

  -- Acuerdo activo de dos cuotas: el abono manual se asigna y genera historial 'payment' (no debe duplicarse).
  insert into public.payment_agreements(id, business_id, debt_id, created_by, kind) values (agreement, business_a, d_one, owner_a, 'plan');
  insert into public.agreement_installments(business_id, debt_id, agreement_id, due_on, amount) values
    (business_a, d_one, agreement, current_date + 3, 40), (business_a, d_one, agreement, current_date + 10, 60);
  insert into public.agreement_history(business_id, debt_id, agreement_id, actor, event, detail)
    values (business_a, d_one, agreement, owner_a, 'created', jsonb_build_object('committed', '100'));

  perform public.register_debt_payment(business_a, d_one, gen_random_uuid(), 25, 'efectivo');
  perform public.register_debt_payment(business_a, d_partial, gen_random_uuid(), 30, 'transferencia');
  perform public.register_debt_payment(business_a, d_paid, gen_random_uuid(), 20, 'efectivo');
  perform public.register_debt_payment(business_a, d_settled, gen_random_uuid(), 15, 'efectivo');
  perform public.register_debt_payment(business_a, d_settled, gen_random_uuid(), 25, 'efectivo');
  perform public.register_debt_payment(business_a, d_verify, p_manual, 50, 'efectivo');
  -- Reversión auditable del abono manual.
  insert into public.debt_payments(id, business_id, debt_id, created_by, amount, payment_method, notes, reversal_of)
    values (gen_random_uuid(), business_a, d_verify, owner_a, -50, 'efectivo', 'Captura duplicada', p_manual);

  -- Evidencia verificada (Pey) y simulada (local): comparten id con el abono, como en VARK Verify.
  insert into public.payment_requests(id, business_id, created_by, request_key, fingerprint, client_id, debt_id,
      sale_amount, debt_amount, provider, provider_key, external_request, recipient, reference, state, expires_at, confirmed_at) values
    (req_verified, business_a, owner_a, gen_random_uuid(), '\x01', c_verify, d_verify, 0, 100, 'pey', 'k1', 'ext-1', 'cuenta', 'ref-1', 'confirmed', now() + interval '1 day', now()),
    (req_simulated, business_a, owner_a, gen_random_uuid(), '\x02', c_verify, d_verify, 0, 50, 'local', 'k2', 'ext-2', 'cuenta', 'ref-2', 'confirmed', now() + interval '1 day', now()),
    (req_pending, business_a, owner_a, gen_random_uuid(), '\x03', c_verify, d_verify, 0, 50, 'pey', 'k3', 'ext-3', 'cuenta', 'ref-3', 'pending', now() + interval '1 day', null);
  insert into public.payment_events(id, business_id, request_id, provider, transaction_id, delivery_id, amount, currency, reference, provider_key, paid_at, outcome) values
    (p_verified, business_a, req_verified, 'pey', 'tx-1', 'dl-1', 100, 'MXN', 'ref-1', 'k1', now(), 'applied'),
    (p_simulated, business_a, req_simulated, 'local', 'tx-2', 'dl-2', 50, 'MXN', 'ref-2', 'k2', now(), 'applied');
  insert into public.debt_payments(id, business_id, debt_id, created_by, amount, payment_method, reference, notes) values
    (p_verified, business_a, d_verify, owner_a, 100, 'otro', 'ref-1', 'VARK Verify · CoDi'),
    (p_simulated, business_a, d_verify, owner_a, 50, 'otro', 'ref-2', 'VARK Verify · Simulación local');

  -- Historial extenso: 60 adeudos con 60 abonos parciales.
  insert into public.debts(business_id, client_id, concept, original_amount, due_date, created_at)
    select business_a, c_long, 'Pedido ' || i, 10, current_date + 30, now() - make_interval(hours => i)
    from generate_series(1, 60) as g(i);
  insert into public.debt_payments(id, business_id, debt_id, created_by, amount, payment_method, paid_at)
    select gen_random_uuid(), business_a, d.id, owner_a, 5, 'efectivo', d.created_at + interval '10 minutes'
    from public.debts d where d.client_id = c_long;

  -- ===== Datos como owner A =====
  execute 'set local role authenticated';

  profile := public.customer_profile(business_a, c_none);
  if profile is null or profile->>'segment' <> 'nuevo' or (profile->'debts'->>'total')::int <> 0
    or profile->'debts'->>'pending' <> '0' then
    raise exception 'Cliente sin adeudos: %', profile;
  end if;

  profile := public.customer_profile(business_a, c_old);
  if profile->>'segment' <> 'sin_pendientes' or profile->>'last_commercial_activity' is not null then
    raise exception 'Cliente sin actividad reciente: %', profile;
  end if;

  profile := public.customer_profile(business_a, c_one);
  if profile->>'segment' <> 'saldo' or profile->'debts'->>'pending' <> '75' or profile->'debts'->>'original' <> '100'
    or (profile->'agreements'->>'active')::int <> 1 or (profile->'debts'->>'open')::int <> 1 then
    raise exception 'Cliente con un adeudo: %', profile;
  end if;

  profile := public.customer_profile(business_a, c_multi);
  if profile->>'segment' <> 'vencidos' or profile->'debts'->>'pending' <> '120' or profile->'debts'->>'original' <> '170'
    or profile->'debts'->>'paid' <> '50' or (profile->'debts'->>'overdue')::int <> 1 or (profile->'debts'->>'open')::int <> 2
    or (profile->'debts'->>'partial')::int <> 1 or (profile->'debts'->>'settled')::int <> 1
    or profile->'debts'->>'overdue_amount' <> '50' or (profile->'debts'->>'next_due')::date <> current_date + 5 then
    raise exception 'Cliente con varios adeudos: %', profile;
  end if;

  profile := public.customer_profile(business_a, c_settled);
  if profile->>'segment' not in ('nuevo', 'activo') or profile->'debts'->>'pending' <> '0' or (profile->'debts'->>'settled')::int <> 1 then
    raise exception 'Cliente liquidado: %', profile;
  end if;

  profile := public.customer_profile(business_a, c_verify);
  if profile->'payments'->>'manual' <> '0' or profile->'payments'->>'verified' <> '100' or profile->'payments'->>'simulated' <> '50'
    or profile->'debts'->>'paid' <> '150' or profile->'debts'->>'pending' <> '50'
    or (profile->'requests'->>'open')::int <> 1 or profile->'requests'->>'open_amount' <> '50.00'
    or (profile->'payments'->>'reversals')::int <> 1 or (profile->'payments'->>'applied')::int <> 2 then
    raise exception 'Distinción manual, verificado y simulado: %', profile;
  end if;

  -- Los indicadores coinciden con debt_balances.
  if (public.customer_profile(business_a, c_multi)->'debts'->>'pending')::numeric
    <> (select sum(pending_amount) from public.debt_balances where business_id = business_a and client_id = c_multi) then
    raise exception 'El saldo de la ficha no coincide con debt_balances';
  end if;

  -- Línea de tiempo sin duplicados: un abono asignado a acuerdo aparece una vez.
  select count(*) into total from public.customer_timeline(business_a, c_one, null, null, 100) t where t.kind = 'payment';
  if total <> 1 then raise exception 'El abono con acuerdo se duplicó en la línea de tiempo (%).', total; end if;
  select count(*) into total from public.customer_timeline(business_a, c_one, null, null, 100) t where t.kind like 'agreement_%';
  if total <> 1 then raise exception 'Eventos de acuerdo inesperados (%).', total; end if;

  -- Verify: abono verificado y simulado una vez cada uno, solicitudes como solicitudes.
  select count(*) into total from public.customer_timeline(business_a, c_verify, null, null, 100) t
    where t.kind = 'payment' and t.origin = 'verified';
  if total <> 1 then raise exception 'Pago verificado duplicado u omitido (%).', total; end if;
  select count(*) into total from public.customer_timeline(business_a, c_verify, null, null, 100) t
    where t.kind = 'payment' and t.origin = 'simulation';
  if total <> 1 then raise exception 'Pago simulado duplicado u omitido (%).', total; end if;
  select count(*) into total from public.customer_timeline(business_a, c_verify, null, null, 100) t
    where t.kind = 'payment_request' and t.status = 'pending';
  if total <> 1 then raise exception 'La solicitud pendiente no aparece como solicitud (%).', total; end if;
  select count(*) into total from public.customer_timeline(business_a, c_verify, null, null, 100) t
    where t.kind = 'payment_reversal' and t.amount = '-50';
  if total <> 1 then raise exception 'La reversión no aparece (%).', total; end if;
  select count(*) into total from public.customer_timeline(business_a, c_verify, null, null, 100) t
    where t.kind = 'payment' and t.status = 'reversed';
  if total <> 1 then raise exception 'El abono revertido no se marca (%).', total; end if;

  -- Liquidación: un evento por adeudo liquidado.
  select count(*) into total from public.customer_timeline(business_a, c_settled, null, null, 100) t where t.kind = 'debt_settled';
  if total <> 1 then raise exception 'Liquidación omitida o duplicada (%).', total; end if;

  -- Paginación por cursor: 121 eventos, orden estricto y sin repetidos.
  loop
    page_rows := 0;
    for row in select * from public.customer_timeline(business_a, c_long, cursor_at, cursor_key, 20) loop
      page_rows := page_rows + 1;
      if row.event_key = any(seen) then raise exception 'Evento repetido entre páginas: %', row.event_key; end if;
      if previous_at is not null and (row.occurred_at, row.event_key) >= (previous_at, previous_key) then
        raise exception 'Orden incorrecto en la línea de tiempo';
      end if;
      seen := seen || row.event_key;
      previous_at := row.occurred_at; previous_key := row.event_key;
      cursor_at := row.occurred_at; cursor_key := row.event_key;
    end loop;
    exit when page_rows < 20;
  end loop;
  if cardinality(seen) <> 121 then raise exception 'Historial extenso incompleto: % eventos', cardinality(seen); end if;

  -- Directorio: búsqueda sin acentos, por dígitos, filtros y orden.
  select count(*) into total from public.customer_directory(business_a, 'jose nunez');
  if total <> 1 then raise exception 'Búsqueda sin acentos falló (%).', total; end if;
  select count(*) into total from public.customer_directory(business_a, '  JOSÉ   ñúñez ');
  if total <> 1 then raise exception 'Búsqueda con mayúsculas y espacios falló (%).', total; end if;
  select count(*) into total from public.customer_directory(business_a, '5512345678');
  if total <> 1 then raise exception 'Búsqueda por teléfono falló (%).', total; end if;
  select count(*) into total from public.customer_directory(business_a, '100%_');
  if total <> 0 then raise exception 'Los comodines se interpretaron (%).', total; end if;
  select count(*) into total from public.customer_directory(business_a, null, 'vencidos');
  if total <> 1 then raise exception 'Filtro de vencidos (%).', total; end if;
  select count(*) into total from public.customer_directory(business_a, null, 'saldo');
  if total <> 4 then raise exception 'Filtro de saldo pendiente (%).', total; end if;
  select d.id into row from public.customer_directory(business_a, null, null, 'saldo', 1) d;
  if row.id <> c_long then raise exception 'Orden por saldo incorrecto'; end if;
  select d.total_count::int into total from public.customer_directory(business_a, null, null, 'nombre', 2) d limit 1;
  if total <> 7 then raise exception 'Conteo total del directorio (%).', total; end if;
  if (select d.pending_amount from public.customer_directory(business_a, 'varias') d) <> '120' then
    raise exception 'Saldo del directorio no coincide con la ficha';
  end if;

  -- Notas: owner crea, autores visibles sin correo.
  insert into public.customer_notes(business_id, client_id, content) values (business_a, c_one, 'Prefiere pagar los viernes.')
    returning id into note_owner;
  if (select author_id from public.customer_notes where id = note_owner) <> owner_a then raise exception 'Autor incorrecto'; end if;
  if (select name from public.customer_note_authors(business_a) where user_id = owner_a) <> 'Dueña A' then
    raise exception 'Nombre de autor no disponible';
  end if;

  begin
    insert into public.customer_notes(business_id, client_id, author_id, content) values (business_a, c_one, staff_a, 'Suplantación');
    raise exception 'Se aceptó un author_id del cliente';
  exception when insufficient_privilege then null;
  end;

  -- ===== staff de A =====
  perform set_config('request.jwt.claims', jsonb_build_object('sub', staff_a, 'role', 'authenticated')::text, true);
  if public.customer_profile(business_a, c_multi) is null then raise exception 'staff no puede leer la ficha'; end if;
  insert into public.customer_notes(business_id, client_id, content) values (business_a, c_one, 'Entrega documentos el lunes.')
    returning id into note_staff;
  update public.customer_notes set content = 'Intento sin permiso' where id = note_owner;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'staff modificó una nota ajena'; end if;
  delete from public.customer_notes where id = note_owner;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'staff eliminó una nota ajena'; end if;
  update public.customer_notes set content = 'Entrega documentos el martes.' where id = note_staff;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'staff no pudo editar su nota'; end if;

  -- ===== admin de A =====
  perform set_config('request.jwt.claims', jsonb_build_object('sub', admin_a, 'role', 'authenticated')::text, true);
  update public.customer_notes set content = 'Corregida por admin.' where id = note_staff;
  get diagnostics affected = row_count;
  if affected <> 1 then raise exception 'admin no pudo corregir la nota'; end if;

  -- ===== owner de B: aislamiento =====
  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_b, 'role', 'authenticated')::text, true);
  if public.customer_profile(business_a, c_multi) is not null then raise exception 'B leyó la ficha de A'; end if;
  if public.customer_profile(business_b, c_multi) is not null then raise exception 'B leyó un UUID ajeno en su negocio'; end if;
  if public.customer_profile(business_b, gen_random_uuid()) is not null then raise exception 'UUID inexistente devolvió datos'; end if;
  if exists (select 1 from public.customer_timeline(business_a, c_multi)) then raise exception 'B leyó la actividad de A'; end if;
  if exists (select 1 from public.customer_directory(business_a)) then raise exception 'B listó clientes de A'; end if;
  if exists (select 1 from public.customer_notes where business_id = business_a) then raise exception 'B leyó notas de A'; end if;
  if exists (select 1 from public.customer_note_authors(business_a)) then raise exception 'B leyó autores de A'; end if;
  begin
    insert into public.customer_notes(business_id, client_id, content) values (business_a, c_one, 'Intrusión');
    raise exception 'B insertó una nota en A';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.customer_notes(business_id, client_id, content) values (business_b, c_one, 'Cliente ajeno');
    raise exception 'B insertó una nota sobre un cliente de A';
  exception when insufficient_privilege or foreign_key_violation then null;
  end;
  update public.customer_notes set content = 'Intrusión' where id = note_owner;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'B modificó una nota de A'; end if;
  delete from public.customer_notes where id = note_owner;
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'B eliminó una nota de A'; end if;
  if (select count(*) from public.customer_directory(business_b)) <> 1 then raise exception 'B no ve su propio cliente'; end if;

  -- ===== sesión anónima de Auth =====
  perform set_config('request.jwt.claims', jsonb_build_object('sub', owner_a, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  if exists (select 1 from public.customer_notes) then raise exception 'Sesión anónima leyó notas'; end if;
  begin
    insert into public.customer_notes(business_id, client_id, content) values (business_a, c_one, 'Anónima');
    raise exception 'Sesión anónima insertó una nota';
  exception when insufficient_privilege then null;
  end;

  -- ===== rol anon de la API =====
  execute 'reset role';
  execute 'set local role anon';
  perform set_config('request.jwt.claims', jsonb_build_object('role', 'anon')::text, true);
  begin
    perform public.customer_profile(business_a, c_multi);
    raise exception 'anon ejecutó customer_profile';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.customer_notes;
    raise exception 'anon leyó customer_notes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.customer_directory(business_a);
    raise exception 'anon ejecutó customer_directory';
  exception when insufficient_privilege then null;
  end;
  execute 'reset role';

  -- El contenido de las notas queda fuera del contexto de Intelligence: ninguna función de IA lo consulta.
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('vark_ai_private', 'public') and p.proname like 'ai\_%' and p.prosrc ilike '%customer_notes%') then
    raise exception 'Una función de IA lee notas privadas';
  end if;
end $test$;

select 'OK VARK Customers 360: datos, línea de tiempo, directorio, notas y aislamiento' as resultado;
rollback;
