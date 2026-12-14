-- Telemetría de voz, permisos y límite por minuto.
begin;
insert into auth.users(id,email) values ('20100000-0000-4000-8000-000000000001','voz-a@example.test'),
 ('20100000-0000-4000-8000-000000000002','voz-b@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('20100000-0000-4000-8000-00000000000a','Voz A','20100000-0000-4000-8000-000000000001','20100000-0000-4000-8000-0000000000a1');
insert into public.business_members(id,business_id,user_id,role) values
 ('20100000-0000-4000-8000-0000000000a1','20100000-0000-4000-8000-00000000000a','20100000-0000-4000-8000-000000000001','owner');
do $t$
declare
  a uuid := '20100000-0000-4000-8000-00000000000a';
  u uuid := '20100000-0000-4000-8000-000000000001';
  outsider uuid := '20100000-0000-4000-8000-000000000002';
  r jsonb;
  s jsonb;
  baseline jsonb;
begin
  if has_function_privilege('authenticated','public.voice_reserve(uuid,uuid,text,numeric,text,text,integer)','execute')
    or has_table_privilege('authenticated','vark_ai_private.voice_usage','select') then raise exception 'Ledger expuesto'; end if;
  baseline := public.voice_month();
  r := public.voice_reserve(u,a,'stt',15);
  if r->>'provider' is distinct from 'cartesia' then raise exception 'Proveedor STT %', r; end if;
  s := public.voice_settle((r->>'id')::uuid,u,4.2,640);
  if (s->>'units')::numeric is distinct from 4.2 then raise exception 'Ajuste STT %', s; end if;
  if public.voice_settle((r->>'id')::uuid,u,1,1) is not null then raise exception 'Ajuste repetido'; end if;
  s := public.voice_settle((public.voice_reserve(u,a,'stt',15)->>'id')::uuid,u,99,10);
  if (s->>'units')::numeric is distinct from 15 then raise exception 'El ajuste subió el consumo'; end if;
  begin perform public.voice_reserve(outsider,a,'stt',15); raise exception 'Usuario ajeno reservó';
  exception when insufficient_privilege then null; end;
  for i in 1..4 loop perform public.voice_reserve(u,a,'stt',1); end loop;
  begin perform public.voice_reserve(u,a,'stt',1); raise exception 'Sin límite por minuto';
  exception when sqlstate 'PT429' then null; end;
  for i in 1..2 loop
    r := public.voice_reserve(u,a,'tts',600,'elevenlabs','fixture',600);
    s := public.voice_settle((r->>'id')::uuid,u,600,10,500);
    if s->>'provider' is distinct from 'elevenlabs' then raise exception 'Proveedor TTS %', s; end if;
  end loop;
  if (public.voice_month()->>'tts_characters_sent')::numeric is distinct from
      (baseline->>'tts_characters_sent')::numeric + 1200
    or (public.voice_month()->>'tts_provider_characters')::numeric is distinct from
      (baseline->>'tts_provider_characters')::numeric + 1000
    then raise exception 'Resumen mensual'; end if;
  begin perform public.voice_reserve(u,a,'tts',601,'elevenlabs'); raise exception 'Unidades fuera de rango';
  exception when invalid_parameter_value then null; end;
end $t$;
select 'OK voz: telemetría por proveedor, ajuste único, límite por minuto y ledger privado' resultado;
rollback;
