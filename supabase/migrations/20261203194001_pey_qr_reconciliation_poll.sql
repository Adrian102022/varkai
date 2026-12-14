begin;

-- Una consulta autenticada no tiene webhook-id. Los índices existentes siguen
-- deduplicando la transacción y limitando cada solicitud a una aplicación.
alter table public.payment_events
  alter column delivery_id drop not null,
  add constraint payment_events_delivery_source check (
    delivery_id is not null or (provider = 'pey' and provider_key like 'pey-binding:%')
  );

create table public.pey_qr_reconciliation_checks (
  request_id uuid primary key references public.pey_qr_attempts(request_id),
  attempts integer not null check (attempts > 0),
  checked_at timestamptz not null,
  outcome text not null check (outcome in ('unpaid','provider_error','conflict','confirmed','duplicate','review')),
  error_code text check (error_code ~ '^[a-z0-9_]{1,64}$')
);
alter table public.pey_qr_reconciliation_checks enable row level security;
revoke all on public.pey_qr_reconciliation_checks from public, anon, authenticated, service_role;
grant select on public.pey_qr_reconciliation_checks to service_role;

create function vark_verify_private.list_pey_qr_reconciliation(
  p_business uuid, p_fingerprint text, p_since timestamptz, p_request uuid default null)
returns table (request_id uuid, qr_id text, reference text)
language sql stable security definer set search_path = '' as $$
  select r.id, a.codi_qr_id, a.num_ref
  from public.payment_requests r
  join public.pey_qr_attempts a on a.request_id = r.id and a.business_id = r.business_id
  join public.payment_receiving_accounts account on account.business_id = r.business_id
    and account.provider = 'pey' and account.credential_binding_id = a.credential_binding_id
    and account.credential_fingerprint = p_fingerprint and account.receiving_mode = a.receiving_mode
  left join public.pey_qr_reconciliation_checks check_row on check_row.request_id = r.id
  where r.business_id = p_business and r.provider = 'pey' and r.currency = 'MXN'
    and r.state in ('pending','processing') and r.created_at >= p_since
    and a.receiving_mode = 'api_key_default' and a.status = 'created'
    and a.codi_qr_id = r.external_request and a.num_ref = r.reference
    and (p_request is null or r.id = p_request)
    and (check_row.checked_at is null or check_row.checked_at <= now() - interval '1 minute')
  order by check_row.checked_at nulls first, r.created_at, r.id
  limit 10;
$$;

create function public.list_pey_qr_reconciliation(
  p_business uuid, p_fingerprint text, p_since timestamptz, p_request uuid default null)
returns table (request_id uuid, qr_id text, reference text)
language sql stable security invoker set search_path = '' as $$
  select * from vark_verify_private.list_pey_qr_reconciliation(p_business, p_fingerprint, p_since, p_request);
$$;

create function vark_verify_private.finish_pey_qr_reconciliation(
  p_business uuid, p_request uuid, p_qr text, p_reference text, p_fingerprint text,
  p_status text, p_error text, p_transaction text, p_amount numeric,
  p_currency text, p_paid timestamptz, p_concept text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  binding uuid;
  request_state text;
  outcome text := p_status;
begin
  if p_status is null or p_status not in ('unpaid','provider_error','conflict','paid')
    or (p_error is not null and p_error !~ '^[a-z0-9_]{1,64}$') then
    raise exception using errcode = '22023', message = 'Invalid reconciliation outcome';
  end if;

  select a.credential_binding_id, r.state into binding, request_state
  from public.payment_requests r
  join public.pey_qr_attempts a on a.request_id = r.id and a.business_id = r.business_id
  join public.payment_receiving_accounts account on account.business_id = r.business_id
    and account.provider = 'pey' and account.credential_binding_id = a.credential_binding_id
    and account.credential_fingerprint = p_fingerprint and account.receiving_mode = a.receiving_mode
  where r.id = p_request and r.business_id = p_business and r.provider = 'pey' and r.currency = 'MXN'
    and r.state in ('pending','processing','confirmed')
    and a.receiving_mode = 'api_key_default' and a.status = 'created'
    and a.codi_qr_id = p_qr and r.external_request = p_qr
    and a.num_ref = p_reference and r.reference = p_reference
    and r.provider_key = 'pey-binding:' || a.credential_binding_id::text
  for update of r;
  if not found then return 'skipped'; end if;
  if request_state = 'confirmed' then return 'duplicate'; end if;

  if p_status = 'paid' then
    if coalesce(p_transaction, '') !~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'
      or p_currency is distinct from 'MXN' or p_amount is null or p_amount <= 0
      or p_amount > 999999999999.99 or p_amount <> trunc(p_amount, 2)
      or p_paid is null or not isfinite(p_paid) or p_concept is null then
      raise exception using errcode = '22023', message = 'Invalid payment evidence';
    end if;
    outcome := vark_verify_private.match_event('pey', null, p_transaction, p_reference,
      'pey-binding:' || binding::text, p_qr, null, p_amount, p_currency, p_paid, p_concept, binding, null);
  end if;

  insert into public.pey_qr_reconciliation_checks as previous(request_id, attempts, checked_at, outcome, error_code)
    values(p_request, 1, clock_timestamp(), outcome, p_error)
  on conflict (request_id) do update set attempts = previous.attempts + 1,
    checked_at = excluded.checked_at, outcome = excluded.outcome, error_code = excluded.error_code;
  return outcome;
end;
$$;

create function public.finish_pey_qr_reconciliation(
  p_business uuid, p_request uuid, p_qr text, p_reference text, p_fingerprint text,
  p_status text, p_error text, p_transaction text, p_amount numeric,
  p_currency text, p_paid timestamptz, p_concept text
) returns text
language sql security invoker set search_path = '' as $$
  select vark_verify_private.finish_pey_qr_reconciliation(p_business, p_request, p_qr, p_reference, p_fingerprint,
    p_status, p_error, p_transaction, p_amount, p_currency, p_paid, p_concept);
$$;

revoke all on function public.list_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  vark_verify_private.list_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  public.finish_pey_qr_reconciliation(uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text),
  vark_verify_private.finish_pey_qr_reconciliation(uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text)
  from public, anon, authenticated, service_role;
grant execute on function public.list_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  vark_verify_private.list_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  public.finish_pey_qr_reconciliation(uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text),
  vark_verify_private.finish_pey_qr_reconciliation(uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text)
  to service_role;

commit;
