# Food Park — AGENTS.md §13 Audit (2026-12-26)

Audit only. No site code changed, nothing pushed. Live: https://resturent-website-zeta.vercel.app/ (200).
Stack: Next.js 16.5 App Router, React 19, TypeScript, Tailwind 4, GSAP 3.15, Framer Motion 15,
Three/R3F/drei installed (unused, see §2), Prisma 7/PostgreSQL, RHF+Zod, Lucide. npm.
`AGENTS.md` already exists at project root, identical to the uploaded file.

## Baseline (run 2026-12-26, before any edit)

| Check | Result |
|---|---|
| `npm run lint` | ✅ clean |
| `npm run typecheck` | ✅ clean |
| `npm test` | ✅ 44/44 pass |
| `npm run build` | ✅ clean, 44 routes generated (with local `PRISMA_SCHEMA_ENGINE_BINARY` workaround) |

No pre-existing failures. DB-dependent flows (orders, reservations, admin login) remain
unconfigured — `DATABASE_URL`/`DIRECT_URL` not set; code fails honestly (503/setup screens), no fake success.

## 1. Route + component map

**Storefront:** `/` · `/menu` · `/menu/[slug]` (22 sample dishes SSG) · `/about` · `/gallery` ·
`/reservations` · `/reservations/lookup` · `/reservations/[id]` · `/contact` · `/cart` ·
`/checkout` · `/orders/track` · `/orders/[id]` · `/sitemap.xml` · `/robots.txt` · `/icon.svg`
**Admin (protected, server-enforced RBAC):** `/admin` + login, menu, categories, orders (+`[id]`, print),
reservations, customers (+`[phone]`), gallery, content, coupons, reviews, settings, users, audit.
**API:** cart/validate, orders, orders/track, reservations (+availability/lookup/cancel),
contact, newsletter, payments/webhook/[provider] (fail-closed), admin/upload-signature.
All §5 routes exist. Server recalculates prices; pending-vs-confirmed reservations explicit;
BDT/৳, Asia/Dhaka, BD phone validation present. Sample data labelled; no invented facts.

**Components (28):** home: `hero.tsx` (358 lines), `cinematic-story.tsx` (128) · layout: site-nav,
site-footer, newsletter-form · menu: menu-explorer, dish-configurator · cart: cart-provider, cart-page ·
checkout: checkout-form, totals-summary, use-validated-totals · reservations: form/lookup/view ·
orders: order-view, track-form · gallery-explorer, contact-form · ui: reveal, phase-placeholder ·
admin: shell, entity-manager, settings-form, widgets, ui, csrf-client · three: plate-scene (dead).
26 files are client components — homepage sections themselves are server-rendered inside two client wrappers.

**Design system vs §2:** palette tokens match §2 values exactly (`--color-ivory #f7f4ed`, cream, charcoal,
olive, gold `#b69a65`, warm-grey) in Tailwind `@theme` (named `--color-*`, not `--fp-*` — cosmetic).
Typography: Cormorant Garamond + Inter via `next/font/google`, self-hosted, `display:swap` ✅.
Section order matches §3 exactly: Hero → Philosophy → Signature (+menu chapters nested) → Craft →
Interior → Guest stories (honest empty state, no fabricated reviews) → Reservation CTA → Footer ✅.
Hero matches §3: transparent nav, left editorial headline, "Explore Our Menu" / "Reserve Your Table",
real salmon photo right in arch mask, honestly not pretending to be 3D; GLB swap slot commented ✅.

## 2. Animation inventory

