-- El concepto ausente se almacena como cadena vacía. Fiado, push y enlace conservan su requisito.
begin;

alter table public.checkout_items drop constraint checkout_items_concept_check,
  add constraint checkout_items_concept_check
    check (char_length(concept) <= 120 and (concept = '' or concept ~ '[^[:space:]]'));

alter table public.pey_qr_attempts drop constraint pey_qr_attempts_concept_check,
  add constraint pey_qr_attempts_concept_check check (char_length(concept) <= 40);

alter table public.vark_pay_presentations drop constraint vark_pay_presentations_concept_check,
  add constraint vark_pay_presentations_concept_check
    check (char_length(concept) <= 40 and btrim(concept) = concept and (channel = 'qr' or concept <> ''));

-- Solo los borradores del formulario tradicional guardan hasta 30 partidas para revisar su huella.
alter table vark_ai_private.proposals drop constraint proposals_payload_check,
  add constraint proposals_payload_check check (
    jsonb_typeof(payload) = 'object' and octet_length(payload::text) <=
      case when kind = 'checkout' and payload->>'method' = 'codi' and payload ? 'manualItems'
        then 24000 else 3500 end
  );

create or replace function vark_checkout_private.create_checkout(
  p_business_id uuid, p_request_id uuid, p_modality text, p_items jsonb,
  p_client_id uuid, p_notes text, p_due_date date, p_received_amount text
) returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_notes text := nullif(btrim(p_notes), '');
  v_items jsonb := '[]'::jsonb;
  v_item jsonb;
  v_concept text;
  v_quantity integer;
  v_price numeric(14,2);
  v_total numeric := 0;
  v_received numeric(14,2);
  v_operation uuid;
  v_debt uuid;
  v_fingerprint bytea;
  v_stored_fingerprint bytea;
  v_stored_user uuid;
