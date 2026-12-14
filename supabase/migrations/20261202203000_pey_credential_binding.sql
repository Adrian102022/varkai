-- El UUID identifica una autorización interna. El ID de Pey solo se toma de eventos auténticos.
begin;

alter table public.payment_receiving_accounts
  alter column api_key_id drop not null,
  add column credential_binding_id uuid unique,
  add column credential_fingerprint text,
  drop constraint pey_receiving_account_coordinates,
  add constraint pey_receiving_account_coordinates check (
    ((api_key_id is not null and credential_binding_id is null and credential_fingerprint is null)
      or (api_key_id is null and credential_binding_id is not null
        and coalesce(credential_fingerprint, '') ~ '^[0-9a-f]{64}$'))
    and (
      (receiving_mode = 'explicit' and bank_account_id is not null and codi_status is not null
        and default_binding_id is null and api_key_fingerprint is null)
      or (receiving_mode = 'api_key_default' and bank_account_id is null and codi_status is null
        and default_binding_id is not null
        and ((api_key_id is not null and coalesce(api_key_fingerprint, '') ~ '^[0-9a-f]{64}$')
          or (api_key_id is null and default_binding_id = credential_binding_id and api_key_fingerprint is null)))
    )
  );

create unique index pey_credentials_single_business
  on public.payment_receiving_accounts (provider, credential_fingerprint)
  where credential_binding_id is not null;

alter table public.pey_qr_attempts
  alter column api_key_id drop not null,
  add column credential_binding_id uuid,
  add constraint pey_qr_credential_identity check ((api_key_id is null) = (credential_binding_id is not null));
grant select (webhook_id, transaction_id) on public.pey_webhook_events to service_role;

create function public.authorize_pey_credentials(p_business uuid, p_actor uuid, p_mode text, p_bank_account text,
  p_codi_status text, p_fingerprint text, p_confirmed_in_portal boolean, p_live boolean) returns uuid
language plpgsql security invoker set search_path = '' as $$
  begin
    return vark_verify_private.authorize_pey_credentials(p_business, p_actor, p_mode, p_bank_account,
      p_codi_status, p_fingerprint, p_confirmed_in_portal, p_live);
  end;
$$;

