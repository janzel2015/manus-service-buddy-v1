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
