# Food Park --- AI Coding Agent Instructions

> Project: Food Park, a premium fine-dining restaurant website in
> Bangladesh\
> Visual direction: Modern editorial, cinematic, warm, elegant\
> Core stack: Next.js App Router, TypeScript, Tailwind CSS, Three.js /
> React Three Fiber, GSAP\
> Primary objective: Improve the existing website without destroying
> working pages, interactions, or the current scroll-story concept.

## 1. How to work in this repository

Before changing code:

1.  Inspect the repository, package manager, current routes, components,
    styles, assets, and environment variables.
2.  Read the existing homepage and animation implementation. Find all
    GSAP timelines, ScrollTriggers, Three.js canvases, event listeners,
    and cleanup logic.
3.  Run the existing lint, type-check, tests, and production build if
    available. Record the baseline failures before editing.
4.  Identify which features are already implemented. Do not replace
    working functionality with mockups.
5.  Create a short implementation plan and work in small, verifiable
    steps.

Do not assume the repository matches a suggested folder structure.
Follow its existing conventions unless there is a clear technical reason
to change them.

### Non-negotiable rules

-   Do not rebuild the entire project from scratch.
-   Do not delete or rename routes without checking every reference.
-   Do not replace real data flows with hardcoded demo data.
-   Do not invent restaurant facts, address, prices, phone numbers,
    opening hours, reviews, awards, or payment credentials.
-   Do not claim a payment, reservation, email, or order integration
    works until it has been configured and tested.
-   Do not put secrets in client-side code or commit `.env` files.
-   Do not add dependencies if the existing stack can do the job.
-   Keep the customer-facing storefront separate from the admin
    experience.
-   Preserve accessibility, keyboard navigation, reduced-motion support,
    and mobile usability.

## 2. Food Park design system

### Brand character

Food Park should feel like a contemporary fine-dining destination:
confident, editorial, atmospheric, and welcoming. Avoid the appearance
of a generic restaurant template.

### Suggested palette

Use CSS variables or Tailwind theme tokens so colors remain consistent.

  Token             Value       Usage
  ----------------- ----------- ---------------------------------
  `--fp-ivory`      `#F7F4ED`   Main light background
  `--fp-cream`      `#EDE7DB`   Alternate light sections
  `--fp-charcoal`   `#191A18`   Hero, footer, dark sections
  `--fp-olive`      `#303D2F`   Culinary/story sections
  `--fp-gold`       `#B69A65`   Accent, fine rules, primary CTA
  `--fp-muted`      `#858078`   Secondary text

Use gold sparingly. Maintain readable contrast; never use gold as small
body text on a bright background.

### Typography

Recommended direction: - Display serif: Cormorant Garamond or Playfair
Display. - Sans-serif UI/body: DM Sans or Inter. - Use `next/font` where
possible to self-host and optimize fonts. - Use a restrained type scale
with large editorial headings and comfortable body line-height.

### Layout

-   Use generous whitespace and strong image composition.
-   Prefer asymmetric editorial grids over repetitive rounded cards.
-   Use consistent page gutters and a clear max-width system.
-   Use thin borders and subtle separators instead of excessive shadows.
-   Keep buttons and form controls visually consistent.
-   Do not use rounded image masks everywhere; reserve distinctive
    shapes for intentional art direction.

## 3. Homepage and scroll-story direction

Preserve the existing homepage section order unless the project owner
explicitly changes it:

1.  Hero
2.  Restaurant philosophy
3.  Signature dishes
4.  Menu categories / menu chapters
5.  Culinary craft
6.  Restaurant atmosphere
7.  Guest stories
8.  Reservation CTA
9.  Footer

### Hero

Create a cinematic full-viewport composition: - Transparent navigation
over the hero. - Food Park wordmark. - Left-aligned editorial headline
and concise supporting copy. - Primary CTA: Explore Our Menu. -
Secondary CTA: Reserve Your Table. - A high-quality plated-food visual
on the right. - Dark charcoal environment, warm practical lighting,
restrained gold accents.

The food visual must feel integrated into the scene. Avoid a
low-resolution food photo cropped into a large rounded rectangle. If a
true 3D food asset is not available, use a carefully art-directed
photographic composition and do not pretend it is interactive 3D.

### Scroll transitions

Treat the page as one connected visual story, not a stack of unrelated
entrance animations.

-   Transition the hero from charcoal into the warm ivory philosophy
    section gradually.
-   Let the hero image scale or reposition only when the transition is
    tied to scroll progress.
-   Use image masks, subtle parallax, and typography reveals sparingly.
-   Use pinned sections only where they add storytelling value.
-   Avoid pinning every section or hijacking normal browser scrolling.
-   Do not animate every text node independently.
-   Ensure the final layout remains readable when animation is disabled.

### GSAP implementation rules

-   Use GSAP context or the framework-appropriate cleanup pattern.
-   Scope selectors to the component.
-   Kill/revert timelines and ScrollTriggers on unmount.
-   Avoid duplicate ScrollTriggers during route changes or React Strict
    Mode.
