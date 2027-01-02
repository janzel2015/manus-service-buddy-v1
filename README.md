# Service Buddy AI

Repository: https://github.com/janzel2015/manus-service-buddy-v1
Production site: https://manus-service-buddy-v1-sandy.vercel.app/
Main development branch: `main`

## Approved customer UI baseline — do not lose

The customer-facing UI currently approved by the client must be preserved. Future customer-side work should improve functionality without redesigning or replacing the existing visual design.

### Baseline checkpoint (before further customer-side changes)

- Repository: https://github.com/janzel2015/manus-service-buddy-v1
- Branch: `main`
- Baseline commit: `ffdc5479627da63dff012a40db9a71b1a6313a5f`
- Commit URL: https://github.com/janzel2015/manus-service-buddy-v1/commit/ffdc5479627da63dff012a40db9a71b1a6313a5f
- Backup branch: `backup/customer-ui-original-2026-12-16`
- Backup branch URL: https://github.com/janzel2015/manus-service-buddy-v1/tree/backup/customer-ui-original-2026-12-16

This checkpoint includes the current project state, including the existing customer UI and the Super Admin work committed up to this point. Use it as the recovery point if later changes need to be undone.

### Restore the baseline

To restore the repository's `main` branch to this exact checkpoint from a local clone:

```bash
git fetch origin
git switch main
git reset --hard ffdc5479627da63dff012a40db9a71b1a6313a5f
git push --force-with-lease origin main
```

**Warning:** The reset and force push discard later commits from the `main` branch history. Prefer reverting individual commits when possible. The backup branch remains available as a reference.

## Customer UI preservation rules

- Keep the original homepage layout, colors, gradients, fonts, typography, icons, cards, navigation, and animations.
- Do not redesign or replace the approved customer homepage.
- Make existing search, categories, merchant profiles, galleries, booking, login gates, and account actions functional within the current design.
- Any genuinely new customer screen must reuse the existing Service Buddy AI visual language.
- Preserve responsive behavior on mobile and desktop.

## Project notes

- Customer browsing should remain available to guests.
- Require customer authentication for protected actions such as booking and other account-based interactions.
- Merchant and Super Admin experiences remain separate from the customer experience.


## Customer-side functionality status

The approved customer interface remains the visual baseline. Customer-side improvements are additive and should not replace the existing home design.

Already implemented in the customer flow:
- Guest browsing of active merchants, service details, and public galleries.
- Merchant profile dialog with service pricing, verification indicator, and public portfolio.
- Full-screen gallery viewer with swipe, arrow, and keyboard navigation.
- Google OAuth authentication gate before customer booking and calling.
- Server-side booking endpoint that validates the Supabase session and verifies that the selected merchant service is active.
- Category-based provider discovery.

Added:
- Customer Favorites in the existing side drawer.
- Favorites list with remove action; favorite management entry points are being refined to avoid changing merchant card layout.
- Favorites persist in local browser storage on the current device; they are not yet synchronized across devices or customer accounts.

Not yet implemented as a complete customer feature:
- Authenticated customer booking history/status page and customer notifications.
- In-app customer/merchant messaging.
- Customer-submitted reviews and ratings.
- Server-synchronized favorites.

Do not represent these pending items as complete until their database schema, authorization, UI, and end-to-end tests are implemented.


## Platform development checkpoint — 2027-01-01

### Merchant-side improvements

- Merchant profile onboarding and editing save business details through the authenticated merchant API.
- New merchant directory records remain inactive until an administrator activates them; merchants are not automatically published.
- Merchant gallery captions and ordering can be updated by the owning merchant under the gallery RLS policy.
- Merchant booking management supports the permitted booking status transitions and checks merchant ownership.
- Customer booking records are associated with the authenticated customer account. Customer history and cancellation requests are scoped to that account, with legacy email fallback only for older records that have no auth-user ID.
- The public merchant directory does not expose merchant email addresses.

### Super Admin dashboard

- Separate Super Admin sign-in and dashboard; no Super Admin sign-in link is exposed in the normal customer app.
- Dashboard sections include merchant accounts, customer accounts, bookings, service categories, merchant gallery moderation, audit activity, and administrator memberships.
- Server-side role and permission checks protect administrative actions.
- Merchant verification is restricted to Super Admin.
- Audit log and administrator membership records are restricted to Super Admin.
- Gallery moderation is restricted to Super Admin.

### Merchant gallery moderation

Migrations:
- `supabase/migrations/20270101000300_add_gallery_moderation.sql`
- `supabase/migrations/20270102000100_guard_merchant_gallery_moderation.sql`

**Database migration status:** Both gallery moderation migrations were applied in Supabase by the project owner on 2027-01-02.

- Adds `is_approved`, `moderation_note`, `reviewed_by`, and `reviewed_at` to `public.merchant_gallery`.
- Existing gallery records are preserved as approved during rollout; new gallery records default to pending approval.
- Public gallery reads are limited to approved images belonging to active merchants.
- Merchants can read their own gallery records, including items awaiting moderation.
- Super Admin can review the gallery queue and approve or reject images. Rejection supports an optional moderation note.
- Moderation decisions are written to `platform_admin_audit_logs`; the dashboard reports if an audit write fails.
- Merchant gallery UI shows whether each image is approved, pending, or rejected.
- A database trigger forces direct client uploads to pending and prevents authenticated or anonymous clients from changing `is_approved`, `moderation_note`, `reviewed_by`, or `reviewed_at`. Trusted service-role moderation remains available to the Super Admin API.
- The merchant upload flow does not send an approval flag; the database default and trigger keep new items pending.

