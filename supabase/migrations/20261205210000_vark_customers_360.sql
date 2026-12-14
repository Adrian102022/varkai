-- VARK Customers 2.0: expediente comercial 360°.
-- Migración aditiva. No cambia tablas financieras, reglas de saldo, VARK Verify ni conciliación.
-- Reversión: ver el bloque comentado al final del archivo.
begin;

-- 1. Notas privadas por cliente ------------------------------------------------
create table public.customer_notes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  client_id uuid not null,
  author_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Las notas pertenecen a la ficha: si un owner/admin elimina un cliente sin historial financiero,
  -- sus notas internas se eliminan con él.
  foreign key (business_id, client_id) references public.customers (business_id, id) on delete cascade,
  constraint customer_notes_content_valid check (
    char_length(content) between 1 and 1000 and content ~ '[^[:space:]]'
  )
);

create index customer_notes_client_idx on public.customer_notes (business_id, client_id, created_at desc, id);
create index customer_notes_author_idx on public.customer_notes (author_id);

create trigger customer_notes_set_updated_at before update on public.customer_notes
  for each row execute function public.set_vark_updated_at();

alter table public.customer_notes enable row level security;
revoke all on public.customer_notes from public, anon, authenticated, service_role;
grant select, delete on public.customer_notes to authenticated;
grant insert (business_id, client_id, content) on public.customer_notes to authenticated;
grant update (content) on public.customer_notes to authenticated;

create policy customer_notes_select_member on public.customer_notes for select to authenticated using (
  coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  and exists (select 1 from public.business_members m
    where m.business_id = customer_notes.business_id and m.user_id = (select auth.uid()))
);

create policy customer_notes_insert_member on public.customer_notes for insert to authenticated with check (
  author_id = (select auth.uid())
  and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  and exists (select 1 from public.business_members m
    where m.business_id = customer_notes.business_id and m.user_id = (select auth.uid()))
  and exists (select 1 from public.customers c
    where c.business_id = customer_notes.business_id and c.id = customer_notes.client_id)
);

-- El autor edita o elimina sus notas. owner y admin pueden corregir cualquier nota del negocio.
create policy customer_notes_update_author_or_manager on public.customer_notes for update to authenticated
  using (
    coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
    and exists (select 1 from public.business_members m
      where m.business_id = customer_notes.business_id and m.user_id = (select auth.uid())
        and (m.role in ('owner', 'admin') or customer_notes.author_id = (select auth.uid())))
  )
  with check (
    exists (select 1 from public.business_members m
      where m.business_id = customer_notes.business_id and m.user_id = (select auth.uid())
        and (m.role in ('owner', 'admin') or customer_notes.author_id = (select auth.uid())))
  );

create policy customer_notes_delete_author_or_manager on public.customer_notes for delete to authenticated using (
  coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true'
  and exists (select 1 from public.business_members m
    where m.business_id = customer_notes.business_id and m.user_id = (select auth.uid())
      and (m.role in ('owner', 'admin') or customer_notes.author_id = (select auth.uid())))
);