-   Do not mix multiple scroll libraries for the same section.
-   Avoid animating layout-heavy properties continuously; prefer
    transforms and opacity.
-   Test refresh, resize, route navigation, and browser back/forward.
-   Respect `prefers-reduced-motion`.
-   On touch/mobile devices, simplify or disable expensive pinned
    sequences.

### Three.js / React Three Fiber rules

-   Keep the 3D scene isolated in a client component and dynamically
    load it when appropriate.
-   Provide a static poster/fallback image before the scene is ready.
-   Use GLB/GLTF assets with optimized textures and sensible polygon
    counts.
-   Use compressed textures where the pipeline supports them.
-   Limit real-time lights, shadows, particles, and post-processing.
-   Avoid large environment maps and huge textures on mobile.
-   Pause or reduce rendering when the scene is not visible, where
    practical.
-   Handle WebGL failure gracefully.
-   Do not make navigation, menu browsing, ordering, or reservations
    depend on WebGL.
-   Do not use a random collection of floating ingredients. Every object
    must support the food composition.
-   Make pointer interaction subtle; the scene should not feel like a
    game.

## 4. Responsive behavior

Design deliberately for: - Large desktop - Laptop - Tablet - Mobile

Mobile requirements: - Use a separate composition or simplified scene
when needed. - Never let the 3D canvas block the headline or CTAs. -
Avoid horizontal overflow. - Make navigation, cart, menu filters, and
forms touch-friendly. - Disable or simplify pinned scroll sequences that
feel awkward on touch. - Keep a useful static hero if WebGL is
unavailable or reduced motion is requested.

## 5. Functional website requirements

The storefront should retain and progressively implement these
routes/features where they exist in the repository:

-   Home
-   Menu listing with category filtering and search
-   Individual menu item detail
-   About / Our Story
-   Gallery
-   Reservations
-   Contact
-   Cart
-   Checkout
-   Order confirmation / tracking

### Menu data

Menu items should be data-driven, not copied into UI components.
Support: - Name, slug, description - Category - Price in BDT - Images -
Availability - Ingredients and allergens, when supplied - Variants and
add-ons, when required - Featured status

Do not publish sample food prices as real prices. Mark seed/demo content
clearly.

### Cart and checkout

-   Recalculate prices on the server.
-   Validate quantity, variants, add-ons, discounts, and delivery fees
    server-side.
-   Never trust a client-submitted total.
-   Prevent duplicate order submission.
-   Save a stable snapshot of item names, selected options, and prices
    in each order.
-   Do not show payment success until verified by the payment provider.
-   Keep payment provider secrets server-side.

### Reservations

-   Validate dates and times on the server.
-   Use the restaurant's configured opening hours and booking rules.
-   Prevent overbooking with database-level safeguards or transactions.
-   Make pending vs confirmed status explicit.
-   Do not invent capacity or opening hours.

### Bangladesh localization

-   Display currency as BDT / ৳.
-   Use `Asia/Dhaka` for restaurant-facing date/time presentation.
-   Validate Bangladeshi phone numbers appropriately without assuming
    every customer uses one format.
-   Keep delivery areas, fees, payment methods, and provider settings
    configurable.
-   Integrate local payment providers only after merchant credentials
    and official integration requirements are supplied.

## 6. Admin requirements

The admin dashboard must be a real protected application, not a
decorative UI.

Where implemented, administrators/staff should be able to: - Create,
edit, archive, and manage menu items and categories. - Update
availability and prices. - Review and update orders. - Review, approve,
reject, and manage reservations. - Manage gallery content and homepage
copy. - Configure operating hours, delivery settings, and restaurant
contact details. - View basic business metrics with clearly defined
calculations.

Enforce permissions on the server for every protected action. Hiding an
admin button is not authorization.

## 7. Accessibility and quality

-   Use semantic HTML landmarks and correct heading order.
-   Add useful alt text to meaningful images; decorative images should
    have empty alt text.
-   Ensure visible keyboard focus.
-   Make dialogs and mobile navigation keyboard accessible.
-   Use accessible labels and error messages on forms.
-   Check color contrast.
-   Respect reduced-motion settings.
-   Do not communicate status by color alone.
-   Avoid autoplay audio.

## 8. Performance and SEO

-   Use Next.js image optimization for raster imagery.
-   Lazy-load below-the-fold images and 3D scenes.
-   Preload only truly critical assets.
-   Avoid layout shift by reserving image/canvas dimensions.
-   Split large client components and dynamically load expensive
    features.
-   Avoid unnecessary client components.
-   Add page metadata, canonical URLs, sitemap, and robots rules.
-   Add restaurant structured data only when the business details are
    verified.
-   Test Core Web Vitals and production build after significant changes.

## 9. Suggested asset organization

Keep assets local and versioned where licensing permits.

