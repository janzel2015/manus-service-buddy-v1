-- Link a merchant directory record to the authenticated Supabase account.
-- This lets each merchant update only the directory row linked to their login.

alter table public.merchants
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

create unique index if not exists merchants_auth_user_id_uidx
  on public.merchants (auth_user_id)
  where auth_user_id is not null;

drop policy if exists "Merchants can read their own directory profile" on public.merchants;
create policy "Merchants can read their own directory profile"
  on public.merchants for select to authenticated
  using (
    auth_user_id = auth.uid()
    or (
      auth_user_id is null
      and lower(email) = lower((select auth.jwt() ->> 'email'))
    )
  );

drop policy if exists "Merchants can update their own directory profile" on public.merchants;
create policy "Merchants can update their own directory profile"
  on public.merchants for update to authenticated
  using (
    auth_user_id = auth.uid()
    or (
      auth_user_id is null
      and lower(email) = lower((select auth.jwt() ->> 'email'))
    )
  )
  with check (auth_user_id = auth.uid());

grant select on public.merchants to authenticated;
grant update (auth_user_id, name, email, phone, logo_url)
  on public.merchants to authenticated;
