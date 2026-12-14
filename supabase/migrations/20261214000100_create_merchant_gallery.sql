-- Merchant portfolio gallery: public images shown on provider cards and booking profiles.
create table if not exists public.merchant_gallery (
 id uuid primary key default gen_random_uuid(),
 merchant_id uuid not null references public.merchants(id) on delete cascade,
 image_url text not null,
 caption text,
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 constraint merchant_gallery_image_url_length check (char_length(image_url) between 8 and 2048),
 constraint merchant_gallery_caption_length check (caption is null or char_length(caption) <= 160)
);
create index if not exists merchant_gallery_merchant_sort_idx on public.merchant_gallery (merchant_id, sort_order, created_at);
alter table public.merchant_gallery enable row level security;
drop policy if exists "Public can read active merchant galleries" on public.merchant_gallery;
create policy "Public can read active merchant galleries" on public.merchant_gallery for select
 using (exists (select 1 from public.merchants m where m.id = merchant_id and m.is_active = true));
grant select on public.merchant_gallery to anon, authenticated;
