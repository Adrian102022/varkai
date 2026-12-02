-- Prompt 020.1 · Presupuesto de voz: reserva previa, límite por minuto, ajuste a la baja y aislamiento.
begin;
insert into auth.users(id,email) values ('20100000-0000-4000-8000-000000000001','voz-a@example.test'),
 ('20100000-0000-4000-8000-000000000002','voz-b@example.test');
insert into public.businesses(id,name,created_by,owner_membership_id) values
 ('20100000-0000-4000-8000-00000000000a','Voz A','20100000-0000-4000-8000-000000000001','20100000-0000-4000-8000-0000000000a1');
insert into public.business_members(id,business_id,user_id,role) values
 ('20100000-0000-4000-8000-0000000000a1','20100000-0000-4000-8000-00000000000a','20100000-0000-4000-8000-000000000001','owner');
do $t$
declare a uuid := '20100000-0000-4000-8000-00000000000a'; u uuid := '20100000-0000-4000-8000-000000000001';
  outsider uuid := '20100000-0000-4000-8000-000000000002';
  r jsonb; s jsonb; i int; baseline jsonb; used numeric; budget numeric;
begin
  if has_function_privilege('authenticated','public.voice_reserve(uuid,uuid,text,numeric,numeric)','execute')
    or has_table_privilege('authenticated','vark_ai_private.voice_usage','select') then raise exception 'Ledger expuesto'; end if;
  perform pg_advisory_xact_lock(hashtextextended('vark-voice-budget', 0));
  baseline := public.voice_month(1000);
  used := (baseline->>'used')::numeric;
  budget := used + 1000;
  r := public.voice_reserve(u,a,'stt',15,budget);
  if (r->>'credits')::numeric <> 45 or (r->>'remaining')::numeric <> 955 then raise exception 'Reserva STT %', r; end if;
  s := public.voice_settle((r->>'id')::uuid,u,4.2,640);
  if (s->>'credits')::numeric <> 12.6 then raise exception 'Ajuste %', s; end if;
  if public.voice_settle((r->>'id')::uuid,u,1,1) is not null then raise exception 'Ajuste repetido'; end if;
  s := public.voice_settle((public.voice_reserve(u,a,'stt',15,budget)->>'id')::uuid,u,99,10);
  if (s->>'units')::numeric <> 15 then raise exception 'El ajuste subió el consumo'; end if;
  begin perform public.voice_reserve(outsider,a,'stt',15,budget); raise exception 'Usuario ajeno reservó';
  exception when insufficient_privilege then null; end;
  begin perform public.voice_reserve(u,a,'tts',200,used + 100); raise exception 'Presupuesto excedido';
  exception when sqlstate 'PT402' then null; end;
  for i in 1..4 loop perform public.voice_reserve(u,a,'stt',1,budget); end loop;
  begin perform public.voice_reserve(u,a,'stt',1,budget); raise exception 'Sin límite por minuto';
  exception when sqlstate 'PT429' then null; end;
  r := public.voice_reserve(u,a,'tts',62,budget);
  if (r->>'credits')::numeric <> 62 then raise exception 'Reserva TTS'; end if;
  if (public.voice_month(budget)->>'tts_characters')::numeric <> (baseline->>'tts_characters')::numeric + 62
    then raise exception 'Resumen mensual'; end if;
  begin perform public.voice_reserve(u,a,'tts',601,100000); raise exception 'Unidades fuera de rango';
  exception when invalid_parameter_value then null; end;
end $t$;
select 'OK voz: reserva previa, ajuste a la baja una vez, límite por minuto, presupuesto de cuenta y ledger privado' resultado;
rollback;
