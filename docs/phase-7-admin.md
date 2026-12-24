# Food Park — Phase 7: Admin dashboard

Status: built locally, stopping for approval before Phase 8
(testing/optimization/deployment prep). Nothing pushed or deployed.
Without a database, `/admin` shows a setup screen — there is **no demo
login and no fake data**.

## 1. Connect the database and create the first admin (user-only)

1. Create a **new** Supabase project (recommended — never reuse the old
   Cyber Cafe tables).
2. Copy `.env.example` to `.env.local` and fill `DATABASE_URL` +
   `DIRECT_URL` yourself. **Never send these values in chat.**
3. Apply migrations and seed labelled sample data:
   ```bash
   npm run db:deploy   # 0_init, 1_ordering, 2_reservations_contact
   npm run db:seed     # sample menu/hours/tables/gallery/settings/coupon
   ```
   The seed creates roles only — **no default admin password exists**.
   Note (this machine only): if `prisma generate` fails, set
   `PRISMA_SCHEMA_ENGINE_BINARY` to the schema-engine binary under
   `node_modules/@prisma/engines/` (see Phase 4 guide).
4. Create the first admin from your own shell (values stay local):
   ```bash
   ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="a-long-password" \
   ADMIN_NAME="Your Name" npm run admin:create
   ```
   The script refuses if an admin already exists. `--force` exists only
   for lockout recovery (resets that email to ADMIN and revokes its
   sessions):
   ```bash
   ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="new-long-password" \
     npm run admin:create -- --force
   ```
   Remove `ADMIN_PASSWORD` from your shell history / `.env.local` after.
5. `npm run dev`, open `/admin/login`, sign in.

## 2. Roles and security model

| Capability | ADMIN | STAFF | CUSTOMER |
| --- | --- | --- | --- |
| Dashboard, orders view/update, reservations view/update | ✓ | ✓ | — |
| Menu availability toggle, reviews moderation, customers (read) | ✓ | ✓ | — |
| Menu/categories/variants/add-ons edit, gallery, content, coupons | ✓ | — | — |
| Payment status (COD paid/refunds), settings, tables/hours | ✓ | — | — |
| Users, audit log | ✓ | — | — |

- Passwords: bcrypt (cost 12). Login errors are generic and unknown
  accounts verify against a dummy hash (no user enumeration). Login is
  rate-limited per IP and per email (10 / 10 min) and audit-logged.
- Sessions: opaque token cookie (httpOnly, Secure in production,
  SameSite=Lax), only its SHA-256 hash stored in DB, 30-day expiry,
  daily token rotation, logout revokes server-side.
- Every admin page and every mutation re-checks the permission
  server-side (`lib/auth/permissions.ts` + `lib/admin/guard.ts`) —
  hiding buttons is never the authorization.
- CSRF: origin check **and** double-submit token on every mutation,
  on top of SameSite=Lax.
- Every mutation writes an `AuditLog` row in the same transaction.
- Security headers: nosniff, frame DENY, referrer policy, HSTS,
  permissions policy (see `next.config.ts`).

## 3. Test checklist (after DB + first admin)

- **Login**: wrong password → generic error; correct → dashboard.
  Sign out → `/admin` redirects to login. Create a STAFF user (Users),
  sign in as staff: Settings/Users/Audit links absent, and opening
  `/admin/settings` directly redirects to login.
- **Dashboard**: counts, revenue cards. Revenue definitions — *gross*:
  non-cancelled order totals; *paid*: latest payment is PAID (money
  actually received); *refunded*: latest payment REFUNDED /
  PARTIALLY_REFUNDED; *pending*: gross − paid − refunded (incl. COD
  still to collect). "Today" is the Asia/Dhaka calendar day.
- **Menu**: add a dish (price, category, ingredients, image URL),
  mark Featured → appears in homepage Signature Dishes. Archive a
  sample dish → disappears from `/menu`. Add a portion + add-on and
  attach them → visible on the dish page. Delete is refused for
  dishes in past orders (archive instead). Categories: reorder with
  arrows, deactivate → category and dishes hidden.
  Image upload needs Cloudinary env (below); without it the upload
  button explains and URL paste still works.
- **Orders**: place a COD order on the storefront → appears PENDING.
  Move Pending → Confirmed → Preparing → Ready → Out for delivery →
  Completed; completing marks COD payment PAID automatically. Cancel
  requires a reason. Payment: mark COD paid manually, record a refund
  with reason. Online (bKash/SSLCommerz) payments can never be marked
  paid manually — only a verified provider webhook can. Print receipt
  opens a print view. Filters: search, status, payment, Dhaka dates.
- **Reservations**: book on the storefront → PENDING here (never
  auto-confirmed unless Settings enables it). Approve → Confirmed,
  Reject/Cancel need a reason, then Seated → Completed. Edit
  date/time/guests/table — capacity is rechecked in a transaction, so
  an overbooking edit is refused. Daily schedule filters by date.
  Tables and opening hours are editable here (admin only).
- **Customers**: derived from order contacts (name/phone/history only).
- **Gallery / Content**: add/reorder/deactivate images; edit hero
  headline/subtext, about story, footer, contact details, socials
  (JSON), map embed URL. Contact messages inbox + newsletter
  subscribers with read/deactivate actions.
- **Coupons**: create/edit/deactivate; sample `WELCOME10` — deactivate
  before launch if not wanted.
- **Reviews**: approve → appears on homepage Guest Stories; hide or
  delete → removed. Nothing publishes automatically.
- **Settings**: delivery fee/minimum, COD/delivery/pickup toggles,
  reservation slot/capacity/auto-confirm, sample flags. Integration
  status shows configured/not for Cloudinary, Resend, bKash,
  SSLCommerz — names only, never secret values.
- **Users**: create staff/admin with a temporary password (≥10 chars,
  share securely), change role, deactivate, revoke sessions, delete.
  You cannot deactivate/demote/delete yourself or the last active
  admin. Role/password/deactivation changes revoke that user's
  sessions.
- **Audit log**: every action above appears with actor and timestamp
  (Asia/Dhaka).

## 4. Optional integrations (env names only)

Set in `.env.local` / hosting env — never in chat:

- Images: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
  `CLOUDINARY_API_SECRET` — enables signed admin uploads (JPG/PNG/
  WebP/AVIF, ≤5 MB, direct-to-Cloudinary; secret stays server-side).
  Until then, paste image URLs.
- Email: `RESEND_API_KEY`, `EMAIL_FROM` (order/reservation notices).
- Payments: `BKASH_*`, `SSLCOMMERZ_*` (merchant credentials; online
  payment stays disabled and honest until configured + verified).

## 5. Known limits / placeholders

- Real menu/prices/photos, address/phone/hours/socials, delivery
  fee/minimum, capacity/tables are still labelled samples/placeholders
  until the restaurant confirms them — edit them here, then turn the
  sample flags off in Settings.
- Rate limiting is in-memory per instance (login/orders/reservations);
  use a durable shared limiter before multi-instance production.
- Partial refunds record status + reason; the refunded amount split is
  not modelled yet (dashboard counts the full order total).
- Customer accounts (CUSTOMER role) exist in the schema/RBAC but there
  is no customer sign-up UI yet — checkout/reservations are guest flows
  with tracking tokens, as specified.