-- Nombres visibles de los autores. Solo responde a miembros del mismo negocio y nunca expone correos.
create function public.customer_note_authors(p_business uuid)
returns table (user_id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select m.user_id, nullif(btrim(p.full_name), '')
  from public.business_members m
  left join public.profiles p on p.id = m.user_id
  where m.business_id = p_business
    and coalesce(auth.jwt() ->> 'is_anonymous', 'false') <> 'true'
    and exists (select 1 from public.business_members me
      where me.business_id = p_business and me.user_id = auth.uid())
$$;
revoke all on function public.customer_note_authors(uuid) from public, anon, authenticated, service_role;
grant execute on function public.customer_note_authors(uuid) to authenticated;

-- 2. Origen de cada abono en la vista existente ---------------------------------
-- Se añade una columna al final. Las columnas y reglas anteriores no cambian.
-- manual: abono capturado por el comercio. verified: evidencia aplicada de Pey.
-- simulation: evidencia aplicada por el simulador local de VARK Verify.
create or replace view public.debt_payment_history with (security_invoker = true) as
select p.id, p.business_id, p.debt_id, p.created_by, p.amount, p.payment_method,
  p.reference, p.notes, p.paid_at, p.reversal_of, (r.id is not null) as reversed,
  (p.reversal_of is null and r.id is null and e.id is null) as reversible,
  case e.provider when 'pey' then 'verified' when 'local' then 'simulation' else 'manual' end as origin
from public.debt_payments p
left join public.debt_payments r on r.business_id = p.business_id and r.debt_id = p.debt_id and r.reversal_of = p.id
left join public.payment_events e on e.business_id = p.business_id and e.id = p.id and e.outcome = 'applied';

-- 3. Búsqueda y segmentación transparentes --------------------------------------
create function public.vark_search_text(p_value text)
returns text language sql immutable parallel safe set search_path = '' as $$
  select btrim(regexp_replace(
    translate(lower(coalesce(p_value, '')), 'áàäâãéèëêíìïîóòöôõúùüûñç', 'aaaaaeeeeiiiiooooouuuunc'),
    '[[:space:]]+', ' ', 'g'))
$$;
revoke all on function public.vark_search_text(text) from public, anon, authenticated, service_role;
grant execute on function public.vark_search_text(text) to authenticated;

-- Prioridad: vencidos > saldo pendiente > nuevo (30 días) > activo (actividad comercial en 90 días) > sin pendientes.
-- Es una etiqueta de consulta. No modifica saldos, permisos ni calcula riesgo.
create function public.customer_segment(p_overdue bigint, p_pending numeric, p_created timestamptz, p_commercial timestamptz)
returns text language sql stable parallel safe set search_path = '' as $$
  select case
    when coalesce(p_overdue, 0) > 0 then 'vencidos'
    when coalesce(p_pending, 0) > 0 then 'saldo'
    when p_created >= statement_timestamp() - interval '30 days' then 'nuevo'
    when p_commercial >= statement_timestamp() - interval '90 days' then 'activo'
    else 'sin_pendientes'
  end
$$;
revoke all on function public.customer_segment(bigint, numeric, timestamptz, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.customer_segment(bigint, numeric, timestamptz, timestamptz) to authenticated;

-- 4. Directorio con saldo, estado y última actividad ----------------------------
-- SECURITY INVOKER: RLS limita cada tabla al negocio del usuario. Un negocio ajeno devuelve cero filas.
create function public.customer_directory(
  p_business uuid, p_search text default null, p_status text default null,
  p_sort text default 'nombre', p_limit integer default 24, p_offset integer default 0
) returns table (
  id uuid, name text, contact text, created_at timestamptz, updated_at timestamptz,
  pending_amount text, overdue_count bigint, open_count bigint, last_activity timestamptz,
  segment text, total_count bigint
)
language sql stable security invoker set search_path = '' as $$
  with needle as (
    select public.vark_search_text(p_search) as text,
      regexp_replace(coalesce(p_search, ''), '[^0-9]', '', 'g') as digits
  ), base as (
    select c.id, c.name, c.contact, c.created_at, c.updated_at
    from public.customers c, needle n
    where c.business_id = p_business
      and (n.text = '' or not exists (
        select 1 from unnest(string_to_array(n.text, ' ')) as token(word)
        where position(token.word in public.vark_search_text(c.name || ' ' || coalesce(c.contact, ''))) = 0
      ) or (char_length(n.digits) >= 3
        and position(n.digits in regexp_replace(coalesce(c.contact, ''), '[^0-9]', '', 'g')) > 0))
  ), debt_totals as (
    select d.client_id, sum(d.pending_amount) as pending,
      count(*) filter (where d.status = 'vencido') as overdue,
      count(*) filter (where d.pending_amount > 0) as open,
      max(d.created_at) as last_debt
    from public.debt_balances d
    where d.business_id = p_business and d.client_id in (select b.id from base b)
    group by d.client_id
  ), payment_last as (
    select d.client_id, max(p.created_at) as last_payment
    from public.debt_payments p
    join public.debts d on d.business_id = p.business_id and d.id = p.debt_id
    where p.business_id = p_business and d.client_id in (select b.id from base b)
    group by d.client_id
  ), agreement_last as (
    select d.client_id, max(h.created_at) as last_agreement
    from public.agreement_history h
    join public.debts d on d.business_id = h.business_id and d.id = h.debt_id
    where h.business_id = p_business and d.client_id in (select b.id from base b)
    group by d.client_id
  ), request_last as (
    select r.client_id, max(r.created_at) as last_request
    from public.payment_requests r
    where r.business_id = p_business and r.client_id in (select b.id from base b)
    group by r.client_id
  ), rows as (
    select b.*, coalesce(t.pending, 0) as pending, coalesce(t.overdue, 0) as overdue, coalesce(t.open, 0) as open,
      greatest(t.last_debt, p.last_payment, a.last_agreement, q.last_request) as commercial
    from base b
    left join debt_totals t on t.client_id = b.id
    left join payment_last p on p.client_id = b.id
    left join agreement_last a on a.client_id = b.id
    left join request_last q on q.client_id = b.id
  ), labelled as (
    select r.*, public.customer_segment(r.overdue, r.pending, r.created_at, r.commercial) as segment,
      greatest(r.created_at, r.updated_at, r.commercial) as activity
    from rows r
  ), filtered as (
    select l.*, count(*) over () as total
    from labelled l
    where p_status is null or p_status = ''
      or (p_status = 'vencidos' and l.overdue > 0)
      or (p_status = 'saldo' and l.pending > 0)
      or (p_status in ('nuevo', 'activo', 'sin_pendientes') and l.segment = p_status)
  )
  select f.id, f.name, f.contact, f.created_at, f.updated_at, f.pending::text, f.overdue, f.open,
    f.activity, f.segment, f.total
  from filtered f
  order by
    case when p_sort = 'saldo' then f.pending end desc nulls last,
    case when p_sort = 'actividad' then f.activity end desc nulls last,
    f.name, f.id
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0)
$$;
revoke all on function public.customer_directory(uuid, text, text, text, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.customer_directory(uuid, text, text, text, integer, integer) to authenticated;

-- 5. Resumen 360° -------------------------------------------------------------
-- Todos los importes salen de debt_balances, debt_payment_history, agreement_overview y payment_requests.
-- Devuelve NULL si el cliente no es visible para la sesión, nunca ceros inventados.
create function public.customer_profile(p_business uuid, p_client uuid)
returns jsonb
language sql stable security invoker set search_path = '' as $$
  with customer as (
    select c.id, c.created_at, c.updated_at from public.customers c
    where c.business_id = p_business and c.id = p_client
  ), debts as (
    select count(*) as total,
      count(*) filter (where d.pending_amount > 0) as open,
      count(*) filter (where d.status = 'vencido') as overdue,
      count(*) filter (where d.pending_amount > 0 and d.total_paid > 0) as partial,
      count(*) filter (where d.status = 'pagado') as settled,
      coalesce(sum(d.original_amount), 0) as original,
      coalesce(sum(d.total_paid), 0) as paid,
      coalesce(sum(d.pending_amount), 0) as pending,
      coalesce(sum(d.pending_amount) filter (where d.status = 'vencido'), 0) as overdue_amount,
      min(d.due_date) filter (where d.pending_amount > 0 and d.status <> 'vencido') as next_due,
      max(d.created_at) as last_debt
    from public.debt_balances d
    where d.business_id = p_business and d.client_id = p_client
  ), payments as (
    select coalesce(sum(h.amount) filter (where h.origin = 'manual'), 0) as manual,
      coalesce(sum(h.amount) filter (where h.origin = 'verified'), 0) as verified,
      coalesce(sum(h.amount) filter (where h.origin = 'simulation'), 0) as simulated,
      count(*) filter (where h.reversal_of is null and not h.reversed) as applied,
      count(*) filter (where h.reversal_of is not null) as reversals,
      max(h.paid_at) filter (where h.reversal_of is null and not h.reversed) as last_payment,
      max(h.paid_at) as last_movement
    from public.debt_payment_history h
    join public.debts d on d.business_id = h.business_id and d.id = h.debt_id
    where h.business_id = p_business and d.client_id = p_client
  ), agreements as (
    select count(*) filter (where a.lifecycle = 'open') as active,
      count(*) filter (where a.status = 'overdue') as overdue,
      count(*) filter (where a.lifecycle = 'fulfilled') as fulfilled,
      count(*) as total,
      min(a.next_due) filter (where a.lifecycle = 'open') as next_due
    from public.agreement_overview a
    where a.business_id = p_business and a.client_id = p_client
  ), agreement_last as (
    select max(h.created_at) as last_agreement
    from public.agreement_history h
    join public.debts d on d.business_id = h.business_id and d.id = h.debt_id
    where h.business_id = p_business and d.client_id = p_client
  ), requests as (
    select count(*) filter (where r.state in ('pending', 'processing') and r.expires_at > now()) as open,
      coalesce(sum(r.amount) filter (where r.state in ('pending', 'processing') and r.expires_at > now()), 0) as open_amount,
      max(r.created_at) as last_request
    from public.payment_requests r
    where r.business_id = p_business and r.client_id = p_client
  ), activity as (
    select greatest(d.last_debt, p.last_movement, l.last_agreement, r.last_request) as commercial
    from debts d, payments p, agreement_last l, requests r
  )
  select jsonb_build_object(
    'created_at', c.created_at,
    'updated_at', c.updated_at,
    'segment', public.customer_segment(d.overdue, d.pending, c.created_at, x.commercial),
    'last_activity', greatest(c.created_at, c.updated_at, x.commercial),
    'last_commercial_activity', x.commercial,
    'debts', jsonb_build_object(
      'total', d.total, 'open', d.open, 'overdue', d.overdue, 'partial', d.partial, 'settled', d.settled,
      'original', d.original::text, 'paid', d.paid::text, 'pending', d.pending::text,
      'overdue_amount', d.overdue_amount::text, 'next_due', d.next_due),
    'payments', jsonb_build_object(
      'manual', p.manual::text, 'verified', p.verified::text, 'simulated', p.simulated::text,
      'applied', p.applied, 'reversals', p.reversals, 'last_payment', p.last_payment),
    'agreements', jsonb_build_object(
      'active', a.active, 'overdue', a.overdue, 'fulfilled', a.fulfilled, 'total', a.total, 'next_due', a.next_due),
    'requests', jsonb_build_object('open', r.open, 'open_amount', r.open_amount::text)
  )
  from customer c, debts d, payments p, agreements a, requests r, activity x
$$;
revoke all on function public.customer_profile(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.customer_profile(uuid, uuid) to authenticated;

-- 6. Línea de tiempo comercial ----------------------------------------------------
-- Une registros existentes. Cada rama se limita antes de combinarse y usa un cursor
-- (occurred_at, event_key) para cargar historial anterior sin leer todo de golpe.
-- Deduplicación: un abono aparece una sola vez (debt_payments). La evidencia de Verify
-- comparte el id del abono y las asignaciones a acuerdos ('payment', 'reversal') no se repiten.
create function public.customer_timeline(
  p_business uuid, p_client uuid, p_before timestamptz default null, p_before_key text default null,
  p_limit integer default 20
) returns table (
  occurred_at timestamptz, event_key text, kind text, debt_id uuid, agreement_id uuid, request_id uuid,
  amount text, status text, origin text, concept text, detail text, actor uuid
)
language sql stable security invoker set search_path = '' as $$
  with params as (
    select least(greatest(coalesce(p_limit, 20), 1), 100) as lim
  ), customer as (
    select c.id, c.created_at, c.updated_at from public.customers c
    where c.business_id = p_business and c.id = p_client
  ), client_debts as (
    select d.id, d.concept, d.status, d.original_amount, d.created_at, d.created_by, d.pending_amount
    from public.debt_balances d
    where d.business_id = p_business and d.client_id = p_client
  ), events as (
    (select c.created_at, 'customer:' || c.id::text, 'customer_created', null::uuid, null::uuid, null::uuid,
        null::text, null::text, null::text, null::text, null::text, null::uuid
      from customer c
      where p_before is null or (c.created_at, 'customer:' || c.id::text) < (p_before, p_before_key))
    union all
    (select c.updated_at, 'customer-update:' || c.id::text, 'customer_updated', null, null, null,
        null, null, null, null, null, null
      from customer c
      where c.updated_at > c.created_at + interval '1 second'
        and (p_before is null or (c.updated_at, 'customer-update:' || c.id::text) < (p_before, p_before_key)))
    union all
    (select d.created_at, 'debt:' || d.id::text, 'debt_created', d.id, null, null,
        d.original_amount::text, d.status,
        case when o.id is not null then 'checkout' else 'register' end, d.concept, null, d.created_by
      from client_debts d
      left join public.checkout_operations o on o.business_id = p_business and o.debt_id = d.id
      where p_before is null or (d.created_at, 'debt:' || d.id::text) < (p_before, p_before_key)
      order by 1 desc, 2 desc limit (select lim from params))
    union all
    (select h.paid_at, 'payment:' || h.id::text,
        case when h.reversal_of is null then 'payment' else 'payment_reversal' end,
        d.id, null, null, h.amount::text,
        case when h.reversal_of is not null then 'reversal' when h.reversed then 'reversed' else 'applied' end,
        h.origin, d.concept,
        case when h.reversal_of is not null then h.notes else h.payment_method end, h.created_by
      from client_debts d
      join public.debt_payment_history h on h.business_id = p_business and h.debt_id = d.id
      where p_before is null or (h.paid_at, 'payment:' || h.id::text) < (p_before, p_before_key)
      order by 1 desc, 2 desc limit (select lim from params))
    union all
    (select last.paid_at, 'settled:' || d.id::text, 'debt_settled', d.id, null, null,
        d.original_amount::text, 'pagado', null, d.concept, null, null
      from client_debts d
      cross join lateral (
        select p.paid_at from public.debt_payments p
        where p.business_id = p_business and p.debt_id = d.id
        order by p.created_at desc, p.id desc limit 1
      ) last
      where d.status = 'pagado'
        and (p_before is null or (last.paid_at, 'settled:' || d.id::text) < (p_before, p_before_key))
      order by 1 desc, 2 desc limit (select lim from params))
    union all
    (select r.created_at, 'request:' || r.id::text, 'payment_request', r.debt_id, null, r.id,
        r.amount::text, r.state,
        case r.provider when 'pey' then 'codi' else 'simulation' end, d.concept, null, null
      from public.payment_requests r
      left join client_debts d on d.id = r.debt_id
      where r.business_id = p_business and r.client_id = p_client
        and (p_before is null or (r.created_at, 'request:' || r.id::text) < (p_before, p_before_key))
      order by 1 desc, 2 desc limit (select lim from params))
    union all
    (select h.created_at, 'agreement:' || h.id::text, 'agreement_' || h.event, d.id, h.agreement_id, null,
        case when h.event = 'created' then h.detail ->> 'committed' end,
        a.lifecycle, a.kind, d.concept, null, h.actor
      from client_debts d
      join public.payment_agreements a on a.business_id = p_business and a.debt_id = d.id
      join public.agreement_history h on h.business_id = p_business and h.agreement_id = a.id
      where h.event in ('created', 'rescheduled', 'cancelled', 'fulfilled')
        and (p_before is null or (h.created_at, 'agreement:' || h.id::text) < (p_before, p_before_key))
      order by 1 desc, 2 desc limit (select lim from params))
  )
  select e.* from events e
  order by 1 desc, 2 desc
  limit (select lim from params)
$$;
revoke all on function public.customer_timeline(uuid, uuid, timestamptz, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.customer_timeline(uuid, uuid, timestamptz, text, integer) to authenticated;

commit;

-- Reversión manual (solo en entornos locales, sin datos de notas que conservar):
-- begin;
-- drop function public.customer_timeline(uuid, uuid, timestamptz, text, integer);
-- drop function public.customer_profile(uuid, uuid);
-- drop function public.customer_directory(uuid, text, text, text, integer, integer);
-- drop function public.customer_segment(bigint, numeric, timestamptz, timestamptz);
-- drop function public.vark_search_text(text);
-- drop function public.customer_note_authors(uuid);
-- drop table public.customer_notes;
-- create or replace view no puede quitar columnas: recrear debt_payment_history sin "origin"
-- requiere drop view + create view con la definición de 20261203205713_reversion_abonos_pr3.sql y sus grants.
-- commit;
