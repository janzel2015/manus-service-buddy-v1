-- Merchant profile photos are stored in a public bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('merchant-avatars', 'merchant-avatars', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Merchants can upload their own profile photos" on storage.objects;
create policy "Merchants can upload their own profile photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'merchant-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Merchants can update their own profile photos" on storage.objects;
create policy "Merchants can update their own profile photos"
on storage.objects for update to authenticated
using (bucket_id = 'merchant-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'merchant-avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Public can view merchant profile photos" on storage.objects;
create policy "Public can view merchant profile photos"
on storage.objects for select to public
using (bucket_id = 'merchant-avatars');
