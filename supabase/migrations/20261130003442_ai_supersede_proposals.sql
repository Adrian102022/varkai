begin;

-- take_turn and confirm acquire the same session lock before touching a proposal.
create or replace function vark_ai_private.take_turn(p_business uuid, p_scope uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  current_session vark_ai_private.sessions;
  had_open_offer boolean;
begin
  current_session := vark_ai_private.lock_session(p_business);
  if current_session.scope <> p_scope then
    raise exception using errcode='PT409', message='Conversation changed';
  end if;
  if current_session.window_start > now() - interval '1 minute' and current_session.requests >= 12 then
    raise exception using errcode='PT429', message='Too many turns';
  end if;
  update vark_ai_private.proposals set expires_at = now()
    where actor=current_session.actor and auth_session=current_session.auth_session
      and business=p_business and scope=p_scope and confirmed_at is null and expires_at > now();
  had_open_offer := found;
  update vark_ai_private.sessions set turn=turn+1, touched_at=now(),
      slots=case when had_open_offer then slots else slots - 'review' end,
      requests=case when window_start <= now() - interval '1 minute' then 1 else requests+1 end,
      window_start=case when window_start <= now() - interval '1 minute' then now() else window_start end
    where actor=current_session.actor and auth_session=current_session.auth_session returning * into current_session;
  return jsonb_build_object('actor',current_session.actor,'session',current_session.auth_session,
    'turn',current_session.turn,'slots',current_session.slots);
end;
$$;

commit;
