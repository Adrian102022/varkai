begin;

-- Rate-limit classification using the same authenticated scope as an ordinary AI turn.
create or replace function vark_ai_private.reserve_turn(p_business uuid, p_scope uuid)
returns vark_ai_private.sessions language plpgsql security definer set search_path = '' as $$
declare current_session vark_ai_private.sessions;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope is distinct from p_scope then
    raise exception using errcode='PT409', message='Conversation changed';
  end if;
  if current_session.window_start > now() - interval '1 minute' and current_session.requests >= 12 then
    raise exception using errcode='PT429', message='Too many turns';
  end if;
  update vark_ai_private.sessions set
    requests=case when window_start <= now() - interval '1 minute' then 1 else requests+1 end,
    window_start=case when window_start <= now() - interval '1 minute' then now() else window_start end
    where actor=current_session.actor and auth_session=current_session.auth_session returning * into current_session;
  return current_session;
end;
$$;

-- The session is locked by the caller. Only accepted operational turns supersede a review.
create or replace function vark_ai_private.advance_turn(current_session vark_ai_private.sessions)
returns jsonb language plpgsql set search_path = '' as $$
declare had_open_offer boolean;
begin
  update vark_ai_private.proposals set expires_at=now()
    where actor=current_session.actor and auth_session=current_session.auth_session
      and business=current_session.business and scope=current_session.scope and confirmed_at is null and expires_at > now();
  had_open_offer := found;
  update vark_ai_private.sessions set turn=turn+1, touched_at=now(),
    slots=case when had_open_offer then slots else slots - 'review' end
    where actor=current_session.actor and auth_session=current_session.auth_session returning * into current_session;
  return jsonb_build_object('actor',current_session.actor,'session',current_session.auth_session,
    'turn',current_session.turn,'slots',current_session.slots);
end;
$$;

create or replace function vark_ai_private.take_turn(p_business uuid, p_scope uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  return vark_ai_private.advance_turn(vark_ai_private.reserve_turn(p_business,p_scope));
end;
$$;

create or replace function public.ai_reserve_turn(p_business uuid, p_scope uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare current_session vark_ai_private.sessions;
begin
  current_session := vark_ai_private.reserve_turn(p_business,p_scope);
  return jsonb_build_object('actor',current_session.actor,'session',current_session.auth_session,
    'turn',current_session.turn,'slots',current_session.slots);
end;
$$;

create or replace function vark_ai_private.begin_classified_turn(p_business uuid, p_scope uuid, p_actor uuid, p_session uuid,
  p_turn integer, p_slots jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare current_session vark_ai_private.sessions;
begin
  perform 1 from public.business_members where business_id=p_business and user_id=p_actor for share;
  if not found then raise exception using errcode='42501', message='Business unavailable'; end if;
  select * into current_session from vark_ai_private.sessions
    where actor=p_actor and auth_session=p_session and business=p_business and scope=p_scope
      and touched_at >= now() - interval '20 minutes' for update;
  if not found or current_session.turn is distinct from p_turn or current_session.slots is distinct from p_slots then
    raise exception using errcode='PT409', message='Conversation changed';
  end if;
  return vark_ai_private.advance_turn(current_session);
end;
$$;

create or replace function public.ai_begin_classified_turn(p_business uuid, p_scope uuid, p_actor uuid, p_session uuid,
  p_turn integer, p_slots jsonb) returns jsonb language sql set search_path = '' as $$
  select vark_ai_private.begin_classified_turn(p_business,p_scope,p_actor,p_session,p_turn,p_slots);
$$;

revoke all on function vark_ai_private.reserve_turn(uuid,uuid), vark_ai_private.advance_turn(vark_ai_private.sessions),
  vark_ai_private.begin_classified_turn(uuid,uuid,uuid,uuid,integer,jsonb), public.ai_reserve_turn(uuid,uuid),
  public.ai_begin_classified_turn(uuid,uuid,uuid,uuid,integer,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.ai_reserve_turn(uuid,uuid), vark_ai_private.reserve_turn(uuid,uuid) to authenticated;
grant execute on function public.ai_begin_classified_turn(uuid,uuid,uuid,uuid,integer,jsonb),
  vark_ai_private.begin_classified_turn(uuid,uuid,uuid,uuid,integer,jsonb) to service_role;

commit;
