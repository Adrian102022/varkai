-- VARK Voice · Eliminación del límite mensual interno de 1,000 créditos.
-- Conserva vark_ai_private.voice_usage para observabilidad, auditoría técnica y límite por minuto,
-- permitiendo que ElevenLabs y Cartesia apliquen sus propios límites reales de cuota.
begin;

alter table vark_ai_private.voice_usage
  add column if not exists provider text not null default 'cartesia' check (provider in ('cartesia', 'elevenlabs')),
  add column if not exists model text,
  add column if not exists characters_sent integer check (characters_sent is null or characters_sent >= 0),
  add column if not exists provider_characters integer check (provider_characters is null or provider_characters >= 0),
  add column if not exists status text not null default 'pending' check (status in ('pending', 'ok', 'error', 'timeout', 'aborted')),
  add column if not exists error_code text;

alter table vark_ai_private.voice_usage
  alter column credits set default 0;

update vark_ai_private.voice_usage
set status = 'ok'
where settled_at is not null and status = 'pending';

create index if not exists voice_usage_provider_idx
  on vark_ai_private.voice_usage (provider, created_at desc);

drop function if exists public.voice_reserve(uuid, uuid, text, numeric, numeric);
drop function if exists vark_ai_private.voice_reserve(uuid, uuid, text, numeric, numeric);
drop function if exists public.voice_settle(uuid, uuid, numeric, integer);
drop function if exists vark_ai_private.voice_settle(uuid, uuid, numeric, integer);
drop function if exists public.voice_month(numeric);
drop function if exists vark_ai_private.voice_month(numeric);

-- Registra la solicitud y conserva la protección de solicitudes por minuto sin bloquear por presupuesto mensual.
create function vark_ai_private.voice_reserve(
  p_actor uuid,
  p_business uuid,
  p_kind text,
  p_units numeric,
  p_provider text default 'cartesia',
  p_model text default null,
  p_characters_sent integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent integer;
  entry vark_ai_private.voice_usage;
  safe_units numeric(10, 2);
  safe_provider text := coalesce(nullif(trim(p_provider), ''), 'cartesia');
  safe_model text := nullif(trim(p_model), '');
  safe_chars integer;
begin
  if p_kind not in ('stt', 'batch', 'tts')
     or p_units is null
     or p_units <= 0
     or p_units > 600
     or safe_provider not in ('cartesia', 'elevenlabs') then
    raise exception using errcode = '22023', message = 'Invalid voice usage telemetry';
  end if;

  perform 1
  from public.business_members m
  where m.business_id = p_business and m.user_id = p_actor;
  if not found then
    raise exception using errcode = '42501', message = 'Business unavailable';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('vark-voice-rate:' || p_actor::text || ':' || p_kind, 0));

  select count(*) into recent
  from vark_ai_private.voice_usage
  where actor = p_actor
    and kind = p_kind
    and created_at > now() - interval '1 minute';

  if recent >= (case p_kind when 'tts' then 12 else 6 end) then
    raise exception using errcode = 'PT429', message = 'Voice rate limit';
  end if;

  safe_units := round(p_units::numeric, 2);
  safe_chars := coalesce(p_characters_sent, case when p_kind = 'tts' then p_units::integer else null end);

  insert into vark_ai_private.voice_usage(
    actor, business, kind, provider, model, reserved_units, units, credits, characters_sent, status
  )
  values (
    p_actor, p_business, p_kind, safe_provider, safe_model, safe_units, safe_units, 0, safe_chars, 'pending'
  )
  returning * into entry;

  return jsonb_build_object('id', entry.id, 'provider', entry.provider);
end;
$$;

