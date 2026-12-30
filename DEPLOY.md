# VANTIEL production setup

## Architecture
- Hosting/API: Vercel
- Database + authentication + email flows + storage: Supabase
- AI: OpenRouter -> Gemini 2.5 Flash
- Payments: Paddle Billing, sandbox first

## 1. Supabase
1. Create a Supabase project.
2. Open SQL Editor and run `supabase.sql`.
3. In Authentication > URL Configuration, add your Vercel production URL and `https://YOUR-DOMAIN/account.html` as allowed redirect URLs.
4. Keep email confirmations enabled for production accounts.
5. Configure the email sender/template in Supabase Auth if you want branded verification and reset emails.
6. Copy the project URL, publishable/anon key, and service-role key into Vercel environment variables.

## 2. OpenRouter
Create an API key and put it in Vercel as `OPENROUTER_API_KEY`. Never put this key in HTML, app.js, or any public file.

## 3. Vercel
Import this repository into Vercel. No build command is required for the static pages. Vercel automatically serves `/api/*.js` as serverless functions.

Set these environment variables:
- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- OPENROUTER_API_KEY
- OPENROUTER_MODEL (optional)
- APP_URL
- PADDLE_ENVIRONMENT
- PADDLE_CLIENT_TOKEN
- PADDLE_PLUS_PRICE_ID
- PADDLE_PRO_PRICE_ID
- PADDLE_WEBHOOK_SECRET

Redeploy after adding variables.

## 4. Paddle (not enabled in the current prototype)
Do not enable payments until the product, pricing, legal ownership and merchant eligibility have been reviewed. The current plans page is informational only and does not start checkout. If a suitable adult-owned merchant setup is later approved, use sandbox first and create the recurring prices before configuring their `pri_...` IDs and a sandbox client-side token in Vercel. Create a notification destination pointing to:
`https://YOUR-VERCEL-DOMAIN.vercel.app/api/paddle-webhook`

Subscribe the webhook to subscription.created, subscription.updated, and transaction.completed. The webhook handler verifies the Paddle signature before changing a user's plan.

Live payments require an approved merchant setup. Because the project owner is under 18, any live merchant/payment account must be handled by a parent/guardian or another eligible adult; do not bypass provider age requirements.

## 5. Discovery
`shop.html` is currently a styling-reference prototype. It intentionally contains no fabricated products, prices, affiliate links or checkout flow. Add a verified catalog only after product sourcing and retailer permissions are in place.

## 6. AI limits
- FREE: 5 AI generations/day
- VANTIEL+: 50/day
- PRO: unlimited

These limits are enforced server-side in `/api/chat.js` and stored in Supabase.

## 7. Security
- No API keys in frontend code.
- Supabase Row Level Security protects user data. The SQL grants authenticated users update access only to their username; paid-plan and billing fields must be changed by trusted server-side webhook code.
- Wardrobe photos are stored in the `wardrobe` bucket under each user's UUID folder.
- AI requests require a valid Supabase access token.
- Paddle webhooks are signature-verified.

## 8. Before launch
Test:
- signup + verification email
- login/logout
- password reset
- wardrobe upload/delete on two devices
- AI text + image styling
- saved looks on two devices
- discovery page and real catalog validation
- payment flow only after merchant eligibility and legal review
- mobile layout
- privacy/terms/refunds/contact
- 404/error handling

## Important hosting note
The public VANTIEL frontend can be hosted on static hosting, but the `/api/*` routes require a serverless host such as Vercel. GitHub Pages alone cannot run the authentication proxy, AI route, or payment webhook.
