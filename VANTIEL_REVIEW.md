# VANTIEL — first improvement pass

## What changed
- Reworked the visual system into a dark editorial direction with restrained lavender accents, consistent spacing, responsive grids, focus states and reduced-motion support.
- Rebuilt the homepage hierarchy and added a CSS-only brand visual so the first screen feels like a product rather than a generic landing template.
- Standardized the VANTIEL wordmark and navigation labels across the pages and shared footer.
- Removed a personal Instagram link from the shared product footer.
- Changed the shop page into an honest style-discovery prototype. The previous sample catalog used made-up EGP prices and implied a checkout path despite having no live products or retailer links.
- Changed the plans page to clearly label paid tiers as concepts. Checkout buttons and payment claims are removed until the business and payment setup are actually ready.
- Tightened Supabase profile permissions: signed-in users can read their own profile and update their username, but cannot grant themselves a paid plan by editing profile fields. Server-side billing code remains responsible for plan changes.
- Updated deployment notes to match the current prototype state.

## Checks completed
- `node --check` passed for `app.js`, API JavaScript files and inline scripts extracted from the HTML pages.
- Confirmed the legacy brand string remains only in the database migration that upgrades older `COMBOMODE+` plan records. A compatibility alias remains in `app.js` for any old page scripts.

## Still not launch-ready
1. Supabase, OpenRouter and Vercel environment variables are not included in this ZIP. Authentication and AI generation will not work until configured.
2. The AI usage read-then-upsert flow can race under simultaneous requests. Use a database RPC/transaction for atomic quota increments before public launch.
3. Wardrobe image storage is currently configured as a public bucket. That means anyone with an image URL may be able to view the image. Move to private storage and signed URLs before handling sensitive wardrobe photos.
4. The webhook should validate the exact Paddle event schema, handle malformed JSON safely, and log failed profile updates. Test all subscription lifecycle events in sandbox before enabling any real billing.
5. Legal pages, data retention/deletion, age eligibility, merchant eligibility and privacy disclosures need review before public launch. A trusted adult must handle any account or contract that requires an adult.
6. There is no verified product catalog, retailer feed or affiliate agreement. The discovery page intentionally stays non-commercial for now.

## Recommended next build order
1. Set up a development Supabase project and verify sign-up, login and profile creation.
2. Make wardrobe photos private and add signed URL handling.
3. Add an atomic AI quota RPC and test the AI endpoint.
4. Add save-look browsing/deletion and wardrobe editing.
5. Test the full experience on phone and desktop with real users before adding payments or shopping.


## Build 03 hardening pass
- Changed the wardrobe storage bucket to private and added per-user read access. Frontend now requests short-lived signed image URLs.
- Wardrobe deletion also attempts to remove the associated private storage object.
- Added server-side validation and length limits for wardrobe metadata.
- Added an atomic Supabase RPC quota reservation to prevent simultaneous AI requests from bypassing the daily limit. Failed upstream AI calls release the reservation.
- Hardened Paddle webhook JSON parsing and constrained accepted plan names.
- Added `GITHUB_SETUP.md` explaining GitHub source hosting versus Vercel backend hosting.

## Remaining external setup / verification
- Supabase SQL must be run on the project before the private bucket and quota RPC changes take effect.
- The app has not been tested against the user's live Supabase/OpenRouter accounts because credentials and live services are not available in this workspace.
- Paddle remains intentionally inactive. Payment merchant eligibility, legal ownership and sandbox lifecycle testing are still required.
- A complete production security review and browser/device QA are still required before public launch.