**Verification completed:** The matching Vercel production deployment reached `READY`; the public merchant directory endpoint returned HTTP 200; the Super Admin gallery endpoint returned HTTP 401 without a session; and no production warning/error logs were returned for the inspected 30-minute window.

**Database trigger regression test:** Run `supabase/tests/gallery_moderation_guard_test.sql` in the Supabase SQL Editor. It runs inside a transaction and rolls back its temporary row. It checks anonymous insert, authenticated approval attempts, and trusted service-role moderation.

**End-to-end database verification still required:** Test a real merchant upload, confirm it is hidden from customer gallery results while pending, approve it as Super Admin, confirm it becomes public, then reject it and confirm it is hidden again. Also verify with a signed-in non-Super Admin account that the moderation queue and action remain forbidden. These account-level tests require real Supabase sessions and have not been claimed as passed.

### Authentication and customer flow notes

- Customer sign-in preference: Google OAuth.
- Guests may browse the public merchant directory and approved galleries.
- Protected actions such as booking and calling require customer authentication.
- Do not treat a successful deployment or syntax check as proof that Google OAuth and booking have passed an end-to-end account test.

### Deployment and release discipline

- GitHub repository: https://github.com/janzel2015/manus-service-buddy-v1
- Production URL: https://manus-service-buddy-v1-sandy.vercel.app/
- Main branch: `main`
- Push completed code to `main`, then verify the matching Vercel production deployment reaches `READY`.
- Apply each new Supabase migration in the Supabase SQL Editor before relying on database-dependent features.
- Preserve the approved customer UI. Do not redesign existing pages or alter merchant card styling unless explicitly requested.

### Merchant gallery ownership hardening (2027-01-02)
- Merchant gallery caption edits and sort-order changes now resolve the signed-in merchant and include both the gallery row ID and that merchant's directory ID in every update filter.
- Email-based fallback lookup for a merchant directory record is limited to unclaimed rows (auth_user_id IS NULL), matching the server-side profile-linking rule and preventing the client helper from selecting another account's already-linked record.
- These client-side ownership filters are defense in depth; Supabase RLS remains required for direct Data API protection.
- Production deployment and public/unauthenticated API checks are recorded separately; authenticated merchant gallery actions still require a real merchant session for end-to-end verification.

### Merchant booking authorization hardening (2027-01-02)
- The booking API now fails closed if the merchant-directory ownership lookup fails, instead of treating a database lookup error as a customer account.
- Accounts marked as merchants in user/app metadata but without a linked merchant directory row are denied booking access until their merchant profile is linked. This prevents them from falling through to customer booking listing or cancellation paths.
- Linked merchants continue to access only bookings filtered to their own merchant ID; customer booking ownership and status-transition rules are unchanged.
- Static source review completed; authenticated merchant/customer booking flows still require real account sessions for end-to-end verification.

### Customer favorites privacy hardening (2027-01-02)
- The authenticated favorites endpoint now returns only public merchant profile fields and no longer includes merchant email addresses. Customer ownership remains scoped to the authenticated Supabase user ID.
### Merchant gallery storage privacy hardening (2027-01-02)
- The `merchant-public-gallery` storage bucket is changed to private by migration `supabase/migrations/20270102000200_private_merchant_gallery_storage.sql`.
- Customer directory and Super Admin moderation APIs now generate short-lived signed image URLs; merchant dashboard previews use owner-scoped signed URLs.
- **Database migration status:** The project owner confirmed this migration was applied in Supabase on 2027-01-02. Existing gallery database rows and object paths are preserved.
- After applying the migration, verify approved images load for customers, pending/rejected images remain hidden from customers, merchants can preview their own pending items, and Super Admin can preview and moderate all gallery items.


### Merchant API request-size hardening (2027-01-02)
- Merchant profile and private messaging JSON request bodies are limited to 16 KiB, including requests already parsed by the hosting runtime.
- Oversized requests receive HTTP 413; malformed JSON receives HTTP 400 instead of being silently treated as an empty request.
- This is an API input limit only; image uploads continue through Supabase Storage with the bucket-specific MIME and file-size restrictions documented above.

### Production reliability and discovery fixes (2027-01-02)

- The Vercel static build allowlist now copies the existing empty-states, ai-chat-card, ai-search-narrow, notifications, analytics, and merchant onboarding JavaScript/CSS files that are referenced by the homepage. These files existed in the repository but were omitted from the generated dist/ output.
- The web app manifest now uses the neutral Service Buddy AI name and description instead of the sample Kap Carpentry branding.
- AI Search no longer displays a hard-coded Dauis, Bohol location. When a visitor explicitly taps the location control and grants browser permission, the app resolves the current city and passes it to the existing merchant directory city filter. If location permission or lookup is unavailable, the UI reports that location is unavailable and search remains usable without a location filter.
- No active frontend reference to /api/categories was found. Service categories are currently supplied by the app's existing category data, so a duplicate endpoint was not added.
- A lightweight /api/health check is routed through the existing merchant API function using a Vercel rewrite. This avoids adding another serverless function and exceeding the Vercel Hobby plan's 12-function deployment limit. The endpoint reports only whether required server-side Supabase configuration is present; it does not expose credentials.
- RLS policy source review: public access is limited to active merchant/category/service directory reads and approved gallery rows; bookings and favorites revoke direct anon/authenticated table access; AI poster records and objects are owner-scoped; private messages are participant-scoped; merchant gallery moderation fields are guarded by the database trigger. This is a source-level review, not a live Supabase policy test. Run the SQL regression tests and verify with real anon, customer, merchant, and admin sessions before treating RLS as fully validated.