create function vark_verify_private.authorize_pey_credentials(p_business uuid, p_actor uuid, p_mode text, p_bank_account text,
  p_codi_status text, p_fingerprint text, p_confirmed_in_portal boolean, p_live boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  binding uuid := gen_random_uuid();
begin
  perform 1 from public.business_members where business_id = p_business and user_id = p_actor and role = 'owner' for share;
  if not found then raise exception using errcode = '42501', message = 'Owner required'; end if;
  if p_confirmed_in_portal is distinct from true or coalesce(p_fingerprint, '') !~ '^[0-9a-f]{64}$'
    or ((p_mode = 'api_key_default' and p_bank_account is null and p_codi_status is null)
      or (p_mode = 'explicit' and p_bank_account is not null and p_codi_status = 'ACTIVE')) is not true then
    raise exception using errcode = '22023', message = 'Verified receiving credentials required';
  end if;
  -- El destino predeterminado puede cambiar en el portal con las mismas credenciales.
  insert into public.payment_receiving_accounts(business_id, api_key_id, bank_account_id, codi_status, live_enabled,
    authorized_by, receiving_mode, default_binding_id, credential_binding_id, credential_fingerprint)
    values(p_business, null, p_bank_account, p_codi_status, coalesce(p_live, false), p_actor, p_mode,
      case when p_mode = 'api_key_default' then binding end, binding, p_fingerprint)
  on conflict(business_id, provider) do update set api_key_id = null, bank_account_id = excluded.bank_account_id,
    codi_status = excluded.codi_status, live_enabled = excluded.live_enabled, authorized_by = excluded.authorized_by,
    authorized_at = now(), verified_at = now(), receiving_mode = excluded.receiving_mode,
    default_binding_id = excluded.default_binding_id, api_key_fingerprint = null,
    credential_binding_id = excluded.credential_binding_id, credential_fingerprint = excluded.credential_fingerprint;
  return binding;
end;
$$;

create function vark_verify_private.begin_pey_qr_with_credentials(p_business uuid, p_actor uuid, p_key uuid, p_items jsonb, p_client uuid,
  p_debt uuid, p_debt_amount numeric, p_notes text, p_bank_account text, p_concept text,
  p_expiration integer, p_max_amount numeric, p_mode text, p_fingerprint text)
returns table(request_id uuid, claimed boolean, status text, num_ref text, amount text, concept text, expiration_seconds integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  account public.payment_receiving_accounts%rowtype;
  prior public.payment_requests%rowtype;
  attempt public.pey_qr_attempts%rowtype;
  reference text;
  recipient text;
  created uuid;
  total numeric;
  binding_key text;
begin
  if p_key is null or p_expiration is distinct from 360
    or coalesce(char_length(p_concept), 0) not between 1 and 40 or p_max_amount is distinct from 0.01 then
    raise exception using errcode = '22023', message = 'Invalid provider request';
  end if;
  select * into account from public.payment_receiving_accounts a
    where a.business_id = p_business and a.provider = 'pey' for share;
  if not found or not account.live_enabled or account.receiving_mode is distinct from p_mode
    or (p_mode = 'explicit' and account.codi_status is distinct from 'ACTIVE')
    or account.credential_binding_id is null or account.credential_fingerprint is distinct from p_fingerprint
    or account.bank_account_id is distinct from p_bank_account then
    raise exception using errcode = '42501', message = 'Receiving account unavailable';
  end if;

  binding_key := 'pey-binding:' || account.credential_binding_id::text;

  -- Mismo candado que make_request(): serializa reintentos con la misma clave.
  perform pg_advisory_xact_lock(hashtextextended('verify:' || p_business::text || ':' || p_key::text, 0));
  select * into prior from public.payment_requests r where r.business_id = p_business and r.request_key = p_key;
  if found then
    select * into attempt from public.pey_qr_attempts t where t.request_id = prior.id;
    if prior.provider <> 'pey' or not found
      or attempt.receiving_mode is distinct from account.receiving_mode
      or attempt.default_binding_id is distinct from account.default_binding_id
      or attempt.api_key_id is not null or prior.provider_key is distinct from binding_key
      or attempt.bank_account_id is distinct from account.bank_account_id
      or attempt.concept is distinct from p_concept or attempt.expiration_seconds is distinct from p_expiration then
      raise exception using errcode = 'PT409', message = 'Request key already used';
    end if;
    -- Comprueba autoría y contenido con la huella original.
    perform vark_verify_private.make_request(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount, p_notes,
      'pey', prior.reference, prior.provider_key, 'awaiting:' || prior.reference, prior.recipient, prior.expires_at);
    return query select prior.id, false, attempt.status, attempt.num_ref, prior.amount::text, attempt.concept, attempt.expiration_seconds;
    return;
  end if;

  -- Referencia interna que nunca se envía como bankAccountId.
  recipient := case p_mode when 'api_key_default' then 'pey-default:' || account.default_binding_id::text
    else account.bank_account_id end;
  reference := nextval('vark_verify_private.pey_num_ref')::text;
  -- El vencimiento interno cubre la latencia de creación; un pago posterior queda en revisión.
  created := vark_verify_private.make_request(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount, p_notes,
    'pey', reference, binding_key, 'awaiting:' || reference, recipient,
    now() + make_interval(secs => p_expiration + 60));
  select r.amount into total from public.payment_requests r where r.id = created;
  if total > p_max_amount then
    raise exception using errcode = 'PT422', message = 'Amount above pilot limit';
  end if;
  insert into public.pey_qr_attempts(request_id, business_id, num_ref, api_key_id, bank_account_id, concept,
    expiration_seconds, receiving_mode, default_binding_id, credential_binding_id)
    values (created, p_business, reference, null, account.bank_account_id, p_concept,
      p_expiration, account.receiving_mode, account.default_binding_id, account.credential_binding_id);
  return query select created, true, 'started'::text, reference, total::text, p_concept, p_expiration;
end;
$$;

create function public.begin_pey_qr_with_credentials(p_business uuid, p_actor uuid, p_key uuid, p_items jsonb, p_client uuid,
  p_debt uuid, p_debt_amount numeric, p_notes text, p_bank_account text, p_concept text,
  p_expiration integer, p_max_amount numeric, p_mode text, p_fingerprint text)
returns table(request_id uuid, claimed boolean, status text, num_ref text, amount text, concept text, expiration_seconds integer)
language sql set search_path = '' as $$
  select * from vark_verify_private.begin_pey_qr_with_credentials(p_business,p_actor,p_key,p_items,p_client,
    p_debt,p_debt_amount,p_notes,p_bank_account,p_concept,p_expiration,p_max_amount,p_mode,p_fingerprint);
$$;

create function vark_verify_private.match_event(p_provider text,p_delivery text,p_transaction text,p_reference text,
  p_key text,p_external text,p_recipient text,p_amount numeric,p_currency text,p_paid timestamptz,p_concept text,
  p_binding uuid,p_signed_key text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  req public.payment_requests%rowtype;
  attempt public.pey_qr_attempts%rowtype;
  current_binding uuid;
  active_credential_binding uuid;
  problem text;
  evidence uuid;
  original numeric;
begin
  select * into req from public.payment_requests
    where provider=p_provider and reference=p_reference and provider_key=p_key for update;
  if req.id is not null and p_provider = 'pey' then
    select * into attempt from public.pey_qr_attempts where request_id = req.id and business_id = req.business_id;
    if attempt.request_id is not null and attempt.api_key_id is null then
      select credential_binding_id, default_binding_id into active_credential_binding, current_binding
        from public.payment_receiving_accounts
        where business_id = req.business_id and provider = 'pey'
          and credential_binding_id = p_binding and receiving_mode = attempt.receiving_mode
          and bank_account_id is not distinct from attempt.bank_account_id for share;
    elsif attempt.receiving_mode = 'api_key_default' then
      select default_binding_id into current_binding from public.payment_receiving_accounts
        where business_id = req.business_id and provider = 'pey' and api_key_id = p_key
          and receiving_mode = 'api_key_default' for share;
    end if;
  end if;

  if req.id is null then problem:='unknown_reference';
  elsif attempt.request_id is not null and attempt.api_key_id is null and
    (p_binding is null or attempt.credential_binding_id is distinct from p_binding
      or active_credential_binding is distinct from p_binding
      or attempt.status <> 'created' or attempt.codi_qr_id is distinct from p_external) then problem:='request_identity';
  elsif req.state='confirmed' then problem:='already_confirmed';
  elsif req.state not in ('pending','processing') then problem:='request_not_open';
  elsif p_external is distinct from req.external_request then problem:='request_identity';
  elsif attempt.receiving_mode = 'api_key_default' and
    (p_recipient is not null or current_binding is distinct from attempt.default_binding_id
      or req.recipient is distinct from ('pey-default:' || attempt.default_binding_id::text)) then problem:='recipient';
  elsif attempt.receiving_mode = 'api_key_default' and
    (attempt.status <> 'created' or attempt.codi_qr_id is distinct from p_external) then problem:='request_identity';
  elsif attempt.receiving_mode is distinct from 'api_key_default' and p_recipient is distinct from req.recipient then problem:='recipient';
  elsif attempt.request_id is not null and (attempt.api_key_id is null or attempt.receiving_mode = 'api_key_default' or p_concept is not null)
    and p_concept is distinct from attempt.concept then problem:='concept';
  elsif p_currency is distinct from req.currency then problem:='currency';
  elsif p_amount is distinct from req.amount then problem:='amount';
  -- Provider dates are second-granular.
  elsif p_paid<date_trunc('second',req.created_at) or p_paid>=req.expires_at or p_paid>now()+interval '1 minute'
    then problem:='payment_time';
  end if;

  if problem is null and req.debt_id is not null then
    -- Same debt lock and row update as register_debt_payment().
    select original_amount into original from public.debts where business_id=req.business_id and id=req.debt_id for update;
    if req.debt_amount>original-coalesce((select sum(amount) from public.debt_payments
      where business_id=req.business_id and debt_id=req.debt_id),0) then problem:='balance_changed'; end if;
  end if;

  insert into public.payment_events(business_id,request_id,provider,delivery_id,transaction_id,reference,
    provider_key,external_request,recipient,amount,currency,paid_at,outcome,reason)
    values(req.business_id,req.id,p_provider,p_delivery,p_transaction,p_reference,coalesce(p_signed_key,p_key),p_external,p_recipient,
      p_amount,p_currency,p_paid,case when problem is null then 'applied' else 'review' end,problem)
    on conflict do nothing returning id into evidence;
  if evidence is null then return 'duplicate'; end if;

  if problem is not null then
    if req.id is not null and req.state not in ('confirmed','review') then
      update public.payment_requests set state='review' where id=req.id;
    end if;
    return 'review';
  end if;

  if req.operation_id is not null then
    insert into public.checkout_payments(business_id,operation_id,amount,verification,paid_at,verify_provider)
      values(req.business_id,req.operation_id,req.sale_amount,'verified',p_paid,p_provider);
  end if;
  if req.debt_id is not null then
    insert into public.debt_payments(id,business_id,debt_id,created_by,amount,payment_method,reference,notes,paid_at)
      values(evidence,req.business_id,req.debt_id,req.created_by,req.debt_amount,'otro',req.reference,
        case p_provider when 'local' then 'VARK Verify · Simulación local' else 'VARK Verify · CoDi' end,p_paid);
    update public.debts set updated_at=statement_timestamp() where business_id=req.business_id and id=req.debt_id;
  end if;
  update public.payment_requests set state='confirmed',confirmed_at=p_paid where id=req.id;
  return 'confirmed';
end;
$$;


-- El camino histórico sigue cotejando el apiKeyId original de cada solicitud.
create or replace function vark_verify_private.match_event(p_provider text,p_delivery text,p_transaction text,p_reference text,
  p_key text,p_external text,p_recipient text,p_amount numeric,p_currency text,p_paid timestamptz,p_concept text) returns text
language sql security definer set search_path = '' as $$
  select vark_verify_private.match_event(p_provider,p_delivery,p_transaction,p_reference,
    p_key,p_external,p_recipient,p_amount,p_currency,p_paid,p_concept,null,null);
$$;

-- Solo el receptor, después de la firma y de verificar el pago con Bearer, llama esta RPC.
create function vark_verify_private.ingest_verified_pey_qr(p_delivery text,p_transaction text,p_amount numeric,p_paid timestamptz,
  p_reference text,p_signed_key text,p_external text,p_recipient text,p_concept text,p_binding uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if p_binding is null or coalesce(p_signed_key, '') !~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$' then
    raise exception using errcode = '22023', message = 'Missing verified QR identity';
  end if;
  insert into public.pey_webhook_events(webhook_id,transaction_id,event_type,amount,paid_at,bank_reference)
    values(p_delivery,p_transaction,'codi.qr.payment_received',p_amount,p_paid,p_reference) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  perform vark_verify_private.match_event('pey',p_delivery,p_transaction,p_reference,
    'pey-binding:' || p_binding::text,p_external,p_recipient,p_amount,'MXN',p_paid,p_concept,p_binding,p_signed_key);
  return 'queued';
end;
$$;

create function public.ingest_verified_pey_qr(p_delivery text,p_transaction text,p_amount numeric,p_paid timestamptz,
  p_reference text,p_signed_key text,p_external text,p_recipient text,p_concept text,p_binding uuid) returns text
language sql security invoker set search_path = '' as $$
  select vark_verify_private.ingest_verified_pey_qr(p_delivery,p_transaction,p_amount,p_paid,
    p_reference,p_signed_key,p_external,p_recipient,p_concept,p_binding);
$$;

revoke execute on function vark_verify_private.match_event(text,text,text,text,text,text,text,numeric,text,timestamptz,text,uuid,text)
  from public, anon, authenticated, service_role;
revoke execute on function public.authorize_pey_credentials(uuid,uuid,text,text,text,text,boolean,boolean),
  vark_verify_private.authorize_pey_credentials(uuid,uuid,text,text,text,text,boolean,boolean),
  vark_verify_private.begin_pey_qr_with_credentials(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,integer,numeric,text,text),
  public.begin_pey_qr_with_credentials(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,integer,numeric,text,text),
  vark_verify_private.ingest_verified_pey_qr(text,text,numeric,timestamptz,text,text,text,text,text,uuid),
  public.ingest_verified_pey_qr(text,text,numeric,timestamptz,text,text,text,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.authorize_pey_credentials(uuid,uuid,text,text,text,text,boolean,boolean),
  vark_verify_private.authorize_pey_credentials(uuid,uuid,text,text,text,text,boolean,boolean),
  vark_verify_private.begin_pey_qr_with_credentials(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,integer,numeric,text,text),
  public.begin_pey_qr_with_credentials(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,integer,numeric,text,text),
  vark_verify_private.ingest_verified_pey_qr(text,text,numeric,timestamptz,text,text,text,text,text,uuid),
  public.ingest_verified_pey_qr(text,text,numeric,timestamptz,text,text,text,text,text,uuid) to service_role;

commit;
