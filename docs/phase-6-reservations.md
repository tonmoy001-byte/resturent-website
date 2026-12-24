# Phase 6 — Reservations + About / Gallery / Contact: test guide

Phase 6 adds table reservations (pending-review, never auto-confirmed by
default) and the remaining storefront pages. Nothing is pushed or deployed.
Without a database, availability shows clearly-labelled **sample hours** and
submitting a reservation/contact/newsletter honestly returns
`503 not_configured` — nothing is faked or saved.

## What was built

- **Availability service** (`src/lib/reservations/`): Asia/Dhaka wall-clock
  hours/slots, UTC storage, 30-min slots, 120-min seatings, 2-hour lead time,
  30-day advance window, max 12 guests online, 40-cover capacity per slot.
  Pending + Confirmed + Seated reservations hold capacity; overlapping
  seatings count against each other. All values are **sample-labelled** and
  admin-editable in Phase 7.
- **`GET /api/reservations/availability?date=&guests=`** — slot grid data
  (sample fallback labelled `source:"sample"`, DB when configured).
- **`POST /api/reservations`** — Zod + BD phone validation, honeypot, rate
  limits (IP + phone), idempotency key (replay rotates the tracking token,
  different payload = 409). Inside a **serializable Prisma transaction** an
  advisory lock per date serializes bookings and capacity is rechecked
  before insert, so two simultaneous requests cannot overbook. Reference
  `FP-R-YYYYMMDD-XXXX`, tracking token hashed at rest, audit log, best-effort
  Resend email (wording says *pending*, never confirmed, unless status is
  Confirmed). Status starts **PENDING**; it becomes CONFIRMED automatically
  only if the `auto_confirm_reservations` setting is explicitly `true`
  (seeded `false`).
- **Confirmation / lookup / cancel**: `/reservations/[id]?token=…` (generic
  404 on wrong token), `/reservations/lookup` (reference + phone, generic
  errors, rate-limited), customer cancel with token or phone while
  Pending/Confirmed and before start — cancelling frees held capacity.
- **Pages**: `/reservations` (date picker, guest stepper, live slot grid,
  occasion, special requests, summary, mobile sticky CTA), `/about`
  (Story/Philosophy/Culinary Approach/Ingredients/Hospitality/Atmosphere,
  placeholder copy labelled), `/gallery` (Food/Interior/Kitchen/Events/
  Dining filters, masonry, keyboard lightbox, DB `GalleryImage` with
  labelled licensed-sample fallback), `/contact` (form → `ContactMessage`
  in DB and/or Resend email to `CONTACT_EMAIL`; placeholder
  address/phone/email/hours/socials; map embeds only when a real
  `map_embed_url` setting is configured). Footer newsletter subscribes via
  `NewsletterSubscriber` when the DB is connected, honest 503 otherwise.
- **Schema**: `Reservation` gained `trackingTokenHash`, `idempotencyKey`,
  `idempotencyPayloadHash`, `startsAt`/`endsAt` (UTC); new `ContactMessage`
  table. Offline migration `prisma/migrations/2_reservations_contact/`.
  Seed adds sample `OperatingHour` rows, 9 sample tables (40 covers),
  sample gallery images, and reservation settings.

## Test it after connecting the database (user-only steps)

Keys are yours: never send `DATABASE_URL`/`DIRECT_URL` or any secret in chat.

1. Create a **new Supabase project** for Food Park (recommended; do not reuse
   the Cyber Cafe project). Copy `.env.example` to `.env.local` and fill
   `DATABASE_URL` + `DIRECT_URL` yourself.
2. Apply migrations and seed (idempotent):
   ```bash
   npm run db:deploy   # applies 0_init, 1_ordering, 2_reservations_contact
   npm run db:seed     # sample menu + sample hours/tables/gallery/settings
   ```
   Note (this machine only): if `prisma generate` fails, set
   `PRISMA_SCHEMA_ENGINE_BINARY` to the schema-engine binary under
   `node_modules/@prisma/engines/` (see Phase 4 guide).
3. `npm run dev`, open `/reservations`. Pick tomorrow, 2 guests, a time,
   submit with your mobile number. Expect a reference like
   `FP-R-20261226-XXXX` and status **Pending review — not confirmed yet**.
   In Supabase Table Editor, `Reservation` has the row with `status=PENDING`
   and UTC `startsAt` (Dhaka time minus 6 hours).
4. **Capacity**: sample capacity is 40 covers. Book several large parties
   (max 12 online each) at overlapping times; once 40 covers are held, that
   slot shows full / the API returns `409 capacity_full`. A slot 2+ hours
   later (after seatings end) still accepts bookings.
5. **Cancel frees seats**: open your tracking link (or `/reservations/lookup`
   with reference + phone), cancel, then re-check availability — the seats
   are back.
6. **Double-submit**: refresh/resubmit the same form attempt — you get the
   same reservation back (idempotent replay), not a duplicate.
7. Contact form: submit on `/contact`; the message lands in `ContactMessage`
   (email copy only if `RESEND_API_KEY`, `EMAIL_FROM`, `CONTACT_EMAIL` set).
   Footer newsletter: subscribe, check `NewsletterSubscriber`.
8. Admin approval (confirm/reject/seat) arrives in **Phase 7**; until then
   status changes are manual in the database.

## Placeholders still needed from the restaurant

Real opening hours + closed days, table layout/capacity, slot/lead-time
rules, address, phone, email, social links, map location, own photography
(about/gallery), final story copy, and notification credentials
(Resend/SMS). Sample values stay labelled in the UI until replaced.
