begin;

-- El movimiento compensatorio conserva el abono original. Los saldos existentes leen el total neto.
alter table public.debt_payments
  add column reversal_of uuid unique,
  add constraint debt_payments_reversal_scope_fkey foreign key (business_id, debt_id, reversal_of)
    references public.debt_payments(business_id, debt_id, id) on delete restrict,
  drop constraint debt_payments_amount_check,
  add constraint debt_payments_amount_check check (
    abs(amount) <= 999999999999.99 and amount = trunc(amount, 2)
    and ((reversal_of is null and amount > 0)
      or (reversal_of is not null and reversal_of <> id and amount < 0
        and notes is not null and notes ~ '[^[:space:]]'))
  );

create view public.debt_payment_history with (security_invoker = true) as
select p.id, p.business_id, p.debt_id, p.created_by, p.amount, p.payment_method,
  p.reference, p.notes, p.paid_at, p.reversal_of, (r.id is not null) as reversed,
  (p.reversal_of is null and r.id is null and e.id is null) as reversible
from public.debt_payments p
left join public.debt_payments r on r.business_id = p.business_id and r.debt_id = p.debt_id and r.reversal_of = p.id
left join public.payment_events e on e.business_id = p.business_id and e.id = p.id and e.outcome = 'applied';
revoke all on public.debt_payment_history from public, anon, authenticated, service_role;
grant select on public.debt_payment_history to authenticated;

alter table public.agreement_history drop constraint agreement_history_event_check,
  add constraint agreement_history_event_check
    check (event in ('created','rescheduled','cancelled','payment','fulfilled','reversal'));

drop trigger apply_debt_payment_to_agreement on public.debt_payments;
create trigger apply_debt_payment_to_agreement after insert on public.debt_payments
  for each row when (new.reversal_of is null) execute function vark_ai_private.allocate_agreement_payment();

