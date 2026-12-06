# Supabase merchant directory

1. Open the Supabase project SQL Editor.
2. Run `migrations/20261206000100_create_merchant_directory.sql`.
3. Run `seed.sql` to insert 30 fictional demo merchants and sample services. The seed can be re-run safely.
4. In Vercel Project Settings → Environment Variables, add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_SECRET_KEY`) for the server-side API. Never expose this key in browser JavaScript or use it as a `VITE_` variable.
5. Redeploy after setting environment variables.

The public directory endpoint is `GET /api/merchants`. Optional query parameters: `search`, `city`, `category` (category slug), and `limit` (1–100).

Demo merchant names, contact details, and prices are fictional placeholders. They are not verified service providers; replace them before production use.
