import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/ui/reveal";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

export const metadata: Metadata = {
  alternates: { canonical: "/about" },
  title: "Our Story",
  description: "The Food Park story — philosophy, culinary approach, ingredients, hospitality and atmosphere. Fine dining in Bangladesh.",
  openGraph: { title: "Our Story · Food Park", description: "More than dining. An experience.", images: [SAMPLE_IMAGES["interior.jpg"]] },
};

// Placeholder editorial copy: clearly labelled, admin-editable in Phase 7.
// No invented history, awards, dates or claims about the restaurant.
const SECTIONS = [
  {
    id: "philosophy", eyebrow: "Philosophy", title: "More Than Dining. An Experience.",
    body: "Placeholder copy — final story to be supplied by the restaurant. Food Park is being shaped around a simple belief: a meal should be composed, not merely served. Every plate, pause and pour is part of one quiet piece of theatre.",
    image: SAMPLE_IMAGES["interior.jpg"], alt: "Sample photo of a restaurant interior",
  },
  {
    id: "culinary-approach", eyebrow: "Culinary Approach", title: "Cooked with Intention",
    body: "Placeholder copy — final story to be supplied. The kitchen works in small, deliberate movements: seasonal produce, patient stocks, fire where fire belongs, and restraint everywhere else. Technique serves flavour, never the reverse.",
    image: SAMPLE_IMAGES["chef.jpg"], alt: "Sample photo of a chef at work",
  },
  {
    id: "ingredients", eyebrow: "Ingredients", title: "Honest Ingredients, Honoured Simply",
    body: "Placeholder copy — final sourcing story to be supplied. Exceptional ingredients need little disguise. We choose carefully, prepare thoughtfully, and let each element speak in its own voice on the plate.",
    image: SAMPLE_IMAGES["garden.jpg"], alt: "Sample photo of a composed vegetable dish",
  },
  {
    id: "hospitality", eyebrow: "Hospitality", title: "Warmth Without Ceremony",
    body: "Placeholder copy — final story to be supplied. Fine dining should never feel stiff. Service at Food Park aims to be attentive, unhurried and genuinely warm — the kind of welcome that turns a table into an evening.",
    image: SAMPLE_IMAGES["table.jpg"], alt: "Sample photo of a set dining table",
  },
  {
    id: "atmosphere", eyebrow: "Atmosphere", title: "An Evening, Composed",
    body: "Placeholder copy — final story to be supplied. Low light, considered space, and room to linger. The room is designed the way the menu is written: generous, calm, and quietly luxurious.",
    image: SAMPLE_IMAGES["hero-fallback.jpg"], alt: "Sample photo of an evening dining setting",
  },
];

export default function AboutPage() {
  return (
    <div className="pt-20">
      <header className="mx-auto max-w-7xl px-5 pb-6 pt-14 md:px-10 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park · Bangladesh</p>
        <h1 className="display mt-5 max-w-3xl text-6xl leading-none md:text-8xl">Our Story</h1>
        <p className="mt-6 max-w-xl leading-8 text-charcoal/70">
          An artful expression of taste, in the making. The words below are
          placeholder copy until the restaurant supplies its final story —
          the intention behind them is real.
        </p>
        <p className="mt-6 max-w-xl border border-gold/50 bg-cream px-5 py-4 text-sm">
          <strong className="uppercase tracking-[.12em]">Placeholder copy.</strong>{" "}
          Brand history and philosophy are editable in admin (Phase 7); sample
          photography is labelled.
        </p>
      </header>

      {SECTIONS.map((s, i) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}
          className={i % 2 === 1 ? "bg-cream/60" : ""}>
          <div className={`mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-2 lg:gap-16`}>
            <Reveal className={i % 2 === 1 ? "lg:order-2" : ""}>
              <figure className="relative aspect-[4/3] overflow-hidden">
                <Image src={s.image} alt={s.alt} fill loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
                <figcaption className="absolute bottom-3 left-3 bg-charcoal/80 px-2.5 py-1 text-[11px] uppercase tracking-[.2em] text-ivory">
                  Sample
                </figcaption>
              </figure>
            </Reveal>
            <Reveal delay={0.1} className={i % 2 === 1 ? "lg:order-1" : ""}>
              <p className="text-xs uppercase tracking-[.35em] text-gold-deep">{s.eyebrow}</p>
              <h2 id={`${s.id}-title`} className="display mt-4 text-4xl leading-tight md:text-5xl">{s.title}</h2>
              <div className="rule my-7 w-20" />
              <p className="max-w-lg leading-8 text-charcoal/70">{s.body}</p>
            </Reveal>
          </div>
        </section>
      ))}

      <section className="bg-charcoal text-ivory">
        <div className="mx-auto max-w-7xl px-5 py-20 text-center md:px-10">
          <p className="text-xs uppercase tracking-[.35em] text-gold-bright">Begin</p>
          <h2 className="display mx-auto mt-5 max-w-2xl text-5xl leading-tight md:text-6xl">
            Taste the story for yourself.
          </h2>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link href="/menu" className="btn btn-gold">Explore Our Menu</Link>
            <Link href="/reservations" className="btn btn-outline">Make a Reservation</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
