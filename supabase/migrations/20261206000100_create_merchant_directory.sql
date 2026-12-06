-- Service Buddy merchant directory
-- Apply in Supabase SQL Editor before running seed.sql.

create extension if not exists pgcrypto;

create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.merchants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category_id uuid references public.service_categories(id) on delete set null,
  description text,
  contact_name text,
  email text,
  phone text,
  address text,
  city text not null,
  province text not null default 'Negros Occidental',
  country text not null default 'Philippines',
  logo_url text,
  cover_image_url text,
  is_verified boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.merchant_services (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  name text not null,
  description text,
  price numeric(12,2),
  price_unit text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (merchant_id, name)
);

create index if not exists merchants_city_active_idx on public.merchants (city, is_active);
create index if not exists merchants_category_idx on public.merchants (category_id);
create index if not exists merchant_services_merchant_active_idx on public.merchant_services (merchant_id, is_active);

alter table public.service_categories enable row level security;
alter table public.merchants enable row level security;
alter table public.merchant_services enable row level security;

drop policy if exists "Public can read categories" on public.service_categories;
create policy "Public can read categories"
  on public.service_categories for select
  using (true);

drop policy if exists "Public can read active merchants" on public.merchants;
create policy "Public can read active merchants"
  on public.merchants for select
  using (is_active = true);

drop policy if exists "Public can read active merchant services" on public.merchant_services;
create policy "Public can read active merchant services"
  on public.merchant_services for select
  using (is_active = true and exists (
    select 1 from public.merchants m
    where m.id = merchant_id and m.is_active = true
  ));

grant select on public.service_categories, public.merchants, public.merchant_services to anon, authenticated;
