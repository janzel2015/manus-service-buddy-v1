-- Service Buddy AI — Super Admin security setup
-- Run in Supabase SQL Editor. Replace the UUID below with your own Auth user ID.
create table if not exists public.platform_admins (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'super_admin' check (role in ('super_admin','admin','moderator','support')),
  permissions jsonb not null default '{"all":true}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.platform_admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null references auth.users(id),
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.platform_admins enable row level security;
alter table public.platform_admin_audit_logs enable row level security;

-- No client-side reads or writes. The server checks membership using the service role
-- after verifying the caller's Supabase access token.
drop policy if exists "No client access to platform admins" on public.platform_admins;
create policy "No client access to platform admins" on public.platform_admins
  for all to anon, authenticated using (false) with check (false);
drop policy if exists "No client access to admin audit logs" on public.platform_admin_audit_logs;
create policy "No client access to admin audit logs" on public.platform_admin_audit_logs
  for all to anon, authenticated using (false) with check (false);

-- IMPORTANT: Replace the UUID with the id from Supabase Dashboard > Authentication > Users.
-- Do not use a user-editable user_metadata role to grant administrator access.
insert into public.platform_admins (auth_user_id, display_name, role, permissions, is_active)
values ('00000000-0000-0000-0000-000000000000', 'Platform Owner', 'super_admin', '{"all":true}'::jsonb, true)
on conflict (auth_user_id) do update
set role = excluded.role, permissions = excluded.permissions, is_active = true;
