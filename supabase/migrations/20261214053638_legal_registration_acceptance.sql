begin;

create schema if not exists vark_legal_private;
revoke all on schema vark_legal_private from public, anon, authenticated;

create table vark_legal_private.registration_acceptances (
  user_id uuid primary key references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default statement_timestamp()
);
alter table vark_legal_private.registration_acceptances enable row level security;
revoke all on vark_legal_private.registration_acceptances from public, anon, authenticated;

create function vark_legal_private.record_registration_acceptance()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  terms text := new.raw_user_meta_data ->> 'legal_terms_version';
  privacy text := new.raw_user_meta_data ->> 'legal_privacy_version';
begin
  -- Las cuentas administradas y los usuarios existentes no adquieren una aceptación retroactiva.
  if new.raw_app_meta_data ->> 'provider' = 'email'
     and exists (select 1 from auth.users u where u.id = new.id and u.email_confirmed_at is null)
     and not new.is_anonymous
     and nullif(new.encrypted_password, '') is not null then
    if terms is distinct from '2026-12-13.1' or privacy is distinct from '2026-12-13.1' then
      raise exception using errcode = '23514', message = 'Current legal acceptance required';
    end if;
    insert into vark_legal_private.registration_acceptances (user_id, terms_version, privacy_version)
    values (new.id, terms, privacy);
  end if;
  return new;
end;
$$;
revoke all on function vark_legal_private.record_registration_acceptance() from public, anon, authenticated;

create constraint trigger vark_record_registration_acceptance after insert on auth.users
deferrable initially deferred
for each row execute function vark_legal_private.record_registration_acceptance();

commit;
