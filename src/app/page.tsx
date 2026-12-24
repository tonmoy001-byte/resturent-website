import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { Reveal } from "@/components/ui/reveal";
import { formatBDT } from "@/lib/menu/filters";
import { featuredItems, getMenuCatalog } from "@/lib/menu/repository";
import { getSiteContent } from "@/lib/content/settings";
import { getApprovedReviews } from "@/lib/admin/queries";
import { isDatabaseConfigured } from "@/lib/db/client";
import { SAMPLE_IMAGES } from "../lib/sample-images";

export const revalidate = 300;

export default async function HomePage() {
  const [catalog, content, reviews] = await Promise.all([
    getMenuCatalog(), getSiteContent(),
    isDatabaseConfigured() ? getApprovedReviews() : Promise.resolve([]),
  ]);
  const signatureDishes = featuredItems(catalog, 3);
  const menuCategories = catalog.categories;
  return (
    <>
      <Hero headline={content.heroHeadline} subtext={content.heroSubtext} />

      {/* Brand introduction — asymmetric editorial */}
      <section className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-36">
        <div className="grid items-start gap-14 lg:grid-cols-12">
          <Reveal className="lg:col-span-5 lg:pt-16">
            <p className="text-xs uppercase tracking-[.35em] text-gold">Our philosophy</p>
            <h2 className="display mt-6 text-5xl leading-[1.02] md:text-6xl">More Than Dining.<br />An Experience.</h2>
            <div className="rule my-8 w-24" />
            <p className="max-w-md leading-8 text-charcoal/70">Placeholder brand copy, editable from the admin dashboard in Phase 7: seasonal ingredients, patient preparation, and hospitality that lets the food speak first.</p>
            <Link href="/about" className="mt-8 inline-flex items-center gap-2 text-sm uppercase tracking-[.18em] text-olive hover:text-gold">Our story <ArrowRight size={16} /></Link>
          </Reveal>
          <Reveal delay={0.15} className="relative lg:col-span-7">
            <div className="relative aspect-[4/3] overflow-hidden">
              <Image src={SAMPLE_IMAGES["interior.jpg"]} alt="Sample photo of dishes being served in a restaurant" fill className="object-cover" sizes="(min-width:1024px) 58vw, 100vw" />
            </div>
            <div className="relative -mt-24 ml-auto w-52 border-8 border-ivory md:-mt-36 md:w-72">
              <Image src={SAMPLE_IMAGES["dessert.jpg"]} alt="Sample photo of a plated dessert" width={720} height={540} className="object-cover" />
            </div>
            <p className="mt-3 text-right text-xs text-warm-grey">Sample photography</p>
          </Reveal>
        </div>
      </section>

      {/* Signature dishes — creative offset grid, no invented prices */}
      <section className="bg-cream/60 py-24 md:py-32">
        <div className="mx-auto max-w-7xl px-5 md:px-10">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs uppercase tracking-[.35em] text-gold">From the kitchen</p>
              <h2 className="display mt-5 text-5xl md:text-6xl">Signature Dishes</h2>
            </div>
            <p className="max-w-xs text-sm leading-7 text-charcoal/60">{catalog.source === "sample" ? "Sample selection — dishes and prices are labelled samples until the real menu is published." : "Featured dishes from the live menu."}</p>
          </Reveal>
          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {signatureDishes.map((dish, i) => (
              <Reveal key={dish.slug} delay={i * 0.12} className={i === 1 ? "md:mt-16" : i === 2 ? "md:mt-32" : ""}>
                <article className="group">
                  <Link href={`/menu/${dish.slug}`} className="relative block aspect-[4/5] overflow-hidden">
                    {dish.images[0] && <Image src={dish.images[0].url} alt={dish.images[0].alt ?? dish.name} fill className="object-cover transition-transform duration-700 group-hover:scale-105" sizes="(min-width:768px) 30vw, 100vw" />}
                    {dish.isSample && <span className="absolute left-4 top-4 bg-charcoal/80 px-3 py-1 text-[11px] uppercase tracking-[.2em] text-ivory">Sample</span>}
                  </Link>
                  <p className="mt-6 text-xs uppercase tracking-[.3em] text-gold">{dish.categoryName}</p>
                  <h3 className="display mt-2 text-3xl"><Link href={`/menu/${dish.slug}`} className="hover:text-olive">{dish.name}</Link></h3>
                  <p className="mt-3 text-sm leading-7 text-charcoal/65">{dish.shortDescription}</p>
                  <p className="mt-4 text-sm text-olive">{formatBDT(dish.price)}{dish.isSample ? " sample price" : ""}</p>
                  <Link href={`/menu/${dish.slug}`} className="mt-3 inline-flex items-center gap-2 text-sm uppercase tracking-[.18em] hover:text-gold">View dish <ArrowRight size={15} /></Link>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Culinary experience — dark editorial */}
      <section className="bg-olive text-ivory">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-2">
          <div className="relative min-h-[420px]">
            <Image src={SAMPLE_IMAGES["chef.jpg"]} alt="Sample photo of a chef at work in the kitchen" fill className="object-cover" sizes="(min-width:1024px) 50vw, 100vw" />
          </div>
          <Reveal className="flex flex-col justify-center px-5 py-20 md:px-14">
            <p className="text-xs uppercase tracking-[.35em] text-gold">The craft</p>
            <h2 className="display mt-6 text-5xl leading-[1.05] md:text-6xl">Composed with<br />intention.</h2>
            <p className="mt-7 max-w-md leading-8 text-ivory/75">Placeholder culinary copy: ingredients chosen at their peak, techniques practised daily, plates finished by hand. Final chef and kitchen story to be supplied.</p>
            <div className="rule my-9 w-24" />
            <ul className="space-y-4 text-sm tracking-wide text-ivory/80">
              <li>Seasonal ingredients, sourced with care</li>
              <li>Preparation rooted in classic technique</li>
              <li>Presentation as part of the flavour</li>
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Menu preview — editorial index */}
      <section id="menu-preview" className="mx-auto max-w-7xl px-5 py-24 md:px-10 md:py-32">
        <Reveal>
          <p className="text-xs uppercase tracking-[.35em] text-gold">The menu</p>
          <h2 className="display mt-5 text-5xl md:text-6xl">A menu in chapters</h2>
        </Reveal>
        <div className="mt-14 grid gap-x-16 md:grid-cols-2">
          {menuCategories.map((cat, i) => (
            <Reveal key={cat.slug} delay={(i % 2) * 0.06}>
              <Link href={`/menu?category=${cat.slug}`} className="group flex items-baseline justify-between border-t border-charcoal/15 py-5">
                <span className="display text-3xl transition-colors group-hover:text-olive">{cat.name}</span>
                <span className="text-xs uppercase tracking-[.25em] text-warm-grey">{cat.itemCount} dish{cat.itemCount === 1 ? "" : "es"}</span>
              </Link>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-14 text-center"><Link href="/menu" className="btn btn-dark">View Full Menu</Link></Reveal>
      </section>

      {/* Atmosphere */}
      <section className="relative">
        <div className="relative h-[68vh] min-h-[440px]">
          <Image src={SAMPLE_IMAGES["garden.jpg"]} alt="Sample overhead photo of a composed dish and fresh ingredients" fill className="object-cover" sizes="100vw" />
          <div className="absolute inset-0 bg-charcoal/45" />
          <Reveal className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center text-ivory">
            <p className="text-xs uppercase tracking-[.35em] text-gold">The room</p>
            <h2 className="display mt-5 max-w-3xl text-5xl leading-[1.05] md:text-7xl">Evenings, set in ivory and gold.</h2>
            <p className="mt-5 text-sm text-ivory/70">Sample photography — real interior images to be supplied.</p>
          </Reveal>
        </div>
      </section>

      {/* Guest stories — only admin-approved reviews; honest empty state */}
      <section className="mx-auto max-w-5xl px-5 py-24 text-center">
        <Reveal>
          <p className="text-xs uppercase tracking-[.35em] text-gold">Guest stories</p>
          {reviews.length ? (
            <>
              <h2 className="display mt-5 text-4xl md:text-5xl">From our guests</h2>
              <div className="mt-12 grid gap-10 text-left md:grid-cols-3">
                {reviews.map((r) => (
                  <figure key={r.id} className="border-t border-gold/40 pt-6">
                    <p aria-label={`${r.rating} of 5 stars`} className="text-gold">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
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
        </Reveal>
      </section>

      {/* Reservation CTA */}
      <section className="bg-charcoal text-ivory">
        <Reveal className="mx-auto max-w-4xl px-5 py-24 text-center md:py-32">
          <p className="text-xs uppercase tracking-[.35em] text-gold">Reservations</p>
          <h2 className="display mt-6 text-6xl leading-none md:text-7xl">Your Table Awaits.</h2>
          <p className="mx-auto mt-6 max-w-md leading-8 text-ivory/70">Reservation requests are reviewed by the restaurant — never auto-confirmed. Requests are reviewed by the restaurant.</p>
          <Link href="/reservations" className="btn btn-gold mt-10">Reserve Your Experience</Link>
        </Reveal>
      </section>
    </>
  );
}
