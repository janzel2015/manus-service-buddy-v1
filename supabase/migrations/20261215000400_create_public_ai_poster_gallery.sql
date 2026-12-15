-- Allow merchants to publish selected AI-rendered posters to their customer-facing portfolio.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('merchant-public-gallery', 'merchant-public-gallery', true, 12582912,
  array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 12582912,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

alter table public.merchant_ai_gallery
  add column if not exists public_gallery_id uuid references public.merchant_gallery(id) on delete set null;

drop policy if exists "Merchants can update their AI gallery publish status" on public.merchant_ai_gallery;
create policy "Merchants can update their AI gallery publish status"
  on public.merchant_ai_gallery for update to authenticated
  using (auth_user_id = auth.uid())
  with check (auth_user_id = auth.uid());

drop policy if exists "Merchants can publish to their public gallery" on public.merchant_gallery;
create policy "Merchants can publish to their public gallery"
  on public.merchant_gallery for insert to authenticated
  with check (exists (
    select 1 from public.merchants m
    where m.id = merchant_id
      and (m.auth_user_id = auth.uid()
        or (m.auth_user_id is null and lower(m.email) = lower((select auth.jwt() ->> 'email'))))
  ));

drop policy if exists "Merchants can remove from their public gallery" on public.merchant_gallery;
create policy "Merchants can remove from their public gallery"
  on public.merchant_gallery for delete to authenticated
  using (exists (
    select 1 from public.merchants m
    where m.id = merchant_id
      and (m.auth_user_id = auth.uid()
        or (m.auth_user_id is null and lower(m.email) = lower((select auth.jwt() ->> 'email'))))
  ));

grant insert, delete on public.merchant_gallery to authenticated;

drop policy if exists "Merchants can upload published portfolio images" on storage.objects;
create policy "Merchants can upload published portfolio images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'merchant-public-gallery' and (storage.foldername(name))[1] in (
    select m.id::text from public.merchants m
    where m.auth_user_id = auth.uid()
      or (m.auth_user_id is null and lower(m.email) = lower((select auth.jwt() ->> 'email')))
  ));

drop policy if exists "Merchants can delete published portfolio images" on storage.objects;
create policy "Merchants can delete published portfolio images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'merchant-public-gallery' and (storage.foldername(name))[1] in (
    select m.id::text from public.merchants m
    where m.auth_user_id = auth.uid()
      or (m.auth_user_id is null and lower(m.email) = lower((select auth.jwt() ->> 'email')))
  ));