| System | Where | What | Cleanup |
|---|---|---|---|
| GSAP ScrollTrigger | `hero.tsx` | Fly-through: 270svh desktop / 230svh mobile sticky hero, scrub 0.6; copy leaves, arch centres, scales 6.2/4.6 through viewport, photo counter-scales, bloom, dissolve into Philosophy (`-mt-[100svh]` overlap, hero z-30). Desktop-only `filter:brightness` scrub. Mouse parallax/tilt via `quickTo`, hands over to scroll at 2% | `gsap.context` scoped to section + `ctx.revert()`, mousemove removed ✅ — but `quickTo` tweens are created **outside** the context and never killed (targets are unique, low risk) |
| GSAP ScrollTrigger | `cinematic-story.tsx` | 5 section-level scrub timelines (philosophy panel radius+clip, signature, craft, interior, reservation) + chapter markers 01–05; `gsap.matchMedia` desktop/mobile, both gated on `prefers-reduced-motion: no-preference` | `mm.revert()` + `ctx.revert()` ✅ exemplary |
| Framer Motion | hero, site-nav, menu-explorer, reveal | Logo intro (≤1.05s, once/session), arch mask reveal, word-stagger headline, CTA entrance; nav entrance + scroll-solidify; menu list layout/exit + quick-view dialog; `Reveal` whileInView (2 uses) | React lifecycle ✅; nav/hero respect reduced motion, **`Reveal` does not** |
| CSS | `globals.css` | Ken Burns (16s), dish sway (7s), steam (4.2s), nav underline, button sheen; global reduced-motion kill-switch | ✅ |
| Canvas 2D | hero `DustCanvas` | 12–34 gold-dust particles, DPR cap 1.5, pauses offscreen/hidden | IO disconnect, listeners removed, RAF cancelled ✅ |
| Three.js/R3F | `src/components/three/plate-scene.tsx` (116 lines) | **Dead code**: geometry plate, rejected as fake 2026-12-25, imported nowhere | Tree-shaken out of bundle, but `three`+`@react-three/fiber`+`drei` (≈34 MB node_modules) still installed; file can't be deleted via current GitHub push route |

No pinning (sticky only), no scroll hijack, no duplicate triggers found; transforms/opacity mostly,
exceptions in §3. Reduced motion: static 100svh hero, no overlap, complete layout ✅ (except `Reveal`).

## 3. Scroll-experience problems

1. **Long hero travel**: 270/230svh before Philosophy content — deliberate fly-through, but on mobile
   ~1.3 extra screens of scrolling with copy gone by 22%. Watch bounce; consider 200/180svh.
2. **Two scrub systems overlap** the hero→philosophy range (hero timeline + cinematic philosophy
   timeline animating panel radius/clip/copy simultaneously). Works, but fragile to tune; radius +
   `clipPath` scrubs are paint-heavy vs §3 "prefer transforms and opacity".
3. **Hero breakpoint/reduced-motion frozen at mount**: fly-through reads `min-width:1024px` and
   reduced-motion once (`useEffect []`); resizing across the breakpoint or toggling reduced motion
   mid-session keeps stale scales. `cinematic-story.tsx` does this correctly with `gsap.matchMedia`.
4. **Desktop `filter:brightness` scrub** on the full-screen hero media = full-viewport repaint per
   scroll frame; the shade overlay already darkens — the filter is redundant cost.
5. **Dimmed from-states** (opacity 0.15–0.35, y-offsets) are applied by GSAP on load: if JS runs but
   ScrollTrigger measurement is off (late image/font load), sections can sit dim. SSR/no-JS is fine.
6. Many simultaneous `will-change` layers in hero (media, parallax, copy, dish, photo, dust, bloom) —
   memory pressure on low-end Android, the likely BD audience device.
7. Chapter markers + nav solidify thresholds are coupled to hero height constants in two files —
   changing hero svh silently desyncs nav (already happened once, fixed).

## 4. Assets: formats, sizes, licensing

- **Runtime imagery is hotlinked**: all 18 sample photos load from `images.pexels.com` (w=1200 JPEG)
  via `src/lib/sample-images.ts`, then through the Next image optimizer. Pexels License permits
  commercial use without attribution and Pexels serves these URLs for embedding, but §9 says keep
  assets **local and versioned where licensing permits** and avoid production hotlinking unless
  reliable — this is a §9 gap: third-party availability, double fetch (CDN→optimizer→user),
  OG image also hotlinked.
