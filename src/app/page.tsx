import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { CinematicStory } from "@/components/home/cinematic-story";
import { formatBDT } from "@/lib/menu/filters";
import { featuredItems, getMenuCatalog } from "@/lib/menu/repository";
import { getSiteContent } from "@/lib/content/settings";
import { getApprovedReviews } from "@/lib/admin/queries";
import { isDatabaseConfigured } from "@/lib/db/client";
import { SAMPLE_IMAGES } from "../lib/sample-images";

export const revalidate = 300;

/**
 * Scroll-based cinematic storytelling:
 * Hero (camera pulls away) → Philosophy (ivory panel rises) → Signature
 * (photography prominent) → Culinary Craft (crossfade) → Interior
 * (room opens) → Reservation (final frame). Choreography lives in
 * CinematicStory — section-level only, never per-element.
 */
export default async function HomePage() {
  const [catalog, content, reviews] = await Promise.all([
    getMenuCatalog(), getSiteContent(),
    isDatabaseConfigured() ? getApprovedReviews() : Promise.resolve([]),
  ]);
  const signatureDishes = featuredItems(catalog, 3);
  const menuCategories = catalog.categories;
  return (
    <CinematicStory>
      <Hero headline={content.heroHeadline} subtext={content.heroSubtext} />

      {/* 01 · Restaurant Philosophy — revealed underneath as the camera passes through the dish arch */}
      <section data-story="philosophy" className="relative z-20 -mt-[100svh] motion-reduce:mt-0">
        <div data-story-panel className="bg-ivory shadow-[0_-30px_60px_rgba(25,26,24,.35)]">
          <div className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
            <div className="grid items-start gap-14 lg:grid-cols-12">
              <div data-philosophy-copy className="lg:col-span-5 lg:pt-16">
                <p className="text-xs uppercase tracking-[.35em] text-gold-deep">01 · Our philosophy</p>
                <h2 className="display mt-6 text-5xl leading-[1.02] md:text-6xl">More Than Dining.<br />An Experience.</h2>
                <div className="rule my-8 w-24" />
                <p className="max-w-md leading-8 text-charcoal/70">Placeholder brand copy, editable from the admin dashboard: seasonal ingredients, patient preparation, and hospitality that lets the food speak first.</p>
                <Link href="/about" className="mt-8 inline-flex items-center gap-2 text-sm uppercase tracking-[.18em] text-olive hover:text-gold-deep">Our story <ArrowRight size={16} /></Link>
              </div>
              <div data-philosophy-images className="relative lg:col-span-7">
                <div data-philosophy-main className="relative aspect-[4/3] overflow-hidden">
                  <Image src={SAMPLE_IMAGES["interior.jpg"]} alt="Sample photo of dishes being served in a restaurant" fill className="object-cover" sizes="(min-width:1024px) 58vw, 100vw" />
                </div>
                <div className="relative -mt-24 ml-auto w-52 border-8 border-ivory md:-mt-36 md:w-72">
                  <Image src={SAMPLE_IMAGES["dessert.jpg"]} alt="Sample photo of a plated dessert" width={720} height={540} className="object-cover" />
                </div>
                <p className="mt-3 text-right text-xs text-warm-grey">Sample photography</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 02 · Signature Dishes — photography becomes prominent */}
      <section data-story="signature" className="bg-cream/60 py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-5 md:px-10">
          <div data-signature-head className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs uppercase tracking-[.35em] text-gold-deep">02 · From the kitchen</p>
              <h2 className="display mt-5 text-5xl md:text-6xl">Signature Dishes</h2>
            </div>
            <p className="max-w-xs text-sm leading-7 text-charcoal/60">{catalog.source === "sample" ? "Sample selection — dishes and prices are labelled samples until the real menu is published." : "Featured dishes from the live menu."}</p>
          </div>
          <div data-signature-grid className="mt-16 grid gap-10 md:grid-cols-3">
            {signatureDishes.map((dish, i) => (
              <article key={dish.slug} className={`group ${i === 1 ? "md:mt-16" : i === 2 ? "md:mt-32" : ""}`}>
                <Link href={`/menu/${dish.slug}`} className="relative block aspect-[4/5] overflow-hidden">
                  {dish.images[0] && <Image src={dish.images[0].url} alt={dish.images[0].alt ?? dish.name} fill className="object-cover transition-transform duration-700 group-hover:scale-105" sizes="(min-width:768px) 30vw, 100vw" />}
                  {dish.isSample && <span className="absolute left-4 top-4 bg-charcoal/80 px-3 py-1 text-[11px] uppercase tracking-[.2em] text-ivory">Sample</span>}
                </Link>
                <p className="mt-6 text-xs uppercase tracking-[.3em] text-gold-deep">{dish.categoryName}</p>
                <h3 className="display mt-2 text-3xl"><Link href={`/menu/${dish.slug}`} className="hover:text-olive">{dish.name}</Link></h3>
                <p className="mt-3 text-sm leading-7 text-charcoal/65">{dish.shortDescription}</p>
                <p className="mt-4 text-sm text-olive">{formatBDT(dish.price)}{dish.isSample ? " sample price" : ""}</p>
                <Link href={`/menu/${dish.slug}`} className="mt-3 inline-flex items-center gap-2 text-sm uppercase tracking-[.18em] hover:text-gold-deep">View dish <ArrowRight size={15} /></Link>
              </article>
            ))}
          </div>

          {/* Menu chapters — part of the signature movement */}
          <div data-story-group className="mt-28 border-t border-charcoal/10 pt-16">
            <p className="text-xs uppercase tracking-[.35em] text-gold-deep">The menu</p>
            <h3 className="display mt-4 text-4xl md:text-5xl">A menu in chapters</h3>
            <div className="mt-10 grid gap-x-16 md:grid-cols-2">
              {menuCategories.map((cat) => (
                <Link key={cat.slug} href={`/menu?category=${cat.slug}`} className="group flex items-baseline justify-between border-t border-charcoal/15 py-5">
                  <span className="display text-3xl transition-colors group-hover:text-olive">{cat.name}</span>
                  <span className="text-xs uppercase tracking-[.25em] text-warm-grey">{cat.itemCount} dish{cat.itemCount === 1 ? "" : "es"}</span>
                </Link>
              ))}
            </div>
            <div className="mt-12 text-center"><Link href="/menu" className="btn btn-dark">View Full Menu</Link></div>
          </div>
        </div>
      </section>

      {/* 03 · Culinary Craft — chef dissolves into ingredients */}
      <section data-story="craft" className="surface-dark bg-olive text-ivory">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-2">
          <div data-craft-media className="relative min-h-[420px] overflow-hidden">
            <Image src={SAMPLE_IMAGES["chef.jpg"]} alt="Sample photo of a chef at work in the kitchen" fill className="object-cover" sizes="(min-width:1024px) 50vw, 100vw" />
            <div data-craft-top className="absolute inset-0 opacity-0">
              <Image src={SAMPLE_IMAGES["garden.jpg"]} alt="Sample overhead photo of a composed dish and fresh ingredients" fill className="object-cover" sizes="(min-width:1024px) 50vw, 100vw" />
            </div>
            <p className="absolute bottom-4 left-4 bg-charcoal/70 px-3 py-1 text-[11px] uppercase tracking-[.2em] text-ivory">Sample photography</p>
          </div>
          <div data-craft-copy className="flex flex-col justify-center px-5 py-20 md:px-14">
            <p className="text-xs uppercase tracking-[.35em] text-gold-bright">03 · The craft</p>
            <h2 className="display mt-6 text-5xl leading-[1.05] md:text-6xl">Composed with<br />intention.</h2>
            <p className="mt-7 max-w-md leading-8 text-ivory/75">Placeholder culinary copy: ingredients chosen at their peak, techniques practised daily, plates finished by hand. Final chef and kitchen story to be supplied.</p>
            <div className="rule my-9 w-24" />
            <ul className="space-y-4 text-sm tracking-wide text-ivory/80">
              <li>Seasonal ingredients, sourced with care</li>
              <li>Preparation rooted in classic technique</li>
              <li>Presentation as part of the flavour</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 04 · Restaurant Interior — the room opens up */}
      <section data-story="interior" className="relative">
        <div data-interior-media className="relative h-[82vh] min-h-[480px] overflow-hidden">
          <Image src={SAMPLE_IMAGES["interior.jpg"]} alt="Sample photo of a fine-dining restaurant interior" fill className="object-cover" sizes="100vw" />
          <div data-interior-overlay className="absolute inset-0 bg-charcoal opacity-40" />
          <div data-interior-copy className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center text-ivory">
            <p className="text-xs uppercase tracking-[.35em] text-gold">04 · The room</p>
            <h2 className="display mt-5 max-w-3xl text-5xl leading-[1.05] md:text-7xl">Evenings, set in ivory and gold.</h2>
            <p className="mt-5 text-sm text-ivory/70">Sample photography — real interior images to be supplied.</p>
          </div>
        </div>
      </section>

      {/* Guest stories — only admin-approved reviews; honest empty state */}
      <section className="mx-auto max-w-5xl px-5 py-24 text-center">
        <div data-story-group>
          <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Guest stories</p>
          {reviews.length ? (
            <>
              <h2 className="display mt-5 text-4xl md:text-5xl">From our guests</h2>
              <div className="mt-12 grid gap-10 text-left md:grid-cols-3">
                {reviews.map((r) => (
                  <figure key={r.id} className="border-t border-gold/40 pt-6">
                    <p aria-label={`${r.rating} of 5 stars`} className="text-gold-deep">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                    <blockquote className="mt-3 leading-7 text-charcoal/75">{r.body}</blockquote>
                    <figcaption className="mt-3 text-sm text-charcoal/55">— {r.authorName}</figcaption>
                  </figure>
                ))}
              </div>
            </>
          ) : (
            <>
              <h2 className="display mt-5 text-4xl md:text-5xl">Coming soon</h2>
              <p className="mx-auto mt-5 max-w-md leading-8 text-charcoal/65">Only verified, admin-approved guest reviews will appear here. None have been collected yet, so we invent none.</p>
            </>
          )}
        </div>
      </section>

      {/* 05 · Reservation — final frame */}
      <section data-story="reservation" className="surface-dark relative overflow-hidden text-ivory">
        <div data-reservation-media className="absolute inset-0">
          <Image src={SAMPLE_IMAGES["table.jpg"]} alt="" fill className="object-cover" sizes="100vw" />
        </div>
        <div data-reservation-overlay className="absolute inset-0 bg-charcoal opacity-85" />
        <div data-reservation-copy className="relative mx-auto max-w-4xl px-5 py-28 text-center md:py-40">
          <p className="text-xs uppercase tracking-[.35em] text-gold">05 · Reservations</p>
          <h2 className="display mt-6 text-6xl leading-none md:text-7xl">Your Table Awaits.</h2>
          <p className="mx-auto mt-6 max-w-md leading-8 text-ivory/70">Reservation requests are reviewed by the restaurant — never auto-confirmed.</p>
          <Link href="/reservations" className="btn btn-gold mt-10">Reserve Your Experience</Link>
          <p className="mt-6 text-xs text-ivory/40">Sample photography</p>
        </div>
      </section>
    </CinematicStory>
  );
}