begin
  if v_user is null or coalesce(auth.jwt() ->> 'is_anonymous', 'false') = 'true'
    or not exists (
      select 1 from public.business_members m
      where m.business_id = p_business_id and m.user_id = v_user
    ) then
    raise exception using errcode = '42501', message = 'Checkout access denied';
  end if;

  if p_request_id is null or p_modality is null or p_modality not in ('cash', 'credit')
    or char_length(v_notes) > 500
    or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Invalid checkout';
  end if;
  if jsonb_array_length(p_items) not between 1 and 30 then
    raise exception using errcode = '22023', message = 'Invalid item count';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_concept := regexp_replace(btrim(v_item ->> 'concept'), '[[:space:]]+', ' ', 'g');
    v_concept := coalesce(btrim(v_concept), '');
    if char_length(v_concept) > 120 or (p_modality = 'credit' and v_concept = '')
      or (v_item ? 'concept' and jsonb_typeof(v_item->'concept') not in ('null','string'))
      or coalesce(v_item ->> 'quantity', '') !~ '^[1-9][0-9]{0,2}$'
      or coalesce(v_item ->> 'unit_price', '') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
      raise exception using errcode = '22023', message = 'Invalid item';
    end if;
    v_quantity := (v_item ->> 'quantity')::integer;
    v_price := (v_item ->> 'unit_price')::numeric;
    if v_price <= 0 then
      raise exception using errcode = '22023', message = 'Invalid unit price';
    end if;
    v_total := v_total + v_price * v_quantity;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'concept', v_concept, 'unit_price', v_price, 'quantity', v_quantity
    ));
  end loop;
  if v_total > 999999999999.99 then
    raise exception using errcode = '22023', message = 'Invalid total';
  end if;

  if p_modality = 'credit' then
    if p_client_id is null or p_due_date is null or p_due_date not between date '1000-01-01' and date '9999-12-31'
      or p_received_amount is not null then
      raise exception using errcode = '22023', message = 'Credit requires customer and due date';
    end if;
  else
    if p_due_date is not null or coalesce(p_received_amount, '') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
      raise exception using errcode = '22023', message = 'Invalid cash amount';
    end if;
    v_received := p_received_amount::numeric;
    if v_received < v_total then
      raise exception using errcode = '22023', message = 'Insufficient cash';
    end if;
  end if;

  v_fingerprint := sha256(convert_to(jsonb_build_array(
    p_modality, p_client_id, v_notes, p_due_date, v_received, v_items
  )::text, 'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(p_business_id::text || ':' || p_request_id::text, 0));
  select o.id, o.request_fingerprint, o.created_by
    into v_operation, v_stored_fingerprint, v_stored_user
    from public.checkout_operations o where o.business_id = p_business_id and o.request_id = p_request_id;
  if found then
    if v_stored_user <> v_user or v_stored_fingerprint <> v_fingerprint then
      raise exception using errcode = 'PT409', message = 'Checkout request already used';
    end if;
    return v_operation;
  end if;

  if p_client_id is not null and not exists (
    select 1 from public.customers c where c.business_id = p_business_id and c.id = p_client_id
  ) then
    raise exception using errcode = '42501', message = 'Customer unavailable';
  end if;
  if p_modality = 'credit' then
    insert into public.debts (business_id, client_id, created_by, concept, description, original_amount, due_date)
      values (p_business_id, p_client_id, v_user,
        case when jsonb_array_length(v_items) = 1 then v_items -> 0 ->> 'concept'
          else left(v_items -> 0 ->> 'concept', 100) || ' (' || jsonb_array_length(v_items) || ' conceptos)' end,
        v_notes, v_total, p_due_date)
      returning id into v_debt;
  end if;

  insert into public.checkout_operations
    (business_id, request_id, request_fingerprint, created_by, client_id, debt_id, modality, total_amount, notes)
    values (p_business_id, p_request_id, v_fingerprint, v_user, p_client_id, v_debt, p_modality, v_total, v_notes)
    returning id into v_operation;

  insert into public.checkout_items (business_id, operation_id, position, concept, unit_price, quantity)
    select p_business_id, v_operation, position, item ->> 'concept', (item ->> 'unit_price')::numeric,
      (item ->> 'quantity')::integer from jsonb_array_elements(v_items) with ordinality as i(item, position);

  if p_modality = 'cash' then
    insert into public.checkout_payments (business_id, operation_id, amount, received_amount, verification)
      values (p_business_id, v_operation, v_total, v_received, 'manual');
  end if;

  return v_operation;
end;
$function$;

create or replace function vark_verify_private.make_request(p_business uuid,p_actor uuid,p_key uuid,p_items jsonb,p_client uuid,
  p_debt uuid,p_debt_amount numeric,p_notes text,p_provider text,p_reference text,p_provider_key text,
  p_external text,p_recipient text,p_expires timestamptz) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  prior public.payment_requests%rowtype;
  line jsonb;
  concept text;
  price numeric;
  sale numeric := 0;
  allocated numeric := coalesce(p_debt_amount,0);
  debtor uuid;
  original numeric;
  client uuid := p_client;
  operation uuid;
  result uuid;
  fingerprint bytea;
begin
  perform 1 from public.business_members where business_id=p_business and user_id=p_actor for share;
  if not found then raise exception using errcode='42501',message='Business unavailable'; end if;
  if p_key is null or p_provider is null or p_provider not in ('local','pey')
    or coalesce(char_length(p_reference),0) not between 1 and 128
    or coalesce(char_length(p_provider_key),0) not between 1 and 200
    or coalesce(char_length(p_external),0) not between 1 and 200
    or coalesce(char_length(p_recipient),0) not between 1 and 200
    or char_length(p_notes)>500 or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception using errcode='22023',message='Invalid payment request';
  end if;
  if jsonb_array_length(p_items)>30 or allocated<0 or allocated>999999999999.99
    or trunc(allocated,2)<>allocated or ((p_debt is not null) <> (allocated>0)) then
    raise exception using errcode='22023',message='Invalid allocations';
  end if;
  fingerprint:=sha256(convert_to(jsonb_build_array(p_items,p_client,p_debt,allocated,p_notes,p_provider,p_reference,
    p_provider_key,p_external,p_recipient)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended('verify:'||p_business::text||':'||p_key::text,0));
  select * into prior from public.payment_requests where business_id=p_business and request_key=p_key;
  if found then
    if prior.created_by<>p_actor or prior.fingerprint<>fingerprint then
      raise exception using errcode='PT409',message='Request key already used'; end if;
    return prior.id;
  end if;
  if p_expires is null or not isfinite(p_expires) or p_expires<=now() then
    raise exception using errcode='22023',message='Invalid expiry';
  end if;

  if p_debt is not null then
    select client_id,original_amount into debtor,original from public.debts where business_id=p_business and id=p_debt for update;
    if not found or (client is not null and client<>debtor) then
      raise exception using errcode='42501',message='Debt unavailable';
    end if;
    client:=debtor;
    if allocated>original-coalesce((select sum(amount) from public.debt_payments where business_id=p_business and debt_id=p_debt),0) then
      raise exception using errcode='PT409', message='Allocation exceeds balance';
    end if;
  end if;
  if client is not null and not exists(select 1 from public.customers where business_id=p_business and id=client) then
    raise exception using errcode='42501',message='Customer unavailable';
  end if;

  for line in select value from jsonb_array_elements(p_items) loop
    concept:=coalesce(btrim(line->>'concept'),'');
    if char_length(concept)>120 or (line ? 'concept' and jsonb_typeof(line->'concept') not in ('null','string'))
      or coalesce(line->>'quantity','') !~ '^[1-9][0-9]{0,2}$'
      or coalesce(line->>'unit_price','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?$' then
      raise exception using errcode='22023',message='Invalid line';
    end if;
    price:=(line->>'unit_price')::numeric;
    if price<=0 then raise exception using errcode='22023',message='Invalid price'; end if;
    sale:=sale+price*(line->>'quantity')::int;
  end loop;
  if sale+allocated not between 0.01 and 999999999999.99 then
    raise exception using errcode='22023',message='Invalid total';
  end if;
  if sale>0 then
    insert into public.checkout_operations(business_id,request_id,request_fingerprint,created_by,client_id,modality,total_amount,notes)
      values(p_business,gen_random_uuid(),fingerprint,p_actor,client,'codi',sale,nullif(p_notes,'')) returning id into operation;
    insert into public.checkout_items(business_id,operation_id,position,concept,unit_price,quantity)
      select p_business,operation,n,case when coalesce(item->>'concept','') !~ '[^[:space:]]' then '' else btrim(item->>'concept') end,(item->>'unit_price')::numeric,(item->>'quantity')::int
      from jsonb_array_elements(p_items) with ordinality as parts(item,n);
  end if;
  insert into public.payment_requests(business_id,created_by,request_key,fingerprint,client_id,operation_id,debt_id,
    sale_amount,debt_amount,provider,reference,provider_key,external_request,recipient,expires_at)
    values(p_business,p_actor,p_key,fingerprint,client,operation,p_debt,sale,allocated,p_provider,p_reference,p_provider_key,
      p_external,p_recipient,p_expires) returning id into result;
  return result;
end;
$$;

create or replace function vark_verify_private.begin_pey_qr_with_credentials(p_business uuid, p_actor uuid, p_key uuid, p_items jsonb, p_client uuid,
  p_debt uuid, p_debt_amount numeric, p_notes text, p_bank_account text, p_concept text,
  p_expiration integer, p_max_amount numeric, p_mode text, p_fingerprint text)
returns table(request_id uuid, claimed boolean, status text, num_ref text, amount text, concept text, expiration_seconds integer)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  account public.payment_receiving_accounts%rowtype;
  prior public.payment_requests%rowtype;
  attempt public.pey_qr_attempts%rowtype;
  reference text;
  recipient text;
  created uuid;
  total numeric;
  binding_key text;
begin
  if p_key is null or p_expiration is distinct from 360
    or p_concept is null or char_length(p_concept) > 40
    or p_max_amount is null or p_max_amount not between 0.01 and 1000
    or p_max_amount <> trunc(p_max_amount, 2) then
    raise exception using errcode = '22023', message = 'Invalid provider request';
  end if;
  select * into account from public.payment_receiving_accounts a
    where a.business_id = p_business and a.provider = 'pey' for share;
  if not found or not account.live_enabled or account.receiving_mode is distinct from p_mode
    or (p_mode = 'explicit' and account.codi_status is distinct from 'ACTIVE')
    or account.credential_binding_id is null or account.credential_fingerprint is distinct from p_fingerprint
    or account.bank_account_id is distinct from p_bank_account then
    raise exception using errcode = '42501', message = 'Receiving account unavailable';
  end if;

  binding_key := 'pey-binding:' || account.credential_binding_id::text;

  -- Mismo candado que make_request(): serializa reintentos con la misma clave.
  perform pg_advisory_xact_lock(hashtextextended('verify:' || p_business::text || ':' || p_key::text, 0));
  select * into prior from public.payment_requests r where r.business_id = p_business and r.request_key = p_key;
  if found then
    select * into attempt from public.pey_qr_attempts t where t.request_id = prior.id;
    if prior.provider <> 'pey' or not found
      or attempt.receiving_mode is distinct from account.receiving_mode
      or attempt.default_binding_id is distinct from account.default_binding_id
      or attempt.api_key_id is not null or prior.provider_key is distinct from binding_key
      or attempt.bank_account_id is distinct from account.bank_account_id
      or attempt.concept is distinct from p_concept or attempt.expiration_seconds is distinct from p_expiration then
      raise exception using errcode = 'PT409', message = 'Request key already used';
    end if;
    -- Comprueba autoría y contenido con la huella original.
    perform vark_verify_private.make_request(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount, p_notes,
      'pey', prior.reference, prior.provider_key, 'awaiting:' || prior.reference, prior.recipient, prior.expires_at);
    return query select prior.id, false, attempt.status, attempt.num_ref, prior.amount::text, attempt.concept, attempt.expiration_seconds;
    return;
  end if;

  -- Referencia interna que nunca se envía como bankAccountId.
  recipient := case p_mode when 'api_key_default' then 'pey-default:' || account.default_binding_id::text
    else account.bank_account_id end;
  reference := nextval('vark_verify_private.pey_num_ref')::text;
  -- El vencimiento interno cubre la latencia de creación; un pago posterior queda en revisión.
  created := vark_verify_private.make_request(p_business, p_actor, p_key, p_items, p_client, p_debt, p_debt_amount, p_notes,
    'pey', reference, binding_key, 'awaiting:' || reference, recipient,
    now() + make_interval(secs => p_expiration + 60));
  select r.amount into total from public.payment_requests r where r.id = created;
  if total > p_max_amount then
    raise exception using errcode = 'PT422', message = 'Amount above pilot limit';
  end if;
  insert into public.pey_qr_attempts(request_id, business_id, num_ref, api_key_id, bank_account_id, concept,
    expiration_seconds, receiving_mode, default_binding_id, credential_binding_id)
    values (created, p_business, reference, null, account.bank_account_id, p_concept,
      p_expiration, account.receiving_mode, account.default_binding_id, account.credential_binding_id);
  return query select created, true, 'started'::text, reference, total::text, p_concept, p_expiration;
end;
$$;

commit;