create function vark_ai_private.reverse_debt_payment(p_business uuid, p_actor uuid, p_reversal uuid, p_args jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  debt uuid := (p_args->>'debt')::uuid;
  original public.debt_payments%rowtype;
  original_total numeric;
  balance numeric;
  reason text := btrim(p_args->>'reason');
  agreement record;
begin
  perform 1 from public.business_members m where m.business_id = p_business
    and m.user_id = p_actor and m.role in ('owner', 'admin') for share;
  if not found then raise exception using errcode = '42501', message = 'Reversal unavailable'; end if;
  if reason is null or reason !~ '[^[:space:]]' or char_length(reason) > 500 then
    raise exception using errcode = '22023', message = 'Invalid reversal reason';
  end if;

  select d.original_amount into original_total from public.debts d
    where d.business_id = p_business and d.id = debt for update;
  if not found then raise exception using errcode = '42501', message = 'Reversal unavailable'; end if;

  select * into original from public.debt_payments p
    where p.business_id = p_business and p.debt_id = debt and p.id = (p_args->>'payment')::uuid and p.reversal_of is null;
  if not found or exists (select 1 from public.payment_events e
    where e.business_id = p_business and e.id = original.id and e.outcome = 'applied') then
    raise exception using errcode = '42501', message = 'Reversal unavailable';
  end if;
  if exists (select 1 from public.debt_payments r where r.reversal_of = original.id) then
    raise exception using errcode = 'PT409', message = 'Payment already reversed';
  end if;

  select original_total - coalesce(sum(amount), 0) into balance from public.debt_payments p
    where p.business_id = p_business and p.debt_id = debt;
  if balance is distinct from (p_args->>'balance')::numeric
    or original.amount is distinct from (p_args->>'amount')::numeric then
    raise exception using errcode = 'PT409', message = 'Balance changed';
  end if;

  insert into public.debt_payments(id, business_id, debt_id, created_by, amount, payment_method, notes, reversal_of)
    values(p_reversal, p_business, debt, p_actor, -original.amount, original.payment_method, reason, original.id);
  update public.debts set updated_at = statement_timestamp() where business_id = p_business and id = debt;

  update public.agreement_installments i set paid = i.paid - a.amount
    from public.agreement_allocations a
    where a.payment_id = original.id and a.business_id = p_business and a.debt_id = debt and a.installment_id = i.id
      and i.business_id = a.business_id and i.debt_id = a.debt_id;

  for agreement in
    select i.agreement_id as id, sum(a.amount) as amount
    from public.agreement_allocations a
    join public.agreement_installments i on i.business_id = a.business_id and i.debt_id = a.debt_id and i.id = a.installment_id
    where a.payment_id = original.id and a.business_id = p_business and a.debt_id = debt
    group by i.agreement_id
  loop
    if exists (select 1 from public.payment_agreements a where a.id = agreement.id and a.lifecycle = 'fulfilled')
      and exists (select 1 from public.payment_agreements a where a.business_id = p_business and a.debt_id = debt
        and a.id <> agreement.id and a.lifecycle = 'open') then
      raise exception using errcode = 'PT409', message = 'Another payment agreement is open';
    end if;
    update public.payment_agreements set version = version + 1,
      lifecycle = case when lifecycle = 'fulfilled' then 'open' else lifecycle end
      where id = agreement.id;
    insert into public.agreement_history(business_id, debt_id, agreement_id, actor, event, detail)
      values(p_business, debt, agreement.id, p_actor, 'reversal',
        jsonb_build_object('payment', original.id, 'reversal', p_reversal, 'amount', agreement.amount::text));
  end loop;
  return p_reversal;
end;
$$;
revoke all on function vark_ai_private.reverse_debt_payment(uuid, uuid, uuid, jsonb)
  from public, anon, authenticated, service_role;

alter table vark_ai_private.proposals drop constraint proposals_kind_check,
  add constraint proposals_kind_check check (kind in ('customer','debt','payment','checkout','agreement','reversal'));

create or replace function vark_ai_private.confirm_reviewed(p_business uuid,p_scope uuid,p_offer uuid,p_digest text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  current_session vark_ai_private.sessions;
  offer vark_ai_private.proposals;
  outcome jsonb;
  agreement uuid;
  reversal uuid;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope is distinct from p_scope then raise exception using errcode='PT409',message='Conversation changed'; end if;
  select * into offer from vark_ai_private.proposals where id=p_offer and actor=current_session.actor
    and auth_session=current_session.auth_session and business=p_business and scope=p_scope for update;
  if not found then raise exception using errcode='42501',message='Proposal unavailable'; end if;
  if offer.digest is null or offer.digest is distinct from p_digest then raise exception using errcode='PT409',message='Proposal changed'; end if;
  if offer.cancelled_at is not null then raise exception using errcode='PT410',message='Proposal cancelled'; end if;
  if offer.confirmed_at is not null then
    return jsonb_build_object('kind',offer.kind,'id',offer.result_id,'debt',offer.payload->>'debt',
      'method',offer.payload->>'method','action',offer.payload->>'action','replayed',true);
  end if;
  if offer.kind='reversal' then
    if offer.expires_at<=now() then raise exception using errcode='PT410',message='Proposal expired'; end if;
    reversal := vark_ai_private.reverse_debt_payment(p_business,current_session.actor,offer.id,offer.payload);
    update vark_ai_private.proposals set confirmed_at=now(),result_id=reversal where id=offer.id;
    return jsonb_build_object('kind',offer.kind,'id',reversal,'debt',offer.payload->>'debt','replayed',false);
  end if;
  if offer.kind='agreement' then
    if offer.expires_at<=now() then raise exception using errcode='PT410',message='Proposal expired'; end if;
    agreement := vark_ai_private.apply_agreement(p_business,current_session.actor,offer.id,offer.payload);
    update vark_ai_private.proposals set confirmed_at=now(),result_id=agreement where id=offer.id;
    return jsonb_build_object('kind',offer.kind,'id',agreement,'debt',offer.payload->>'debt','action',offer.payload->>'action','replayed',false);
  end if;
  if offer.kind='payment' and offer.payload ? 'agreement' then
    perform 1 from public.debts d where d.business_id=p_business and d.id=(offer.payload->>'debt')::uuid for update;
    if not exists (select 1 from public.payment_agreements a where a.business_id=p_business and a.id=(offer.payload->>'agreement')::uuid
      and a.debt_id=(offer.payload->>'debt')::uuid and a.version=(offer.payload->>'version')::int and a.lifecycle='open') then
      raise exception using errcode='PT409',message='Agreement changed';
    end if;
  end if;
  outcome := vark_ai_private.confirm(p_business,p_scope,p_offer);
  return outcome || jsonb_build_object('method',offer.payload->>'method','replayed',false);
end;
$$;

commit;
