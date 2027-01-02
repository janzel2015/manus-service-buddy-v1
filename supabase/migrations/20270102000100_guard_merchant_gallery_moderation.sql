-- Prevent merchant and anonymous clients from approving their own public gallery uploads.
-- The trusted Super Admin API uses the Supabase service-role key; SQL migrations/admin
-- operations run outside an end-user JWT and remain able to manage moderation fields.

create or replace function public.guard_merchant_gallery_moderation_fields()
returns trigger
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  request_role text := coalesce(auth.role(), '');
begin
  -- Authenticated merchant/customer sessions and anonymous clients may not
  -- set or change moderation metadata directly through the Supabase Data API.
  if request_role in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.is_approved := false;
      new.moderation_note := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.is_approved := old.is_approved;
      new.moderation_note := old.moderation_note;
      new.reviewed_by := old.reviewed_by;
      new.reviewed_at := old.reviewed_at;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_merchant_gallery_moderation_fields
  on public.merchant_gallery;

create trigger guard_merchant_gallery_moderation_fields
before insert or update on public.merchant_gallery
for each row
execute function public.guard_merchant_gallery_moderation_fields();

comment on function public.guard_merchant_gallery_moderation_fields() is
  'Forces new client uploads to pending and prevents client-side changes to gallery moderation fields. Trusted service-role API and database administrators retain moderation access.';
