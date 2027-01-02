-- Keep merchant portfolio objects private; public visibility is granted only through short-lived signed URLs for approved gallery rows.
update storage.buckets
set public = false,
    file_size_limit = 12582912,
    allowed_mime_types = array['image/jpeg','image/png','image/webp']
where id = 'merchant-public-gallery';

drop policy if exists "Merchants can read their own published portfolio images" on storage.objects;
create policy "Merchants can read their own published portfolio images"
on storage.objects for select to authenticated
using (
  bucket_id = 'merchant-public-gallery'
  and (storage.foldername(name))[1] in (
    select m.id::text
    from public.merchants m
    where m.auth_user_id = auth.uid()
       or (m.auth_user_id is null and lower(m.email) = lower((select auth.jwt() ->> 'email')))
  )
);

-- Existing merchant_gallery.image_url values remain unchanged. The API extracts their object paths
-- and returns short-lived signed URLs only for rows allowed by the relevant API authorization.