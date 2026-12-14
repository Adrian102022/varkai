begin;

create table public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  voice_autoplay boolean not null default true
);
alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from public, anon, authenticated, service_role;
grant select, insert (user_id, voice_autoplay), update (voice_autoplay) on public.user_preferences to authenticated;
create policy user_preferences_own on public.user_preferences to authenticated
  using (user_id = (select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous', 'false') <> 'true')
  with check (user_id = (select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous', 'false') <> 'true');

create function public.save_voice_preference(p_autoplay boolean) returns void
language sql set search_path = '' as $$
  insert into public.user_preferences(user_id, voice_autoplay) values (auth.uid(), p_autoplay)
  on conflict (user_id) do update set voice_autoplay = excluded.voice_autoplay;
$$;
revoke all on function public.save_voice_preference(boolean) from public, anon, authenticated, service_role;
grant execute on function public.save_voice_preference(boolean) to authenticated;

commit;
