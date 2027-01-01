-- Bind customer bookings to immutable Supabase Auth user IDs.
-- Existing bookings are backfilled by verified account email where possible.

alter table public.bookings
  add column if not exists customer_auth_user_id uuid
  references auth.users(id) on delete set null;

update public.bookings b
set customer_auth_user_id = u.id
from auth.users u
where b.customer_auth_user_id is null
  and b.customer_email is not null
  and lower(b.customer_email) = lower(u.email);

create index if not exists bookings_customer_auth_created_idx
  on public.bookings (customer_auth_user_id, created_at desc);

comment on column public.bookings.customer_auth_user_id is
  'Supabase Auth owner for customer booking access; email fallback is retained only for legacy rows that could not be backfilled.';
