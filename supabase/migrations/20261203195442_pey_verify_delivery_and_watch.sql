begin;

-- Solo una entrega firmada y coherente puede indicar recepción antes de consultar a Pey.
create function vark_verify_private.record_signed_pey_qr_receipt(
  p_request uuid, p_binding uuid, p_external text, p_reference text,
  p_amount numeric, p_paid timestamptz, p_concept text, p_recipient text
) returns void
language sql security definer set search_path = '' as $$
  update public.payment_requests r set state = 'processing'
  from public.pey_qr_attempts a
  join public.payment_receiving_accounts account on account.business_id = a.business_id
    and account.provider = 'pey' and account.credential_binding_id = a.credential_binding_id
    and account.receiving_mode = a.receiving_mode
    and account.bank_account_id is not distinct from a.bank_account_id
  where r.id = p_request and r.id = a.request_id and r.business_id = a.business_id
    and r.provider = 'pey' and r.currency = 'MXN' and r.state = 'pending'
    and r.provider_key = 'pey-binding:' || p_binding::text and a.credential_binding_id = p_binding
    and a.status = 'created' and r.external_request = p_external and a.codi_qr_id = p_external
    and r.reference = p_reference and a.num_ref = p_reference
    and r.amount = p_amount and a.concept = p_concept
    and p_recipient is not distinct from a.bank_account_id
    and p_paid >= date_trunc('second',r.created_at) and p_paid < r.expires_at
    and p_paid <= now() + interval '1 minute';
$$;

create function public.record_signed_pey_qr_receipt(
  p_request uuid, p_binding uuid, p_external text, p_reference text,
  p_amount numeric, p_paid timestamptz, p_concept text, p_recipient text
) returns void
language sql security invoker set search_path = '' as $$
  select vark_verify_private.record_signed_pey_qr_receipt(
    p_request,p_binding,p_external,p_reference,p_amount,p_paid,p_concept,p_recipient);
$$;

-- La reserva se confirma antes del GET y vence si el proceso se interrumpe.
create table vark_verify_private.pey_poll_leases (
  request_id uuid primary key references public.pey_qr_attempts(request_id),
  token uuid not null,
  expires_at timestamptz not null
);
revoke all on vark_verify_private.pey_poll_leases from public, anon, authenticated, service_role;

create function vark_verify_private.claim_pey_qr_reconciliation(
  p_business uuid, p_fingerprint text, p_since timestamptz, p_request uuid default null
) returns table (request_id uuid, qr_id text, reference text, lease_id uuid)
language sql security definer set search_path = '' as $$
  with candidate as (
    select r.id, a.codi_qr_id, a.num_ref
    from public.payment_requests r
    join public.pey_qr_attempts a on a.request_id = r.id and a.business_id = r.business_id
    join public.payment_receiving_accounts account on account.business_id = r.business_id
      and account.provider = 'pey' and account.credential_binding_id = a.credential_binding_id
      and account.credential_fingerprint = p_fingerprint and account.receiving_mode = a.receiving_mode
    left join public.pey_qr_reconciliation_checks checked on checked.request_id = r.id
    left join vark_verify_private.pey_poll_leases lease on lease.request_id = r.id
    where r.business_id = p_business and r.provider = 'pey' and r.currency = 'MXN'
      and r.state in ('pending','processing') and r.created_at >= p_since
      and a.receiving_mode = 'api_key_default' and a.status = 'created'
      and a.codi_qr_id = r.external_request and a.num_ref = r.reference
      and r.provider_key = 'pey-binding:' || a.credential_binding_id::text
      and (lease.expires_at is null or lease.expires_at <= now())
      and (p_request = r.id or (
        p_request is null and r.expires_at >= now() - interval '24 hours'
        and (checked.outcome is null or checked.outcome <> 'conflict')
        and (checked.checked_at is null or checked.checked_at <= now() -
          case when checked.outcome = 'provider_error'
            then interval '1 minute' * least(15,power(2,least(4,checked.attempts)))
            else interval '1 minute' end)
      ))
    order by checked.checked_at nulls first, r.created_at, r.id
    limit 1
  ), claimed as (
    insert into vark_verify_private.pey_poll_leases as previous(request_id,token,expires_at)
    select candidate.id, gen_random_uuid(), clock_timestamp() + interval '1 minute' from candidate
    on conflict (request_id) do update set token = excluded.token, expires_at = excluded.expires_at
      where previous.expires_at <= clock_timestamp()
    returning previous.request_id, previous.token
  )
  select claimed.request_id, candidate.codi_qr_id, candidate.num_ref, claimed.token
  from claimed join candidate on candidate.id = claimed.request_id;
$$;

create function public.claim_pey_qr_reconciliation(
  p_business uuid, p_fingerprint text, p_since timestamptz, p_request uuid default null
) returns table (request_id uuid, qr_id text, reference text, lease_id uuid)
language sql security invoker set search_path = '' as $$
  select * from vark_verify_private.claim_pey_qr_reconciliation(p_business,p_fingerprint,p_since,p_request);
$$;

create function vark_verify_private.complete_pey_qr_reconciliation(
  p_lease uuid, p_business uuid, p_request uuid, p_qr text, p_reference text, p_fingerprint text,
  p_status text, p_error text, p_transaction text, p_amount numeric,
  p_currency text, p_paid timestamptz, p_concept text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  outcome text;
begin
  perform 1 from vark_verify_private.pey_poll_leases
    where request_id = p_request and token = p_lease and expires_at > clock_timestamp() for update;
  if not found then return 'lease_expired'; end if;

  outcome := vark_verify_private.finish_pey_qr_reconciliation(
    p_business,p_request,p_qr,p_reference,p_fingerprint,p_status,p_error,p_transaction,p_amount,p_currency,p_paid,p_concept);
  delete from vark_verify_private.pey_poll_leases where request_id = p_request and token = p_lease;
  return outcome;
end;
$$;

create function public.complete_pey_qr_reconciliation(
  p_lease uuid, p_business uuid, p_request uuid, p_qr text, p_reference text, p_fingerprint text,
  p_status text, p_error text, p_transaction text, p_amount numeric,
  p_currency text, p_paid timestamptz, p_concept text
) returns text
language sql security invoker set search_path = '' as $$
  select vark_verify_private.complete_pey_qr_reconciliation(
    p_lease,p_business,p_request,p_qr,p_reference,p_fingerprint,p_status,p_error,p_transaction,p_amount,p_currency,p_paid,p_concept);
$$;

revoke all on function public.record_signed_pey_qr_receipt(uuid,uuid,text,text,numeric,timestamptz,text,text),
  vark_verify_private.record_signed_pey_qr_receipt(uuid,uuid,text,text,numeric,timestamptz,text,text),
  public.claim_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  vark_verify_private.claim_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  public.complete_pey_qr_reconciliation(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text),
  vark_verify_private.complete_pey_qr_reconciliation(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text)
  from public, anon, authenticated, service_role;
grant execute on function public.record_signed_pey_qr_receipt(uuid,uuid,text,text,numeric,timestamptz,text,text),
  vark_verify_private.record_signed_pey_qr_receipt(uuid,uuid,text,text,numeric,timestamptz,text,text),
  public.claim_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  vark_verify_private.claim_pey_qr_reconciliation(uuid,text,timestamptz,uuid),
  public.complete_pey_qr_reconciliation(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text),
  vark_verify_private.complete_pey_qr_reconciliation(uuid,uuid,uuid,text,text,text,text,text,text,numeric,text,timestamptz,text)
  to service_role;

commit;
