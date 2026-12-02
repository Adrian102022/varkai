-- Prompt 020.1 · VARK Voice. Registro de consumo de Cartesia y presupuesto de la cuenta.
-- No guarda audio, transcripciones ni texto sintetizado: solo unidades, créditos y latencias.
begin;

create table vark_ai_private.voice_usage (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null references auth.users(id) on delete cascade,
  business uuid not null references public.businesses(id) on delete cascade,
  kind text not null check (kind in ('stt','batch','tts')),
  reserved_units numeric(10,2) not null check (reserved_units > 0 and reserved_units <= 600),
  units numeric(10,2) not null check (units >= 0),
  credits numeric(12,2) not null check (credits >= 0),
  latency_ms integer check (latency_ms is null or latency_ms between 0 and 120000),
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  check (units <= reserved_units)
);
create index voice_usage_created_idx on vark_ai_private.voice_usage(created_at);
create index voice_usage_actor_idx on vark_ai_private.voice_usage(actor, created_at desc);
alter table vark_ai_private.voice_usage enable row level security;

-- Tarifas publicadas por Cartesia: Ink-2 en turnos 3 créditos/s, Ink-Whisper 0.5 créditos/s, Sonic 1 crédito/carácter.
create function vark_ai_private.voice_rate(p_kind text) returns numeric language sql immutable set search_path='' as $$
  select case p_kind when 'stt' then 3 when 'batch' then 0.5 when 'tts' then 1 end::numeric;
$$;

-- Reserva antes de llamar a Cartesia. El presupuesto es de toda la cuenta, no de un negocio.
create function vark_ai_private.voice_reserve(p_actor uuid,p_business uuid,p_kind text,p_units numeric,p_budget numeric)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  month_start timestamptz := date_trunc('month', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
  used numeric;
  cost numeric;
  recent integer;
  entry vark_ai_private.voice_usage;
begin
  if p_kind not in ('stt','batch','tts') or p_units is null or p_units <= 0 or p_units > 600
    or p_budget is null or p_budget <= 0 or p_budget > 100000 then
    raise exception using errcode='22023', message='Invalid voice reservation';
  end if;
  perform 1 from public.business_members m where m.business_id=p_business and m.user_id=p_actor;
  if not found then raise exception using errcode='42501', message='Business unavailable'; end if;
  -- Un solo cálculo a la vez para toda la cuenta: evita que dos reservas simultáneas excedan el presupuesto.
  perform pg_advisory_xact_lock(hashtextextended('vark-voice-budget', 0));
  select count(*) into recent from vark_ai_private.voice_usage
    where actor=p_actor and kind=p_kind and created_at > now() - interval '1 minute';
  if recent >= (case p_kind when 'tts' then 12 else 6 end) then
    raise exception using errcode='PT429', message='Voice rate limit';
  end if;
  cost := ceil(p_units * vark_ai_private.voice_rate(p_kind) * 100) / 100;
  select coalesce(sum(credits),0) into used from vark_ai_private.voice_usage where created_at >= month_start;
  if used + cost > p_budget then raise exception using errcode='PT402', message='Voice budget exhausted'; end if;
  insert into vark_ai_private.voice_usage(actor,business,kind,reserved_units,units,credits)
    values (p_actor,p_business,p_kind,p_units,p_units,cost) returning * into entry;
  return jsonb_build_object('id',entry.id,'credits',cost,'remaining',p_budget-used-cost);
end;
$$;

-- Ajusta una reserva al consumo medido. Solo puede bajar y solo una vez.
create function vark_ai_private.voice_settle(p_id uuid,p_actor uuid,p_units numeric,p_latency integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare entry vark_ai_private.voice_usage;
begin
  update vark_ai_private.voice_usage set units=least(reserved_units,greatest(0,coalesce(p_units,reserved_units))),
      credits=ceil(least(reserved_units,greatest(0,coalesce(p_units,reserved_units))) * vark_ai_private.voice_rate(kind) * 100) / 100,
      latency_ms=case when p_latency between 0 and 120000 then p_latency end, settled_at=now()
    where id=p_id and actor=p_actor and settled_at is null returning * into entry;
  if not found then return null; end if;
  return jsonb_build_object('id',entry.id,'units',entry.units,'credits',entry.credits);
end;
$$;

create function vark_ai_private.voice_month(p_budget numeric) returns jsonb
language sql security definer set search_path='' as $$
  select jsonb_build_object('used',coalesce(sum(credits),0),'budget',p_budget,
    'stt_seconds',coalesce(sum(units) filter (where kind='stt'),0),'batch_seconds',coalesce(sum(units) filter (where kind='batch'),0),
    'tts_characters',coalesce(sum(units) filter (where kind='tts'),0),
    'avg_tts_ms',round(avg(latency_ms) filter (where kind='tts')),'avg_stt_ms',round(avg(latency_ms) filter (where kind='stt')))
  from vark_ai_private.voice_usage
  where created_at >= date_trunc('month', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
$$;

create function public.voice_reserve(p_actor uuid,p_business uuid,p_kind text,p_units numeric,p_budget numeric) returns jsonb
language sql set search_path='' as $$ select vark_ai_private.voice_reserve(p_actor,p_business,p_kind,p_units,p_budget); $$;
create function public.voice_settle(p_id uuid,p_actor uuid,p_units numeric,p_latency integer) returns jsonb
language sql set search_path='' as $$ select vark_ai_private.voice_settle(p_id,p_actor,p_units,p_latency); $$;
create function public.voice_month(p_budget numeric) returns jsonb
language sql set search_path='' as $$ select vark_ai_private.voice_month(p_budget); $$;

revoke all on vark_ai_private.voice_usage from public, anon, authenticated, service_role;
revoke all on function vark_ai_private.voice_rate(text), vark_ai_private.voice_reserve(uuid,uuid,text,numeric,numeric),
  vark_ai_private.voice_settle(uuid,uuid,numeric,integer), vark_ai_private.voice_month(numeric),
  public.voice_reserve(uuid,uuid,text,numeric,numeric), public.voice_settle(uuid,uuid,numeric,integer), public.voice_month(numeric)
  from public, anon, authenticated, service_role;
grant execute on function vark_ai_private.voice_reserve(uuid,uuid,text,numeric,numeric),
  vark_ai_private.voice_settle(uuid,uuid,numeric,integer), vark_ai_private.voice_month(numeric),
  public.voice_reserve(uuid,uuid,text,numeric,numeric), public.voice_settle(uuid,uuid,numeric,integer), public.voice_month(numeric)
  to service_role;
commit;