``` text
public/
  images/
    hero/
    dishes/
    restaurant/
    ingredients/
    gallery/
  models/
    hero-food/
    ingredients/
  environments/
  posters/
```

Maintain an `ASSET_CREDITS.md` file recording: - Asset filename - Source
URL - Creator - License - Required attribution - Date downloaded - Any
modifications

Do not hotlink third-party images in production unless the provider
explicitly permits it and the usage is reliable.

## 10. Recommended resource library

Use official documentation first. Check the license on each individual
asset before shipping it.

### Core development

-   Next.js App Router: https://nextjs.org/docs/app
-   Next.js image optimization:
    https://nextjs.org/docs/app/building-your-application/optimizing/images
-   Next.js fonts:
    https://nextjs.org/docs/app/api-reference/components/font
-   Tailwind CSS: https://tailwindcss.com/docs
-   TypeScript: https://www.typescriptlang.org/docs/

### Three.js and animation

-   Three.js documentation: https://threejs.org/docs/
-   React Three Fiber documentation: https://r3f.docs.pmnd.rs/
-   Drei helpers: https://github.com/pmndrs/drei
-   GSAP documentation: https://gsap.com/docs/v3/
-   GSAP ScrollTrigger: https://gsap.com/docs/v3/Plugins/ScrollTrigger/

Use React Three Fiber for the React scene. Use Drei only for helpers
that genuinely simplify the scene. Use GSAP ScrollTrigger for carefully
scoped scroll sequences.

### Food photography

-   Unsplash: https://unsplash.com/
-   Unsplash license: https://unsplash.com/license
-   Pexels: https://www.pexels.com/
-   Pexels license: https://www.pexels.com/license/

Use these for temporary design imagery or where the license permits the
intended use. For the final restaurant site, prefer original Food Park
food photography so the menu accurately represents the dishes customers
receive.

### 3D food models

-   Mint CC0 food and beverage models:
    https://mint.gg/free-3d-models/collection/food-and-beverages
-   Mint food and meal models:
    https://mint.gg/free-3d-models/collection/food-and-meals
-   Poly Pizza: https://poly.pizza/
-   Sketchfab: https://sketchfab.com/

Prefer GLB/GLTF. Check each model's license and attribution
requirements. A platform having free models does not mean every model on
it has the same license. Avoid models with unclear licensing.

### Textures and environment maps

-   Poly Haven: https://polyhaven.com/
-   ambientCG: https://ambientcg.com/

Check the current license and file details before use. Use small,
optimized textures and environment maps for the web.

### Fonts and icons

-   Google Fonts: https://fonts.google.com/
-   Cormorant Garamond:
    https://fonts.google.com/specimen/Cormorant+Garamond
-   DM Sans: https://fonts.google.com/specimen/DM+Sans
-   Lucide icons: https://lucide.dev/

Use a restrained icon set. Do not use emoji as interface icons.

## 11. Suggested asset search briefs

When sourcing or generating assets, use consistent art direction:

### Hero visual

"Photorealistic fine-dining plated main course, premium dark ceramic
plate, warm directional restaurant lighting, charcoal background, subtle
steam, elegant composition, editorial food photography, wide horizontal
framing, no text, no watermark."

### Dish photography

"Premium restaurant menu photography, single dish, natural ingredients,
accurate portion, clean composition, soft directional light, neutral
warm background, top-down or 45-degree angle, no text, no watermark."

### Restaurant interior

"Contemporary fine-dining restaurant interior, warm ambient lighting,
natural materials, intimate atmosphere, refined table setting, editorial
architectural photography, no people in focus, no text."

### 3D model brief

"High-quality realistic plated gourmet dish, clean topology, PBR
materials, optimized GLB/glTF, centered origin, suitable for a real-time
web scene, moderate polygon count, no unnecessary rigging."

Do not use generated images as evidence of the actual restaurant, actual
menu items, or actual interior. Label concept imagery internally until
replaced with real assets.

## 12. Definition of done

A task is complete only when: - The requested page or component works,
not just looks complete. - Existing routes and features still work. -
Desktop and mobile layouts have been checked. - Animations clean up
correctly and do not duplicate. - Reduced-motion and WebGL fallback
behavior work. - No console errors or obvious layout shifts remain. -
Lint, type-check, tests, and production build pass, or any pre-existing
failures are documented. - Any new asset has a recorded source and
license. - The agent summarizes files changed, behavior implemented,
tests run, and remaining configuration.

## 13. First task for the coding agent

Start by auditing the current Food Park repository and the existing
homepage animation implementation.

Return: 1. Current route and component map. 2. Existing animation
inventory (GSAP, ScrollTrigger, Three.js, CSS). 3. Problems found in the
current scroll experience. 4. Existing assets and their formats/sizes.
5. Performance and accessibility risks. 6. A prioritized implementation
plan.

Do not start a full redesign until this audit is complete. Then
implement the highest-impact improvements incrementally.
