-- Gallery moderation for merchant portfolio images.
-- Existing public portfolio items remain visible; all newly added images require approval.
alter table public.merchant_gallery
  add column if not exists is_approved boolean not null default false,
  add column if not exists moderation_note text,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

update public.merchant_gallery set is_approved = true where reviewed_at is null and is_approved = false;

drop policy if exists "Public can read active merchant galleries" on public.merchant_gallery;
create policy "Public can read approved active merchant galleries"
  on public.merchant_gallery for select
  using (
    is_approved = true
    and exists (select 1 from public.merchants m where m.id = merchant_id and m.is_active = true)
  );

drop policy if exists "Merchants can read their own gallery including pending" on public.merchant_gallery;
create policy "Merchants can read their own gallery including pending"
  on public.merchant_gallery for select to authenticated
  using (exists (
    select 1 from public.merchants m
    where m.id = merchant_id
      and (m.auth_user_id = auth.uid()
        or (m.auth_user_id is null and lower(m.email) = lower((select auth.jwt() ->> 'email'))))
  ));

grant select (id, merchant_id, image_url, caption, sort_order, is_approved, moderation_note, reviewed_at, created_at)
  on public.merchant_gallery to anon, authenticated;
