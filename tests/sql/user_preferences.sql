begin;

do $test$
declare
  profile uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
begin
  insert into auth.users(id, email) values (profile, 'report-pref@example.test'), (outsider, 'report-other@example.test');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', jsonb_build_object('sub', profile, 'role', 'authenticated')::text, true);
  perform public.save_voice_preference(false);
  perform public.save_voice_preference(true);
  if not exists(select 1 from public.user_preferences where user_id = profile and voice_autoplay) then
    raise exception 'No se actualizó la preferencia propia';
  end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', outsider, 'role', 'authenticated')::text, true);
  if exists(select 1 from public.user_preferences where user_id = profile) then
    raise exception 'Se filtró la preferencia de otra cuenta';
  end if;
  update public.user_preferences set voice_autoplay = false where user_id = profile;
  if found then raise exception 'Se modificó la preferencia de otra cuenta'; end if;
  execute 'reset role';
end $test$;

select 'OK preferencias propias y aislamiento' resultado;
rollback;
