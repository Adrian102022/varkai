begin;

alter table public.user_preferences
  add column theme_id text not null default 'classic',
  add column color_mode text not null default 'system',
  add constraint user_preferences_theme_id_check
    check (theme_id in ('classic', 'ocean', 'lavender', 'terracotta', 'graphite')),
  add constraint user_preferences_color_mode_check
    check (color_mode in ('light', 'dark', 'system'));

grant insert (theme_id, color_mode), update (theme_id, color_mode)
  on public.user_preferences to authenticated;

create function public.save_appearance_preference(p_theme text, p_mode text) returns void
language sql security invoker set search_path = '' as $$
  insert into public.user_preferences as preferences(user_id, theme_id, color_mode)
  values (auth.uid(), coalesce(p_theme, 'classic'), coalesce(p_mode, 'system'))
  on conflict (user_id) do update set
    theme_id = coalesce(p_theme, preferences.theme_id),
    color_mode = coalesce(p_mode, preferences.color_mode);
$$;

revoke all on function public.save_appearance_preference(text, text) from public, anon, authenticated, service_role;
grant execute on function public.save_appearance_preference(text, text) to authenticated;

commit;
