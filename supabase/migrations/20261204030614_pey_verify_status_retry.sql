begin;

-- La consulta de Cobros comparte la reserva del respaldo. La espera se comprueba
-- después de obtenerla, para leer el resultado de cualquier consulta que acabó
-- mientras se intentaba adquirir la reserva.
create function vark_verify_private.claim_pey_qr_status_retry(
  p_business uuid, p_fingerprint text, p_request uuid
) returns table (status text, qr_id text, reference text, lease_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  candidate record;
  checked record;
begin
  if not exists (
    select 1 from public.payment_requests r
    where r.id = p_request and r.business_id = p_business and r.provider = 'pey'
      and r.state = 'processing' and r.expires_at >= statement_timestamp() - interval '24 hours'
  ) then return query select 'inactive'::text, null::text, null::text, null::uuid; return; end if;

  select * into candidate from vark_verify_private.claim_pey_qr_reconciliation(
    p_business, p_fingerprint, '-infinity'::timestamptz, p_request);
  if not found then
    return query select case when exists (
      select 1 from vark_verify_private.pey_poll_leases l
      where l.request_id = p_request and l.expires_at > clock_timestamp()
    ) then 'waiting' else 'unavailable' end, null::text, null::text, null::uuid;
    return;
  end if;

  select c.outcome, c.checked_at, c.attempts into checked
  from public.pey_qr_reconciliation_checks c where c.request_id = p_request;
  if found and (checked.outcome = 'conflict' or checked.checked_at > clock_timestamp() -
    case when checked.outcome = 'provider_error'
      then interval '1 minute' * least(15, power(2, least(4, checked.attempts)))
      else interval '1 minute' end)
  then
    delete from vark_verify_private.pey_poll_leases l
    where l.request_id = p_request and l.token = candidate.lease_id;
    return query select case checked.outcome when 'conflict' then 'conflict'
      when 'provider_error' then 'unavailable' else 'waiting' end, null::text, null::text, null::uuid;
    return;
  end if;

  return query select 'claimed'::text, candidate.qr_id, candidate.reference, candidate.lease_id;
end;
$$;

create function public.claim_pey_qr_status_retry(p_business uuid,p_fingerprint text,p_request uuid)
returns table (status text, qr_id text, reference text, lease_id uuid)
language sql security invoker set search_path = '' as $$
  select * from vark_verify_private.claim_pey_qr_status_retry(p_business,p_fingerprint,p_request);
$$;

revoke all on function public.claim_pey_qr_status_retry(uuid,text,uuid),
  vark_verify_private.claim_pey_qr_status_retry(uuid,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.claim_pey_qr_status_retry(uuid,text,uuid),
  vark_verify_private.claim_pey_qr_status_retry(uuid,text,uuid) to service_role;

commit;