- **Local copies exist but are unused**: `public/images/sample/*.jpg`, 18 files, 64–264 KB each,
  2.6 MB total, deployed but referenced by no code. Either serve them (needs binary-capable push
  route — the current GitHub connector can't upload JPGs, which is why CDN was chosen) or remove.
- **`ASSET_CREDITS.md` missing** (§9). Partial substitute: `public/images/sample/SOURCES.md` lists
  file → Pexels photo URL + license note, but lacks creator, download date, attribution requirement,
  modifications per §9.
- No `public/images/{hero,dishes,restaurant,…}`, `models/`, `posters/` structure (§9 suggested);
  no GLB/texture assets. `src/app/icon.svg` (gold-arch FP) live ✅. Fonts self-hosted via next/font ✅.
- All sample imagery labelled "Sample" in UI + alt text ✅; replace with real photography before launch (§10).

## 5. Performance / accessibility risks

**Performance**
- Two `priority` hero images (blurred 100vw background + dish) compete for LCP; dish `sizes`
  (55vw/90vw) overshoots its rendered width (≈32vw/52vw) → larger download than needed.
- GSAP + Framer Motion both shipped; 26 client components; total `.next/static/chunks` 1.8 MB
  (largest 452 KB, uncompressed). No CWV measurement yet (§8).
- Blur filters (hero bg `blur-[6px]` scaled, glow, steam, nav `backdrop-blur`) + §3 items 2/4/6.
- Dead Three.js deps (§2) — install/CI weight, zero runtime cost.
- SEO: metadata on public pages ✅, sitemap (6 public pages; dish pages omitted) + robots ✅ live.
  **No canonical URLs anywhere** (`alternates` absent; live HTML has no `rel=canonical`) — §8 gap.
  `metadataBase` falls back to `localhost:3000` while sitemap/robots fall back to the Vercel URL —
  inconsistent until `NEXT_PUBLIC_SITE_URL` is set. **No structured data — correct** per §8
  (business details unverified; do not add until real address/hours exist).

**Accessibility**
- **Gold small text on ivory/cream fails contrast**: `#B69A65` on `#F7F4ED` = **2.45:1**, on cream
  2.19:1 (AA needs 4.5:1) — used for `text-xs` eyebrows on nearly every light section, exactly what
  §2 forbids ("never gold as small body text on a bright background"). Gold on charcoal 6.49:1 ✅,
  on olive 4.25:1 (borderline), charcoal-on-gold CTA 6.49:1 ✅. Warm-grey on ivory 3.57:1 also
  fails for small text. Fix: darker gold/olive for light-section eyebrows, keep bright gold on dark.
- Focus: global `:focus-visible` gold outline ✅ exists, but 2.45:1 on ivory is weak (non-text needs 3:1).
- Alt text: all 19 `<Image>` uses have alt; decorative hero bg/reservation bg correctly `alt=""` ✅.
- Dialogs: cart drawer + menu quick-view have `role=dialog`/`aria-modal` but **no focus trap,
  no Escape-to-close, no focus return** (gallery lightbox does all three ✅). §7 gap.
- `Reveal` ignores reduced motion (Framer JS transforms aren't stopped by the CSS kill-switch).
- Heading order sane (single h1, aria-labelled word spans), landmarks present, chapter markers
  `aria-hidden`, status not colour-alone in admin. Small qty buttons (`p-1.5`) under 44px touch target.

## 6. Prioritized incremental plan (no redesign; each step small + verifiable)

1. **Contrast pass** — darker eyebrow colour on light sections (e.g. olive or deepened gold token),
   warm-grey darkened for small text, focus outline colour per surface. Verify ratios ≥4.5/3:1. *(S)*
2. **Dialog keyboard support** — Escape + focus trap + focus return for cart drawer & quick-view,
   mirroring gallery lightbox. Verify keyboard-only journey. *(S)*
3. **Canonical + site URL** — set `NEXT_PUBLIC_SITE_URL` in Vercel, add `alternates.canonical`
   per public page, unify fallbacks, add dish pages to sitemap. Verify live HTML. *(S, user sets env)*
4. **ASSET_CREDITS.md** — promote SOURCES.md to §9 format (creator/date/license/modifications);
   decide local-vs-CDN imagery once a binary push route exists. *(S)*
5. **Hero perf trim** — drop redundant brightness-filter scrub, correct dish `sizes`, consider
   background not `priority` (dish is LCP), reduce `will-change` layers. Verify screenshots 0/30/60/90/100%. *(S–M)*
6. **Hero robustness** — move fly-through into `gsap.matchMedia` (breakpoint + reduced-motion live),
   kill `quickTo` tweens on unmount, `Reveal` reduced-motion guard. Verify resize + toggle. *(M)*
7. **Delete dead plate-scene + Three deps** — needs a delete-capable route (user/other agent or
   GitHub UI); then remove `three/@react-three/*` until a real GLB exists. *(S, blocked on route)*
8. **CWV baseline** — Lighthouse on live home/menu mobile; record LCP/CLS/INP before further motion work. *(S)*
9. **Launch blockers (user-only)** — real photography/menu/prices/address/hours, DB connection +
   migration + admin, payment credentials; structured data only after details verified. *(user)*

Top 5 = items 1–5: all small, none touches the scroll-story concept or working flows.
