-- Customer favorites table for server-synced favorites across devices.
create table if not exists public.customer_favorites (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (customer_id, merchant_id)
);

create index if not exists customer_favorites_customer_idx
  on public.customer_favorites(customer_id, created_at desc);

alter table public.customer_favorites enable row level security;

revoke all on public.customer_favorites from anon, authenticated;
grant all on public.customer_favorites to service_role;
