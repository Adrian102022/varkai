begin;
do $test$
declare
  account uuid := gen_random_uuid();
begin
  if has_schema_privilege('authenticated','vark_legal_private','USAGE')
    or has_table_privilege('anon','vark_legal_private.registration_acceptances','SELECT')
    or has_table_privilege('authenticated','vark_legal_private.registration_acceptances','UPDATE') then
    raise exception 'Evidencia legal expuesta';
  end if;
  insert into auth.users (id,email,encrypted_password,raw_app_meta_data,raw_user_meta_data)
  values (account,'legal-sql@example.test','fixture','{"provider":"email"}',
    '{"legal_terms_version":"2026-12-13.1","legal_privacy_version":"2026-12-13.1","accepted_at":"2000-01-01"}');
  set constraints all immediate;
  update auth.users set raw_user_meta_data = '{}' where id=account;
  if not exists (select from vark_legal_private.registration_acceptances
    where user_id=account and terms_version='2026-12-13.1' and privacy_version='2026-12-13.1'
    and accepted_at >= transaction_timestamp()) then
    raise exception 'El registro no conservó la evidencia con fecha del servidor';
  end if;
end;
$test$;
rollback;
