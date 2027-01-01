-- Allow merchants to edit captions and reorder only their own public gallery rows.
-- This matches the ownership rules used by the existing insert/delete policies.

drop policy if exists "Merchants can update their public gallery" on public.merchant_gallery;
create policy "Merchants can update their public gallery"
  on public.merchant_gallery for update to authenticated
  using (
    exists (
      select 1
      from public.merchants m
      where m.id = merchant_id
        and (
          m.auth_user_id = auth.uid()
          or (
            m.auth_user_id is null
            and lower(m.email) = lower((select auth.jwt() ->> 'email'))
          )
        )
    )
  )
  with check (
    exists (
      select 1
      from public.merchants m
      where m.id = merchant_id
        and (
          m.auth_user_id = auth.uid()
          or (
            m.auth_user_id is null
            and lower(m.email) = lower((select auth.jwt() ->> 'email'))
          )
        )
    )
  );

grant update (caption, sort_order) on public.merchant_gallery to authenticated;
