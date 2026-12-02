create table public.vark_pay_presentations (
  business_id uuid not null,
  request_id uuid not null,
  channel text not null check (channel in ('qr','push','link')),
  concept text not null check (char_length(concept) between 1 and 40 and btrim(concept) = concept),
  phone_last_four text,
  phone_fingerprint text,
  primary key (business_id, request_id),
  foreign key (business_id, request_id) references public.payment_requests (business_id,id) on delete cascade,
  check (case when channel = 'push' then
    phone_last_four is not null and phone_last_four ~ '^[0-9]{4}$'
    and phone_fingerprint is not null and phone_fingerprint ~ '^[0-9a-f]{64}$'
    else phone_last_four is null and phone_fingerprint is null end)
);

alter table public.vark_pay_presentations enable row level security;
revoke all on public.vark_pay_presentations from public, anon, authenticated, service_role;
grant select (business_id,request_id,channel,concept,phone_last_four) on public.vark_pay_presentations to authenticated;
grant select, insert on public.vark_pay_presentations to service_role;
create policy pay_presentation_select on public.vark_pay_presentations for select to authenticated using (
  exists (select 1 from public.business_members as member
    where member.business_id = vark_pay_presentations.business_id and member.user_id = (select auth.uid()))
);

-- La conciliación y la autorización financiera siguen en create_verify_request.
-- El registro de presentación queda en la misma transacción que la solicitud.
create function public.create_local_pay_request(
  p_business uuid,p_actor uuid,p_key uuid,p_items jsonb,p_client uuid,p_debt uuid,
  p_debt_amount numeric,p_notes text,p_reference text,p_provider_key text,
  p_external text,p_recipient text,p_expires timestamptz,p_channel text,p_concept text,
  p_phone_last_four text,p_phone_fingerprint text
) returns uuid language plpgsql set search_path = '' as $$
declare
  result uuid;
begin
  result := public.create_verify_request(p_business,p_actor,p_key,p_items,p_client,p_debt,
    p_debt_amount,p_notes,'local',p_reference,p_provider_key,p_external,p_recipient,p_expires);

  insert into public.vark_pay_presentations (business_id,request_id,channel,concept,phone_last_four,phone_fingerprint)
  values (p_business,result,p_channel,p_concept,p_phone_last_four,p_phone_fingerprint)
  on conflict (business_id,request_id) do nothing;

  if not exists (
    select 1 from public.vark_pay_presentations as presentation
    where presentation.business_id = p_business and presentation.request_id = result
      and presentation.channel = p_channel and presentation.concept = p_concept
      and presentation.phone_last_four is not distinct from p_phone_last_four
      and presentation.phone_fingerprint is not distinct from p_phone_fingerprint
  ) then
    raise exception using errcode = 'PT409', message = 'Request key already used';
  end if;

  return result;
end;
$$;

revoke execute on function public.create_local_pay_request(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,text,timestamptz,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.create_local_pay_request(uuid,uuid,uuid,jsonb,uuid,uuid,numeric,text,text,text,text,text,timestamptz,text,text,text,text)
  to service_role;
