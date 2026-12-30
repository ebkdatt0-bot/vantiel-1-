# VANTIEL

A fashion styling platform prototype with a digital wardrobe, wardrobe-based outfit combinations, AI styling, saved looks and style discovery.

## Quick start

**Recommended deployment:** GitHub + Vercel + Supabase.

1. Upload the contents of this folder to a GitHub repository.
2. Import the repository into Vercel.
3. Configure the environment variables in `.env.example`.
4. Run `supabase.sql` in the Supabase SQL Editor.
5. Redeploy and test using the checklist in `GITHUB_SETUP.md`.

## Local development

Install Node.js (LTS), then in this folder run:

```bash
npm install
npx vercel login
npm run dev
```

Vercel CLI will provide a local URL. Backend features still require a configured Supabase project and environment variables. Create `.env.local` locally from `.env.example`, fill it with your own credentials, and **never commit `.env.local`**.

## Hosting note

GitHub is the code repository. GitHub Pages alone cannot run VANTIEL's serverless API routes. Use Vercel for the app deployment so authentication configuration, AI requests and webhook endpoints can run.

See `GITHUB_SETUP.md` and `DEPLOY.md` for setup instructions.
