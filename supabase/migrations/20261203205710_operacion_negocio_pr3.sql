begin;

alter table public.businesses
  add column reminder_days smallint check (reminder_days between 0 and 14);

create table public.business_invitations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  role text not null check (role in ('admin', 'staff')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  unique (business_id, email)
);
create index business_invitations_email_idx on public.business_invitations(email, expires_at);
alter table public.business_invitations enable row level security;
revoke all on public.business_invitations from public, anon, authenticated, service_role;
grant select on public.business_invitations to authenticated;
create policy business_invitations_read_owner on public.business_invitations
  for select to authenticated using (
    business_id in (select m.business_id from public.business_members m
      where m.user_id = (select auth.uid()) and m.role = 'owner')
  );

create function public.update_business_settings(p_business uuid, p_name text, p_zone text, p_reminder_days smallint)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.business_members m where m.business_id = p_business
    and m.user_id = auth.uid() and m.role in ('owner', 'admin') for share;
  if not found then raise exception using errcode = '42501', message = 'Negocio no disponible'; end if;

  update public.businesses set name = btrim(regexp_replace(p_name, '[[:space:]]+', ' ', 'g')),
    agreement_time_zone = p_zone, reminder_days = p_reminder_days
    where id = p_business;
end;
$$;

create function public.list_business_team(p_business uuid)
returns table(id uuid, name text, email text, role text)
language sql stable security definer set search_path = '' as $$
  select m.id, p.full_name, u.email::text, m.role
  from public.business_members m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.business_id = p_business and exists (
    select 1 from public.business_members owner
    where owner.business_id = p_business and owner.user_id = auth.uid() and owner.role = 'owner'
  )
  order by (m.role = 'owner') desc, m.created_at, m.id
$$;

create function public.manage_business_team(p_business uuid, p_action text, p_target uuid, p_email text, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  email_address text := lower(btrim(p_email));
begin
  perform 1 from public.business_members m where m.business_id = p_business
    and m.user_id = auth.uid() and m.role = 'owner' for share;
  if not found then raise exception using errcode = '42501', message = 'Equipo no disponible'; end if;

  -- Serializa las invitaciones y cambios del equipo, incluida la aceptación.
  perform 1 from public.businesses b where b.id = p_business for update;
  case p_action
    when 'invite' then
      if exists (
        select 1 from public.business_members m join auth.users u on u.id = m.user_id
        where m.business_id = p_business and lower(u.email) = email_address
      ) then raise exception using errcode = 'PT409', message = 'Esta cuenta ya pertenece al negocio'; end if;
      insert into public.business_invitations(business_id, email, role)
        values(p_business, email_address, p_role)
        on conflict (business_id, email) do update set role = excluded.role, expires_at = excluded.expires_at;
    when 'cancel' then
      delete from public.business_invitations i where i.business_id = p_business and i.id = p_target;
    when 'role' then
      update public.business_members m set role = p_role
        where m.business_id = p_business and m.id = p_target and m.role <> 'owner' and p_role in ('admin', 'staff');
      if not found then raise exception using errcode = '42501', message = 'Membresía no disponible'; end if;
    when 'remove' then
      delete from public.business_members m where m.business_id = p_business and m.id = p_target and m.role <> 'owner';
      if not found then raise exception using errcode = '42501', message = 'Membresía no disponible'; end if;
    else
      raise exception using errcode = '22023', message = 'Acción de equipo inválida';
  end case;
end;
$$;

create function public.list_my_business_invitations()
returns table(id uuid, business_name text, role text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, b.name, i.role, i.expires_at
  from auth.users u
  join public.business_invitations i on i.email = lower(u.email)
  join public.businesses b on b.id = i.business_id
  where u.id = auth.uid() and u.email_confirmed_at is not null and i.expires_at > now()
  order by i.expires_at, i.id
$$;

create function public.accept_business_invitation(p_invitation uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  verified_email text;
  business uuid;
  accepted_role text;
begin
  select lower(email) into verified_email from auth.users where id = actor and email_confirmed_at is not null;
  select i.business_id into business from public.business_invitations i
    where i.id = p_invitation and i.email = verified_email and i.expires_at > statement_timestamp();
  if not found then raise exception using errcode = '42501', message = 'Invitación no disponible'; end if;

  perform 1 from public.businesses b where b.id = business for update;
  delete from public.business_invitations i
    where i.id = p_invitation and i.business_id = business and i.email = verified_email and i.expires_at > clock_timestamp()
    returning i.role into accepted_role;
  if not found then raise exception using errcode = '42501', message = 'Invitación no disponible'; end if;

  insert into public.business_members(business_id, user_id, role) values(business, actor, accepted_role)
    on conflict (business_id, user_id) do nothing;
  return business;
end;
$$;

revoke all on function public.update_business_settings(uuid, text, text, smallint), public.list_business_team(uuid),
  public.manage_business_team(uuid, text, uuid, text, text), public.list_my_business_invitations(),
  public.accept_business_invitation(uuid) from public, anon, authenticated, service_role;
grant execute on function public.update_business_settings(uuid, text, text, smallint), public.list_business_team(uuid),
  public.manage_business_team(uuid, text, uuid, text, text), public.list_my_business_invitations(),
  public.accept_business_invitation(uuid) to authenticated;

-- Refleja la siguiente cuota sin cubrir. El aviso se retira al cubrir la cuota
-- o al cancelar o reprogramar el acuerdo, sin dejar borradores con importes viejos.
create view public.agreement_reminders with (security_invoker = true) as
select a.*
from public.agreement_overview a
join public.businesses b on b.id = a.business_id
where a.lifecycle = 'open' and a.next_due <=
  (statement_timestamp() at time zone b.agreement_time_zone)::date + b.reminder_days;
revoke all on public.agreement_reminders from public, anon, authenticated, service_role;
grant select on public.agreement_reminders to authenticated;

create index payment_requests_expiration_idx on public.payment_requests(expires_at, id)
  where state in ('pending', 'processing');

create function vark_verify_private.expire_requests() returns integer
language sql set search_path = '' as $$
  -- expires_at cierra el QR en la interfaz. Verify aún puede corroborar un
  -- pago hecho dentro de esa vigencia durante las siguientes 24 horas.
  with due as (
    select r.id from public.payment_requests r
    where r.state in ('pending', 'processing')
      and r.expires_at <= statement_timestamp() - interval '5 minutes'
      and (r.provider <> 'pey' or (
        r.expires_at < statement_timestamp() - interval '24 hours'
        and not exists (
          select 1 from vark_verify_private.pey_poll_leases l
          where l.request_id = r.id and l.expires_at > statement_timestamp()
        )
      ))
    order by r.expires_at, r.id limit 500 for update of r skip locked
  ), changed as (
    update public.payment_requests p set state = 'expired' from due where p.id = due.id returning p.id
  )
  select count(*)::integer from changed
$$;
revoke all on function vark_verify_private.expire_requests() from public, anon, authenticated, service_role;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('vark-expire-payment-requests', '* * * * *', 'select vark_verify_private.expire_requests()');

commit;
