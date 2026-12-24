# Phase 4 — Menu system: how to test

Built: database-driven menu (`/menu`), dish pages (`/menu/[slug]`), quick-view
modal, search + category + dietary filters (shareable URL params), cart with
drawer + `/cart` page, and a server price-check API (`POST /api/cart/validate`).
Checkout itself is Phase 5.

## Right now (no database connected)
The menu runs on a **clearly labelled sample menu** (22 sample dishes, sample
prices, Pexels sample photos). You will see a "Sample menu" notice. This is
only a preview — never launch with it.

Try: `/menu`, search "saffron", filter Pasta + Vegetarian, open a dish,
choose portion/add-ons, Add to cart, open the cart drawer and `/cart`
(server price check confirms the subtotal).

## Connect the real database (only you can do this)
Recommended: create a **NEW Supabase project** for Food Park (do not reuse the
old Cyber Cafe tables), or use a separate Postgres schema.

1. In Supabase: **Project Settings → Database → Connection string**.
   - `DATABASE_URL` = pooled connection (port 6543, `?pgbouncer=true`)
   - `DIRECT_URL` = direct connection (port 5432)
2. Copy `.env.example` to `.env.local` and fill `DATABASE_URL` / `DIRECT_URL`
   yourself. **Never send these values in chat or screenshots.**
3. Apply the schema and seed the sample menu:
   ```bash
   npm run db:deploy   # applies prisma/migrations
   npm run db:seed     # roles, 11 categories, 22 SAMPLE dishes, settings
   ```
   Seed is idempotent — safe to re-run.
4. `npm run dev`, open `/menu`. The dishes now come from the database
   (still labelled Sample, because the seeded dishes are samples).
   To prove it: in Supabase Table Editor, change a dish name in `MenuItem`,
   wait up to 5 minutes (cache) or restart dev, refresh — the site follows.
5. If the database is unreachable, the site falls back to the labelled
   sample menu instead of breaking, and logs the error server-side.

Note (this machine only): Prisma engine downloads reset via Node during
Phase 2; if `prisma generate` fails here, set `PRISMA_SCHEMA_ENGINE_BINARY`
to the downloaded schema-engine binary. On a normal machine / Vercel this
is not needed.

## Replacing the sample menu
Real dishes, prices and photography are managed in the admin dashboard
(Phase 7): create real items, then archive the `sample-…` dishes. Until
then every sample dish/price stays labelled in the UI, and search-engine
structured data is withheld for sample items.

## Placeholders still needed from you
Real menu + prices, address, phone, email, opening hours, delivery fee /
minimum order, reservation capacity, domain, payment credentials.
