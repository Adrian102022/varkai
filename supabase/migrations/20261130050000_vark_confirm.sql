-- Prompt 020.6 · VARK Confirm.
-- La autorización queda atada a la versión exacta que el comerciante revisó y solo existe una ruta para darla.
begin;

alter table vark_ai_private.proposals
  add column digest text check (digest is null or digest ~ '^[0-9a-f]{64}$'),
  add column risk text check (risk is null or risk in ('medium','high')),
  add column cancelled_at timestamptz;

-- Igual que la versión anterior, ahora con huella del contenido y nivel de riesgo determinista.
create or replace function vark_ai_private.complete_turn(p_business uuid,p_actor uuid,p_session uuid,p_scope uuid,
  p_turn integer,p_slots jsonb,p_kind text default null,p_payload jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare offer vark_ai_private.proposals;
begin
  update vark_ai_private.sessions set slots=p_slots
    where actor=p_actor and auth_session=p_session and business=p_business and scope=p_scope and turn=p_turn
      and exists (select 1 from public.business_members m where m.user_id=p_actor and m.business_id=p_business);
  if not found then raise exception using errcode='PT409', message='Conversation changed'; end if;
  if p_kind is null then return '{}'::jsonb; end if;
  insert into vark_ai_private.proposals(actor,auth_session,business,scope,kind,payload,digest,risk)
    values (p_actor,p_session,p_business,p_scope,p_kind,p_payload,
      encode(sha256(convert_to(p_payload::text,'UTF8')),'hex'),
      case p_kind when 'customer' then 'medium' else 'high' end)
    returning * into offer;
  return jsonb_build_object('id',offer.id,'expiresAt',offer.expires_at,'digest',offer.digest,'risk',offer.risk);
end;
$$;

-- Única ruta de autorización: usuario y sesión del JWT, negocio, alcance, propuesta y huella revisada.
create function vark_ai_private.confirm_reviewed(p_business uuid,p_scope uuid,p_offer uuid,p_digest text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  current_session vark_ai_private.sessions;
  offer vark_ai_private.proposals;
  outcome jsonb;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope <> p_scope then raise exception using errcode='PT409', message='Conversation changed'; end if;
  select * into offer from vark_ai_private.proposals where id=p_offer and actor=current_session.actor
    and auth_session=current_session.auth_session and business=p_business and scope=p_scope for update;
  if not found then raise exception using errcode='42501', message='Proposal unavailable'; end if;
  if offer.digest is null or p_digest is null or offer.digest <> p_digest then
    raise exception using errcode='PT409', message='Proposal changed';
  end if;
  if offer.cancelled_at is not null then raise exception using errcode='PT410', message='Proposal cancelled'; end if;
  -- Una segunda autorización devuelve el mismo resultado sin volver a ejecutar.
  if offer.confirmed_at is not null then
    return jsonb_build_object('kind',offer.kind,'id',offer.result_id,'debt',offer.payload->>'debt',
      'method',offer.payload->>'method','replayed',true);
  end if;
  outcome := vark_ai_private.confirm(p_business,p_scope,p_offer);
  return outcome || jsonb_build_object('method',offer.payload->>'method','replayed',false);
end;
$$;

create function vark_ai_private.cancel_proposal(p_business uuid,p_scope uuid,p_offer uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare current_session vark_ai_private.sessions;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope <> p_scope then raise exception using errcode='PT409', message='Conversation changed'; end if;
  update vark_ai_private.proposals set cancelled_at=now(), expires_at=least(expires_at,now())
    where id=p_offer and actor=current_session.actor and auth_session=current_session.auth_session
      and business=p_business and scope=p_scope and confirmed_at is null and cancelled_at is null;
  return found;
end;
$$;

create function public.ai_confirm_reviewed(p_business uuid,p_scope uuid,p_offer uuid,p_digest text) returns jsonb
language sql set search_path='' as $$
  select vark_ai_private.confirm_reviewed(p_business,p_scope,p_offer,p_digest);
$$;
create function public.ai_cancel_proposal(p_business uuid,p_scope uuid,p_offer uuid) returns boolean
language sql set search_path='' as $$
  select vark_ai_private.cancel_proposal(p_business,p_scope,p_offer);
$$;

-- Se cierra la ruta sin huella: nadie con sesión puede autorizar una versión que no revisó.
revoke execute on function vark_ai_private.confirm(uuid,uuid,uuid), public.ai_confirm(uuid,uuid,uuid)
  from public, anon, authenticated;
revoke all on function vark_ai_private.confirm_reviewed(uuid,uuid,uuid,text), vark_ai_private.cancel_proposal(uuid,uuid,uuid),
  public.ai_confirm_reviewed(uuid,uuid,uuid,text), public.ai_cancel_proposal(uuid,uuid,uuid) from public, anon, service_role;
grant execute on function vark_ai_private.confirm_reviewed(uuid,uuid,uuid,text), vark_ai_private.cancel_proposal(uuid,uuid,uuid),
  public.ai_confirm_reviewed(uuid,uuid,uuid,text), public.ai_cancel_proposal(uuid,uuid,uuid) to authenticated;
commit;
