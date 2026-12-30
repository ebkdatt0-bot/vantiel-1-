# VANTIEL Demo Mode

The account page now includes **Enter Demo Mode**. This lets visitors test the core product without configuring Supabase or an AI provider.

Demo Mode supports:
- A starter wardrobe with sample clothing items.
- Adding, searching, filtering and removing wardrobe items.
- Outfit combinations based on the demo wardrobe.
- A local rule-based stylist preview in the AI Stylist and AI Generator screens.
- Saving looks and keeping demo data in the same browser.

Demo data is stored in that browser's local storage. It is not synced across devices and is not a real account. The stylist preview is not a live AI service.

For real accounts, cloud wardrobe sync and live AI, configure Supabase and OpenRouter in Vercel. Keep all secret keys in Vercel environment variables; never commit them to GitHub.
