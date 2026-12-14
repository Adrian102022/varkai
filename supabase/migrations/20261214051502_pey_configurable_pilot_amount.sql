begin;

-- El servidor elige el tope efectivo. PostgreSQL impone la barrera superior del piloto.
create or replace function vark_verify_private.begin_pey_qr_with_credentials(p_business uuid, p_actor uuid, p_key uuid, p_items jsonb, p_client uuid,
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
    or coalesce(char_length(p_concept), 0) not between 1 and 40
    or p_max_amount is null or p_max_amount not between 0.01 and 1000
    or p_max_amount <> trunc(p_max_amount, 2) then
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

commit;
