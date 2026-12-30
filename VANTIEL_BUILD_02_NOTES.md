# VANTIEL — Build 02 notes

## Delivered
- Added a wardrobe search field and category filter.
- Added a live count for saved wardrobe pieces and current filtered results.
- Improved the empty-state message so users know which pieces to add.
- Added Wardrobe Mode to the outfit generator. It reads the signed-in user's saved wardrobe and selects existing Top, Bottom, Shoes, and optional Layer/Accessory pieces.
- Added a transparent colour-compatibility check and style/mood preferences.
- Added the ability to save a wardrobe-generated combination to Saved Looks.
- Kept the existing AI brief generator separate so the UI does not misrepresent the rule-based closet matcher as AI.
- Added a mobile layout adjustment for wardrobe filters.

## Important behaviour and limitations
- Wardrobe Mode is a deterministic, lightweight styling engine, not a machine-learning model. It only uses the metadata currently saved for the user's clothing.
- For a complete combination, the user must have at least one Top and one Bottom. Shoes, Layers, and Accessories are optional.
- Colour compatibility is a simple heuristic, not a guarantee of fashion quality. Users should be able to regenerate and decide what looks right.
- The AI mode remains dependent on the existing server configuration and provider credentials.
- Images remain stored using the existing Supabase Storage bucket configuration. Review bucket privacy and signed URL handling before collecting sensitive personal images or scaling the product.

## Test checklist
1. Sign in and add at least one Top, Bottom, and Shoes in My Wardrobe.
2. Search by name, colour, brand, and style; change category filters.
3. Open Generator → Wardrobe Mode and generate an outfit.
4. Confirm all displayed pieces exist in the wardrobe and the cards show their saved photos when available.
5. Save the outfit and verify it appears in Saved Looks.
6. Try an incomplete wardrobe (missing Top or Bottom) and confirm the app asks for the missing category.
7. Test at desktop and mobile widths.

## Next engineering priorities
1. Add edit-item support and allow users to correct category/colour metadata.
2. Replace public wardrobe image URLs with private storage and short-lived signed URLs if the product's privacy model requires it.
3. Add deterministic regenerate/variation controls and outfit feedback (keep / skip) to improve ranking.
4. Add server-side validation and rate limits for AI requests before public launch.
5. Test Supabase policies, account flows, saved looks, and deployment environment variables end-to-end.
