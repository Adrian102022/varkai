begin;

create table public.pey_webhook_events (
  webhook_id text primary key check (char_length(webhook_id) between 1 and 200),
  transaction_id text not null unique check (transaction_id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  event_type text not null check (event_type in ('codi.qr.payment_received', 'codi.pn.payment_received')),
  amount numeric not null check (amount > 0 and amount <= 999999999999.99 and amount = trunc(amount, 2)),
  paid_at timestamptz not null check (isfinite(paid_at) and paid_at > 'epoch'::timestamptz),
  bank_reference text not null check (char_length(bank_reference) between 1 and 128 and bank_reference ~ '[^[:space:]]'),
  processing_status text not null default 'pending' check (processing_status = 'pending'),
  received_at timestamptz not null default now()
);

alter table public.pey_webhook_events enable row level security;

revoke all on public.pey_webhook_events from public, anon, authenticated, service_role;
grant select on public.pey_webhook_events to service_role;
grant insert (webhook_id, transaction_id, event_type, amount, paid_at, bank_reference)
  on public.pey_webhook_events to service_role;

commit;
