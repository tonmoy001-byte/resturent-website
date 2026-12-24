# Food Park — Premium Restaurant Website

Phases 1–7 delivered locally (audit/plan, foundation, cinematic homepage,
menu, ordering, reservations + about/gallery/contact, admin dashboard).
Stopping for user approval before Phase 8 (testing/optimization/deployment
prep). Admin needs the database + first admin created by the user
(`npm run admin:create`, see docs/phase-7-admin.md) — no demo login. Sample menu/hours/photos are clearly labelled until
DATABASE_URL is filled and real content is supplied; orders/reservations
return an honest 503 without a database — never fake success.

- Plan + decisions: `docs/implementation-plan.md`
- Test guides: `docs/phase-4-menu.md`, `docs/phase-5-ordering.md`,
  `docs/phase-6-reservations.md`, `docs/phase-7-admin.md`
- Run locally: `npm install && npm run dev` (no env needed for homepage;
  sample content is labelled, prices intentionally omitted)
- Database later: copy `.env.example` to `.env.local`, fill `DATABASE_URL`
  yourself (never send secrets in chat), then `npm run db:deploy` +
  `npm run db:seed` after approval.
- Sample photos: Pexels, sources in `public/images/sample/SOURCES.md`.
