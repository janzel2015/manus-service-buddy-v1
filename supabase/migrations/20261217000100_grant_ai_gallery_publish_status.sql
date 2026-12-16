-- Ensure merchants can mark their own private AI poster as published.
-- The existing RLS policy already limits updates to rows owned by auth.uid().
grant update (public_gallery_id) on public.merchant_ai_gallery to authenticated;
