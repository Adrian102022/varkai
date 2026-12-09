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
  if not exists(select 1 from public.user_preferences where user_id = profile and voice_autoplay
      and theme_id = 'classic' and color_mode = 'system') then
    raise exception 'No se conservó la apariencia predeterminada al guardar Voice';
  end if;
  perform public.save_appearance_preference('ocean', 'dark');
  perform public.save_voice_preference(false);
  perform public.save_appearance_preference('graphite', null);
  perform public.save_appearance_preference(null, 'light');
  if not exists(select 1 from public.user_preferences where user_id = profile and not voice_autoplay
      and theme_id = 'graphite' and color_mode = 'light') then
    raise exception 'Una escritura reemplazó la otra preferencia';
  end if;
  begin
    perform public.save_appearance_preference('inventado', 'light');
    raise exception 'Se aceptó un tema fuera del catálogo';
  exception when check_violation then null;
  end;
  begin
    update public.user_preferences set color_mode = 'inventado' where user_id = profile;
    raise exception 'Se aceptó un modo fuera del catálogo';
  exception when check_violation then null;
  end;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', outsider, 'role', 'authenticated')::text, true);
  if exists(select 1 from public.user_preferences where user_id = profile) then
    raise exception 'Se filtró la preferencia de otra cuenta';
  end if;
  update public.user_preferences set voice_autoplay = true, theme_id = 'lavender' where user_id = profile;
  if found then raise exception 'Se modificó la preferencia de otra cuenta'; end if;
  begin
    insert into public.user_preferences(user_id, theme_id) values (profile, 'lavender');
    raise exception 'Se aceptó una escritura con el ID de otra cuenta';
  exception when insufficient_privilege then null;
  end;
  perform public.save_appearance_preference('terracotta', null);
  if not exists(select 1 from public.user_preferences where user_id = outsider and voice_autoplay
      and theme_id = 'terracotta' and color_mode = 'system') then
    raise exception 'La primera selección no conservó los otros valores predeterminados';
  end if;

  perform set_config('request.jwt.claims', jsonb_build_object('sub', outsider, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  if exists(select 1 from public.user_preferences) then raise exception 'La sesión anónima pudo leer preferencias'; end if;
  begin
    perform public.save_appearance_preference('ocean', null);
    raise exception 'La sesión anónima pudo guardar preferencias';
  exception when insufficient_privilege then null;
  end;

  execute 'reset role';
  if not (select relrowsecurity from pg_class where oid = 'public.user_preferences'::regclass)
    or has_function_privilege('anon', 'public.save_appearance_preference(text, text)', 'execute')
    or has_function_privilege('service_role', 'public.save_appearance_preference(text, text)', 'execute') then
    raise exception 'Los permisos de la función o de la tabla exceden el alcance previsto';
  end if;
end $test$;

select 'OK preferencias propias y aislamiento' resultado;
rollback;
