-- Prompt 019 · Emisor real de QR CoDi con Pey.
-- Conserva el motor de VARK Verify: la conciliación sigue en vark_verify_private.match_event().
begin;

-- Una cuenta receptora pertenece a un solo negocio. Solo un negocio puede tener cobros reales activos durante el piloto.
create table public.payment_receiving_accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  provider text not null default 'pey' check (provider = 'pey'),
  api_key_id text not null check (api_key_id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  bank_account_id text not null check (bank_account_id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  codi_status text not null check (codi_status in ('PENDING','PROCESSING','ACTIVE','ERROR')),
  live_enabled boolean not null default false,
  authorized_by uuid not null references auth.users(id),
  authorized_at timestamptz not null default now(),
  verified_at timestamptz not null default now(),
  unique (business_id, provider),
  unique (provider, bank_account_id),
  check (not live_enabled or codi_status = 'ACTIVE')
);
create unique index payment_receiving_accounts_single_live on public.payment_receiving_accounts(provider) where live_enabled;
create index payment_receiving_accounts_author on public.payment_receiving_accounts(authorized_by);

-- Evidencia de cada llamada de creación al proveedor. Una solicitud admite a lo sumo una llamada.
create table public.pey_qr_attempts (
  request_id uuid primary key,
  business_id uuid not null,
  num_ref text not null unique check (num_ref ~ '^[0-9]{7}$'),
  api_key_id text not null,
  bank_account_id text not null,
  concept text not null check (char_length(concept) between 1 and 40),
  expiration_seconds integer not null check (expiration_seconds between 360 and 3600),
  status text not null default 'started' check (status in ('started','created','failed','ambiguous')),
  codi_qr_id text unique check (codi_qr_id is null or char_length(codi_qr_id) between 1 and 64),
  qr_string text check (qr_string is null or char_length(qr_string) between 1 and 4096),
  qr_image text check (qr_image is null or (char_length(qr_image) <= 400000 and qr_image ~ '^[A-Za-z0-9+/=]+$')),
  http_status integer check (http_status is null or http_status between 100 and 599),
  error_type text check (error_type is null or char_length(error_type) between 1 and 64),
  provider_request_id text check (provider_request_id is null or char_length(provider_request_id) <= 200),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (business_id, request_id) references public.payment_requests(business_id, id),
  check ((status = 'created') = (codi_qr_id is not null and qr_string is not null)),
  check ((status = 'started') = (finished_at is null))
);
create index pey_qr_attempts_business on public.pey_qr_attempts(business_id, request_id);

alter table public.payment_receiving_accounts enable row level security;
alter table public.pey_qr_attempts enable row level security;
revoke all on public.payment_receiving_accounts, public.pey_qr_attempts from public, anon, authenticated, service_role;
-- Las credenciales e identificadores bancarios se quedan en el backend.
grant select on public.payment_receiving_accounts, public.pey_qr_attempts to service_role;
grant select (request_id, business_id, concept, expiration_seconds, status, qr_string, qr_image, started_at, finished_at)
  on public.pey_qr_attempts to authenticated;
create policy pey_attempt_read on public.pey_qr_attempts for select to authenticated using (
  business_id in (select m.business_id from public.business_members m where m.user_id = (select auth.uid())));

create sequence vark_verify_private.pey_num_ref as integer minvalue 1000000 maxvalue 9999999 start 1000000 no cycle;
revoke all on sequence vark_verify_private.pey_num_ref from public, anon, authenticated, service_role;

-- Vinculación manual por el propietario. No registra cuentas en Pey: solo asocia una cuenta ya verificada.
create function vark_verify_private.authorize_pey_account(p_business uuid, p_actor uuid, p_api_key text,
  p_bank_account text, p_codi_status text, p_live boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  perform 1 from public.business_members where business_id = p_business and user_id = p_actor and role = 'owner' for share;
  if not found then raise exception using errcode = '42501', message = 'Owner required'; end if;
  if exists (select 1 from public.payment_receiving_accounts
    where provider = 'pey' and bank_account_id = p_bank_account and business_id <> p_business) then
    raise exception using errcode = 'PT409', message = 'Bank account already linked';
  end if;
  insert into public.payment_receiving_accounts(business_id, api_key_id, bank_account_id, codi_status, live_enabled, authorized_by)
    values (p_business, p_api_key, p_bank_account, p_codi_status, coalesce(p_live, false), p_actor)
  on conflict (business_id, provider) do update set api_key_id = excluded.api_key_id,
    bank_account_id = excluded.bank_account_id, codi_status = excluded.codi_status, live_enabled = excluded.live_enabled,
    authorized_by = excluded.authorized_by, authorized_at = now(), verified_at = now()
  returning id into result;
  return result;
end;
$$;

-- Reserva la solicitud y la llamada al proveedor antes de contactarlo.
-- claimed=true solo para la llamada que debe contactar a Pey; los reintentos devuelven el estado guardado.
create function vark_verify_private.begin_pey_qr(p_business uuid, p_actor uuid, p_key uuid, p_items jsonb, p_client uuid,
  p_debt uuid, p_debt_amount numeric, p_notes text, p_api_key text, p_bank_account text, p_concept text,
  p_expiration integer, p_max_amount numeric)
returns table(request_id uuid, claimed boolean, status text, num_ref text, amount text, concept text, expiration_seconds integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  account public.payment_receiving_accounts%rowtype;
  prior public.payment_requests%rowtype;
  attempt public.pey_qr_attempts%rowtype;
  reference text;
  created uuid;
  total numeric;
begin
  if p_key is null or p_expiration is null or p_expiration not between 360 and 3600
    or coalesce(char_length(p_concept), 0) not between 1 and 40 or p_max_amount is null or p_max_amount <= 0 then
    raise exception using errcode = '22023', message = 'Invalid provider request';
  end if;
  select * into account from public.payment_receiving_accounts a
    where a.business_id = p_business and a.provider = 'pey' for share;
  if not found or not account.live_enabled or account.codi_status <> 'ACTIVE'
    or account.api_key_id is distinct from p_api_key or account.bank_account_id is distinct from p_bank_account then
    raise exception using errcode = '42501', message = 'Receiving account unavailable';
  end if;

  -- Mismo candado que make_request(): serializa reintentos con la misma clave.
  perform pg_advisory_xact_lock(hashtextextended('verify:' || p_business::text || ':' || p_key::text, 0));
  select * into prior from public.payment_requests r where r.business_id = p_business and r.request_key = p_key;
  if found then
    select * into attempt from public.pey_qr_attempts t where t.request_id = prior.id;
    if prior.provider <> 'pey' or not found then
      raise exception using errcode = 'PT409', message = 'Request key already used';
    end if;
    -- Comprueba autoría y contenido con la huella original.
    perform vark_verify_private.make_request(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount, p_notes,
      'pey', prior.reference, prior.provider_key, 'awaiting:' || prior.reference, prior.recipient, prior.expires_at);
    return query select prior.id, false, attempt.status, attempt.num_ref, prior.amount::text, attempt.concept, attempt.expiration_seconds;
    return;
  end if;

  reference := nextval('vark_verify_private.pey_num_ref')::text;
  -- El vencimiento interno cubre la latencia de creación; un pago posterior queda en revisión.
  created := vark_verify_private.make_request(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount, p_notes,
    'pey', reference, account.api_key_id, 'awaiting:' || reference, account.bank_account_id,
    now() + make_interval(secs => p_expiration + 60));
  select r.amount into total from public.payment_requests r where r.id = created;
  if total > p_max_amount then
    raise exception using errcode = 'PT422', message = 'Amount above pilot limit';
  end if;
  insert into public.pey_qr_attempts(request_id, business_id, num_ref, api_key_id, bank_account_id, concept, expiration_seconds)
    values (created, p_business, reference, account.api_key_id, account.bank_account_id, p_concept, p_expiration);
  return query select created, true, 'started'::text, reference, total::text, p_concept, p_expiration;
end;
$$;

-- Guarda el resultado de la única llamada. No sobrescribe un resultado anterior.
create function vark_verify_private.finish_pey_qr(p_request uuid, p_status text, p_codi_qr_id text, p_qr_string text,
  p_qr_image text, p_http_status integer, p_error_type text, p_provider_request text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  attempt public.pey_qr_attempts%rowtype;
  req public.payment_requests%rowtype;
begin
  if p_status is null or p_status not in ('created','failed','ambiguous') then
    raise exception using errcode = '22023', message = 'Invalid attempt status';
  end if;
  select * into attempt from public.pey_qr_attempts where request_id = p_request for update;
  if not found then raise exception using errcode = '42501', message = 'Attempt unavailable'; end if;
  if attempt.status <> 'started' then return attempt.status; end if;
  select * into req from public.payment_requests where id = p_request for update;

  if p_status = 'created' then
    begin
      update public.pey_qr_attempts set status = 'created', codi_qr_id = p_codi_qr_id, qr_string = p_qr_string,
        qr_image = p_qr_image, http_status = p_http_status, provider_request_id = p_provider_request, finished_at = now()
        where request_id = p_request;
      update public.payment_requests set external_request = p_codi_qr_id
        where id = p_request and external_request = 'awaiting:' || attempt.num_ref;
      if not found then raise exception using errcode = 'PT409', message = 'Request identity changed'; end if;
      return 'created';
    exception when unique_violation or check_violation or sqlstate 'PT409' then
      -- Respuesta inutilizable o identificador repetido: conserva la evidencia y envía a revisión.
      p_status := 'ambiguous';
      p_error_type := 'invalid_provider_identity';
    end;
  end if;

  update public.pey_qr_attempts set status = p_status, http_status = p_http_status,
    error_type = left(p_error_type, 64), provider_request_id = left(p_provider_request, 200), finished_at = now()
    where request_id = p_request;
  if req.state in ('pending','processing') then
    update public.payment_requests set state = case p_status when 'failed' then 'failed' else 'review' end where id = p_request;
  end if;
  return p_status;
end;
$$;

create function public.authorize_pey_account(p_business uuid, p_actor uuid, p_api_key text, p_bank_account text,
  p_codi_status text, p_live boolean) returns uuid
language sql set search_path = '' as $$
  select vark_verify_private.authorize_pey_account(p_business, p_actor, p_api_key, p_bank_account, p_codi_status, p_live);
$$;
create function public.begin_pey_qr(p_business uuid, p_actor uuid, p_key uuid, p_items jsonb, p_client uuid,
  p_debt uuid, p_debt_amount numeric, p_notes text, p_api_key text, p_bank_account text, p_concept text,
  p_expiration integer, p_max_amount numeric)
returns table(request_id uuid, claimed boolean, status text, num_ref text, amount text, concept text, expiration_seconds integer)
language sql set search_path = '' as $$
  select * from vark_verify_private.begin_pey_qr(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount,
    p_notes, p_api_key, p_bank_account, p_concept, p_expiration, p_max_amount);
$$;
create function public.finish_pey_qr(p_request uuid, p_status text, p_codi_qr_id text, p_qr_string text,
  p_qr_image text, p_http_status integer, p_error_type text, p_provider_request text) returns text
language sql set search_path = '' as $$
  select vark_verify_private.finish_pey_qr(p_request, p_status, p_codi_qr_id, p_qr_string, p_qr_image, p_http_status,
    p_error_type, p_provider_request);
$$;

revoke execute on function vark_verify_private.authorize_pey_account(uuid,uuid,text,text,text,boolean),
  vark_verify_private.begin_pey_qr(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,integer,numeric),
  vark_verify_private.finish_pey_qr(uuid,text,text,text,text,integer,text,text),
  public.authorize_pey_account(uuid,uuid,text,text,text,boolean),
  public.begin_pey_qr(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,integer,numeric),
  public.finish_pey_qr(uuid,text,text,text,text,integer,text,text)
  from public, anon, authenticated, service_role;
grant usage on sequence vark_verify_private.pey_num_ref to service_role;
grant execute on function vark_verify_private.authorize_pey_account(uuid,uuid,text,text,text,boolean),
  vark_verify_private.begin_pey_qr(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,integer,numeric),
  vark_verify_private.finish_pey_qr(uuid,text,text,text,text,integer,text,text),
  public.authorize_pey_account(uuid,uuid,text,text,text,boolean),
  public.begin_pey_qr(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,integer,numeric),
  public.finish_pey_qr(uuid,text,text,text,text,integer,text,text)
  to service_role;
commit;
