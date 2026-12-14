begin;

-- Read-only recovery of a caller's own request. IDs and current states only.
create or replace function vark_ai_private.operation_outcome(p_business uuid,p_kind text,p_request uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare caller uuid := auth.uid();
declare result jsonb;
begin
  if caller is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' or not exists (
    select 1 from public.business_members m where m.business_id=p_business and m.user_id=caller
  ) then raise exception using errcode='42501',message='Business unavailable'; end if;

  case p_kind
  when 'checkout' then
    select jsonb_build_object('id',o.id,'state','recorded') into result from public.checkout_operations o
      where o.business_id=p_business and o.created_by=caller and o.request_id=p_request;
  when 'codi' then
    select jsonb_build_object('id',r.id,'state',r.state) into result from public.payment_requests r
      where r.business_id=p_business and r.created_by=caller and r.request_key=p_request;
  when 'debt_payment' then
    select jsonb_build_object('id',p.id,'debt',p.debt_id,'state','recorded') into result from public.debt_payments p
      where p.business_id=p_business and p.created_by=caller and p.id=p_request;
  when 'offer' then
    select jsonb_build_object('id',p.id,'state',case when p.confirmed_at is not null then 'authorized'
      when p.cancelled_at is not null or p.expires_at <= now() then 'closed' else 'review' end)
      into result from vark_ai_private.proposals p where p.id=p_request and p.business=p_business and p.actor=caller
      and p.auth_session=nullif(auth.jwt()->>'session_id','')::uuid
      and exists (select 1 from vark_ai_private.sessions s where s.actor=caller and s.auth_session=p.auth_session
        and s.business=p_business and s.scope=p.scope);
  else raise exception using errcode='22023',message='Request type unavailable';
  end case;
  return result;
end;
$$;

create or replace function public.workspace_operation_outcome(p_business uuid,p_kind text,p_request uuid)
returns jsonb language sql stable set search_path='' as $$
  select vark_ai_private.operation_outcome(p_business,p_kind,p_request);
$$;

revoke all on function vark_ai_private.operation_outcome(uuid,text,uuid),
  public.workspace_operation_outcome(uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function vark_ai_private.operation_outcome(uuid,text,uuid),
  public.workspace_operation_outcome(uuid,text,uuid) to authenticated;

commit;
