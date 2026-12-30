# VANTIEL — GitHub test setup

## What this repository is
VANTIEL is a static multi-page frontend plus Vercel serverless API routes. It is **not** a GitHub Pages-only app.

- GitHub stores the source code.
- Vercel serves the website and runs `/api/config`, `/api/chat`, and `/api/paddle-webhook`.
- Supabase provides authentication, database and private wardrobe image storage.
- OpenRouter powers the AI stylist.

## Upload to GitHub
1. Create a new empty GitHub repository named `vantiel`.
2. Extract this ZIP.
3. Open the extracted `combomode-main` folder.
4. Upload the files and folders inside that folder to the repository root (do not upload the outer wrapper folder).
5. Commit the files.

## Run it online
1. Import the GitHub repository into Vercel.
2. In Vercel, add the environment variables listed in `.env.example`.
3. Create a Supabase project and run the complete `supabase.sql` file in the Supabase SQL Editor.
4. Add your Vercel URL to Supabase Authentication > URL Configuration.
5. Redeploy Vercel after setting the variables.

Required for account + wardrobe:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (or `SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only)

Required for AI:
- `OPENROUTER_API_KEY`
- `OPENROUTER_MODEL` (optional; defaults to `google/gemini-2.5-flash`)
- `APP_URL`

Payments are deliberately not activated. Do not add Paddle credentials or turn on paid checkout until the merchant, legal and age eligibility requirements are handled by an eligible adult and the sandbox flow is tested.

## Important
Do not put service-role keys or OpenRouter keys in frontend files, GitHub commits, screenshots or public issues. Add them only as Vercel environment variables. If a secret is accidentally committed, rotate it immediately.

GitHub Pages cannot run the `/api/*` backend functions. If you publish only through GitHub Pages, login, AI and webhook features will not work.

## Test checklist
- Open the Vercel deployment URL.
- Create an account and complete email verification.
- Sign in and add a wardrobe item with and without a photo.
- Confirm wardrobe items load after refreshing.
- Generate a wardrobe-based outfit.
- Save a look and check it remains after signing out and back in.
- Test on phone and desktop.
- Check Vercel function logs if an API call fails.

This is a test build. Production readiness still requires live testing with real Supabase and OpenRouter configuration, privacy/legal review, abuse monitoring and accessibility checks.
