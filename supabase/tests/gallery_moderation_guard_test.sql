-- Regression test for merchant_gallery moderation trigger.
-- Run in Supabase SQL Editor. The transaction is rolled back; no test row is retained.
begin;

select set_config('request.jwt.claim.role', 'anon', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);

do $$
declare
  v_merchant_id uuid;
  v_gallery_id uuid;
  v_is_approved boolean;
  v_note text;
  v_reviewed_by uuid;
  v_reviewed_at timestamptz;
begin
  select id into v_merchant_id
  from public.merchants
  order by created_at asc
  limit 1;

  if v_merchant_id is null then
    raise exception 'Gallery moderation test needs at least one merchant row.';
  end if;

  -- Attempt to create an already-approved image as an anonymous client.
  insert into public.merchant_gallery (
    merchant_id, image_url, caption, sort_order,
    is_approved, moderation_note, reviewed_by, reviewed_at
  ) values (
    v_merchant_id,
    'https://example.invalid/gallery-moderation-trigger-test.png',
    'Temporary moderation trigger test',
    0,
    true,
    'client supplied note',
    null,
    now()
  )
  returning id into v_gallery_id;

  select is_approved, moderation_note, reviewed_by, reviewed_at
  into v_is_approved, v_note, v_reviewed_by, v_reviewed_at
  from public.merchant_gallery
  where id = v_gallery_id;

  if v_is_approved is distinct from false
     or v_note is not null
     or v_reviewed_by is not null
     or v_reviewed_at is not null then
    raise exception 'FAIL: anonymous INSERT changed moderation fields.';
  end if;

  -- Attempt to approve the pending row as an authenticated client.
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated"}', true);

  update public.merchant_gallery
  set is_approved = true,
      moderation_note = 'merchant attempted approval',
      reviewed_at = now()
  where id = v_gallery_id;

  select is_approved, moderation_note, reviewed_by, reviewed_at
  into v_is_approved, v_note, v_reviewed_by, v_reviewed_at
  from public.merchant_gallery
  where id = v_gallery_id;

  if v_is_approved is distinct from false
     or v_note is not null
     or v_reviewed_by is not null
     or v_reviewed_at is not null then
    raise exception 'FAIL: authenticated UPDATE changed moderation fields.';
  end if;

  -- Confirm the trusted server role can still perform a moderation decision.
  perform set_config('request.jwt.claim.role', 'service_role', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);

  update public.merchant_gallery
  set is_approved = true,
      moderation_note = 'trusted service-role test',
      reviewed_at = now()
  where id = v_gallery_id;

  select is_approved, moderation_note
  into v_is_approved, v_note
  from public.merchant_gallery
  where id = v_gallery_id;

  if v_is_approved is distinct from true
     or v_note is distinct from 'trusted service-role test' then
    raise exception 'FAIL: service_role could not update moderation fields.';
  end if;

  raise notice 'PASS: anon insert forced pending; authenticated approval blocked; service_role approval allowed.';
end;
$$;

rollback;
