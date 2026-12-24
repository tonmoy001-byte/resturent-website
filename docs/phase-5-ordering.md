# Phase 5 — Ordering: test guide

Cart, checkout (COD + credential-gated online payment), order saving,
confirmation and secure tracking are built. **Orders only save when a real
database is connected** — without one, checkout honestly says the order was
NOT placed (no fake confirmation).

## What is sample / placeholder

- Sample menu + sample prices (labelled everywhere) until the real menu is
  published in admin (Phase 7).
- Sample ordering settings: delivery fee **৳120**, minimum order **৳500**,
  COD + pickup + delivery enabled. Seeded into `SiteSetting`
  (`delivery_fee`, `minimum_order`, `cod_enabled`, `pickup_enabled`,
  `delivery_enabled`, `ordering_is_sample`) and labelled in the UI.
- Sample coupon **WELCOME10**: 10% off, max ৳300, minimum subtotal ৳1,000.
  Deactivate it in admin before launch if the restaurant does not want it.
- Online payment (bKash / SSLCommerz) and email (Resend) are
  credential-gated interfaces. Until merchant credentials are configured
  **and** sandbox-verified, online payment fails closed and never marks an
  order paid. COD is the working default.

## Connect the database (only you can do this)

1. Create a **new** Supabase project for Food Park (recommended — do not
   reuse the old Cyber Cafe tables).
2. Copy `.env.example` to `.env.local` and fill `DATABASE_URL` /
   `DIRECT_URL` yourself from Supabase → Settings → Database.
   **Never send these values in chat.**
3. Apply migrations + seed:
   ```bash
   npm run db:deploy   # 0_init + 1_ordering
   npm run db:seed     # sample menu, settings, WELCOME10 coupon
   ```
   On this machine only, if `prisma generate` fails, set
   `PRISMA_SCHEMA_ENGINE_BINARY` (see phase-4 guide).
4. `npm run build && npm run start` (or `npm run dev`), open the site.
   The “Sample menu” notice disappears only when the real menu replaces
   the sample dishes.

## Test a COD order

1. Menu → add a dish (try Handmade Pasta, Large + Extra cheese, qty 2).
2. Cart → Delivery, apply coupon `WELCOME10`.
   Expected server totals: subtotal ৳3,100, discount −৳300 (cap),
   delivery ৳120, **total ৳2,920**.
3. Checkout → name, BD mobile (01…), address/area/city, Cash on delivery →
   Place order.
4. You land on the confirmation page: order number `FP-YYYYMMDD-XXXX`,
   status **Pending** (restaurant still has to confirm), items snapshot,
   totals, payment COD · UNPAID.
5. In Supabase Table Editor check `Order`, `OrderItem`, `OrderItemAddOn`,
   `Payment`, `AuditLog` rows, and `Coupon.redeemed` incremented.
6. Double-tap / refresh during submit: the same idempotency key replays
   the same order instead of creating a duplicate.

## Test tracking

- Confirmation link `/orders/<id>?token=…` — token is hashed at rest;
  removing/changing it gives a generic 404.
- `/orders/track` — order number + the phone used at checkout.
  Wrong phone gives the same generic “could not find” message.
- Statuses: Pending → Confirmed → Preparing → Ready → Out for delivery →
  Completed (Cancelled before dispatch). Admin changes them in Phase 7.

## Online payment + email (later, credential-gated)

Fill in `.env.local` only when the restaurant has merchant accounts:
`BKASH_*` or `SSLCOMMERZ_*`, plus `RESEND_API_KEY` + `EMAIL_FROM` for
confirmation emails. Webhook route: `/api/payments/webhook/<provider>` —
signature verification fails closed; live callback mapping is completed
during merchant onboarding with sandbox tests. SMS is an interface stub
(no gateway configured).

## Security notes

- Totals are always recalculated on the server from the database menu;
  browser prices are ignored. Money math is integer paisa.
- Rate limits on order/track/validate endpoints (in-memory per instance —
  swap for a durable limiter before multi-instance production).
- Honeypot + Zod validation + BD phone normalization on checkout.
