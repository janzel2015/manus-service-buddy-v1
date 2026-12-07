-- Customer booking requests for merchant directory.
-- Run this migration in Supabase SQL Editor.

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  merchant_service_id uuid not null references public.merchant_services(id) on delete restrict,
  service_name text not null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  preferred_date date not null,
  preferred_time time not null,
  notes text,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_merchant_created_idx
  on public.bookings (merchant_id, created_at desc);
create index if not exists bookings_status_date_idx
  on public.bookings (status, preferred_date);

alter table public.bookings enable row level security;

-- Booking writes and reads are handled by the server API using the
-- Supabase service-role key. Do not expose this table to anonymous clients.
revoke all on public.bookings from anon, authenticated;
grant all on public.bookings to service_role;