-- Ajusta la telemetría tras la respuesta del proveedor sin equivalencias artificiales de créditos.
create function vark_ai_private.voice_settle(
  p_id uuid,
  p_actor uuid,
  p_units numeric,
  p_latency integer,
  p_provider_characters integer default null,
  p_status text default 'ok',
  p_error_code text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  entry vark_ai_private.voice_usage;
  safe_status text := case
    when p_status in ('ok', 'error', 'timeout', 'aborted') then p_status
    else 'ok'
  end;
  safe_provider_chars integer := case
    when p_provider_characters is not null and p_provider_characters >= 0 then p_provider_characters
    else null
  end;
begin
  update vark_ai_private.voice_usage
  set units = least(reserved_units, greatest(0, coalesce(p_units, reserved_units))),
      credits = 0,
      latency_ms = case when p_latency between 0 and 120000 then p_latency else null end,
      provider_characters = safe_provider_chars,
      status = safe_status,
      error_code = nullif(trim(p_error_code), ''),
      settled_at = now()
  where id = p_id
    and actor = p_actor
    and settled_at is null
  returning * into entry;

  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'id', entry.id,
    'provider', entry.provider,
    'model', entry.model,
    'units', entry.units,
    'characters_sent', entry.characters_sent,
    'provider_characters', entry.provider_characters,
    'status', entry.status,
    'error_code', entry.error_code
  );
end;
$$;

-- Resumen mensual únicamente informativo (observabilidad y análisis de consumo sin tope local).
create function vark_ai_private.voice_month()
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'requests_total', count(*),
    'tts_ok', count(*) filter (where kind = 'tts' and status = 'ok'),
    'tts_errors', count(*) filter (where kind = 'tts' and status <> 'ok'),
    'stt_seconds', coalesce(sum(units) filter (where kind = 'stt'), 0),
    'batch_seconds', coalesce(sum(units) filter (where kind = 'batch'), 0),
    'tts_characters_sent', coalesce(sum(characters_sent) filter (where kind = 'tts'), 0),
    'tts_provider_characters', coalesce(sum(provider_characters) filter (where kind = 'tts'), 0),
    'avg_tts_ms', round(avg(latency_ms) filter (where kind = 'tts' and status = 'ok')),
    'avg_stt_ms', round(avg(latency_ms) filter (where kind = 'stt' and status = 'ok'))
  )
  from vark_ai_private.voice_usage
  where created_at >= date_trunc('month', now() at time zone 'America/Mexico_City') at time zone 'America/Mexico_City';
$$;

create function public.voice_reserve(
  p_actor uuid,
  p_business uuid,
  p_kind text,
  p_units numeric,
  p_provider text default 'cartesia',
  p_model text default null,
  p_characters_sent integer default null
)
returns jsonb
language sql
set search_path = ''
as $$
  select vark_ai_private.voice_reserve(p_actor, p_business, p_kind, p_units, p_provider, p_model, p_characters_sent);
$$;

create function public.voice_settle(
  p_id uuid,
  p_actor uuid,
  p_units numeric,
  p_latency integer,
  p_provider_characters integer default null,
  p_status text default 'ok',
  p_error_code text default null
)
returns jsonb
language sql
set search_path = ''
as $$
  select vark_ai_private.voice_settle(p_id, p_actor, p_units, p_latency, p_provider_characters, p_status, p_error_code);
$$;

create function public.voice_month()
returns jsonb
language sql
set search_path = ''
as $$
  select vark_ai_private.voice_month();
$$;

revoke all on vark_ai_private.voice_usage from public, anon, authenticated, service_role;
revoke all on function
  vark_ai_private.voice_reserve(uuid, uuid, text, numeric, text, text, integer),
  vark_ai_private.voice_settle(uuid, uuid, numeric, integer, integer, text, text),
  vark_ai_private.voice_month(),
  public.voice_reserve(uuid, uuid, text, numeric, text, text, integer),
  public.voice_settle(uuid, uuid, numeric, integer, integer, text, text),
  public.voice_month()
  from public, anon, authenticated, service_role;

grant execute on function
  vark_ai_private.voice_reserve(uuid, uuid, text, numeric, text, text, integer),
  vark_ai_private.voice_settle(uuid, uuid, numeric, integer, integer, text, text),
  vark_ai_private.voice_month(),
  public.voice_reserve(uuid, uuid, text, numeric, text, text, integer),
  public.voice_settle(uuid, uuid, numeric, integer, integer, text, text),
  public.voice_month()
  to service_role;

notify pgrst, 'reload schema';

commit;
