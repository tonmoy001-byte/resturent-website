# Food Park — Implementation Plan (Phase 1 audit)

Date: 2026-12-24. Scope of this delivery: **Phases 1–3 only**, then stop for
user approval with screenshots. Nothing pushed or deployed.

## Audit findings
- No existing Food Park code in the workspace; this is a fresh project at
  `~/workspace/projects/food-park/`.
- The previous Cyber Cafe local project was deleted at the user's direction
  and is **not** recreated or reused.
- Kept, untouched: empty GitHub repo `tonmoy001-byte/resturent-website`, and
  the user's Supabase project holding old Cyber Cafe tables. No database
  credentials are available to the agent and none are requested in chat.
- No real business facts supplied yet (address, phone, hours, menu, prices,
  awards, testimonials). Everything factual is a labelled placeholder.

## Architecture decisions
1. **Database**: PostgreSQL via Prisma. `DATABASE_URL` (pooled) +
   `DIRECT_URL` (migrations) are filled by the user in `.env.local`.
   The kept Supabase project *can* host this later: Prisma creates its own
   distinctly-named tables (`food_park_*` via `@@map` where clash-prone,
   otherwise standard names in a dedicated schema decision at Phase 4 —
   recommended: new Supabase project or a separate `foodpark` Postgres
   schema so old Cyber Cafe tables are never touched). Migration SQL is
   generated offline (`prisma migrate diff`) in Phase 2; applying it is a
   user-approved Phase 4 step.
2. **Money**: `Decimal(12,2)` + explicit `currency` (default `BDT`) on
   orders/payments; integer poisha never mixed with floats. Timestamps UTC,
   displayed in Asia/Dhaka.
3. **Auth**: custom server sessions following the Lucia pattern (Lucia the
   library is deprecated; the pattern is maintained guidance): bcrypt
   password hashing, opaque session token in an httpOnly/Secure/SameSite
   cookie, only the SHA-256 hash stored in `Session`, server-side RBAC
   (`ADMIN`/`STAFF`/`CUSTOMER`) checked in every server action/route —
   never by hiding buttons. Chosen over Auth.js because credentials +
   Prisma + full session revocation/audit is simpler to reason about here,
   with no beta dependency. CSRF: SameSite=Lax cookies + origin check on
   mutations; rate limiting on auth/order/reservation endpoints (Phase 5/6).
4. **Images**: local `public/images/sample/` licensed stock now; Cloudinary
   adapter interface env-gated (`CLOUDINARY_*`), uploads admin-only with
   type/size validation in Phase 7.
5. **Email**: Resend adapter env-gated (`RESEND_API_KEY`, `EMAIL_FROM`);
   no sends and no fake confirmations while unconfigured.
6. **Payments (Bangladesh)**: provider interface with COD first; bKash
   Tokenized Checkout and SSLCommerz adapters stubbed behind credentials +
   merchant approval. Online payment is never marked successful without
   provider callback/webhook signature verification + idempotency keys.
7. **Frontend**: Next.js App Router, server components by default, client
   islands for nav/cart/3D/forms. Tailwind 4 tokens, Cormorant Garamond +
   Inter via `next/font`. GSAP ScrollTrigger for hero scroll, Framer
   Motion for reveals, R3F/drei lazy-loaded hero scene with static fallback.
8. **Validation**: Zod schemas shared client/server; React Hook Form on
   checkout/reservation/admin forms; TanStack Query only where client
   refetching earns it (admin tables, order status).

## Phase checklist
- [x] 1 Audit + this plan
- [x] 2 Foundation: scaffold, tokens, Prisma schema + offline migration SQL,
      labelled sample seed, auth/RBAC foundation, UI primitives, env docs
- [x] 3 Visual: nav, cinematic 3D hero, editorial homepage sections, footer,
      placeholder routes labelled by phase
- [x] 4 Menu system (DB-driven via Prisma, labelled sample fallback until
      user fills `DATABASE_URL` + approves migration; cart + price-check API)
- [x] 5 Ordering (cart, server pricing, checkout COD, tracking, payments)
- [x] 6 Reservations (slots, capacity transactions, admin approval)
- [x] 7 Admin dashboard (menu/orders/reservations/content/settings/users) — built locally, awaiting approval; DB connection + first admin are user-only (docs/phase-7-admin.md)
- [ ] 8 Testing, performance, SEO hardening, deployment guide

## Environment variables (names only — see `.env.example`)
`DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SITE_URL`, `SESSION_SECRET`,
`CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`,
`BKASH_APP_KEY/APP_SECRET/USERNAME/PASSWORD/BASE_URL`,
`SSLCOMMERZ_STORE_ID/STORE_PASSWORD/SANDBOX`.

## Placeholders awaiting real information
Address, phone, email, opening hours, social links, real menu + prices,
real photography, delivery fee/minimum order, reservation capacity/slots,
payment merchant credentials, domain. Sample dishes are labelled "Sample"
and show **no invented price** ("Price to be confirmed").
