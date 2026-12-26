import type { Metadata } from "next";
import Image from "next/image";
import { MenuExplorer } from "@/components/menu/menu-explorer";
import { parseMenuFilters } from "@/lib/menu/filters";
import { getMenuCatalog } from "@/lib/menu/repository";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

export const revalidate = 300;
export const metadata: Metadata = {
  alternates: { canonical: "/menu" },
  title: "Our Menu",
  description: "Explore the Food Park menu — starters, seafood, pasta, biryani and more, composed with intention in Bangladesh.",
  openGraph: { title: "Our Menu · Food Park", images: [SAMPLE_IMAGES["salmon.jpg"]] },
};

export default async function MenuPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [catalog, params] = await Promise.all([getMenuCatalog(), searchParams]);
  const initial = parseMenuFilters(params);
  const featured = catalog.items.filter((i) => i.isFeatured && i.images[0]).slice(0, 3);
  // Structured data only for a real (non-sample) DB menu.
  const jsonLd = catalog.source === "database" && !catalog.items.some((i) => i.isSample) ? {
    "@context": "https://schema.org", "@type": "Menu", name: "Food Park Menu",
    hasMenuSection: catalog.categories.map((c) => ({
      "@type": "MenuSection", name: c.name,
      hasMenuItem: catalog.items.filter((i) => i.categorySlug === c.slug).map((i) => ({
        "@type": "MenuItem", name: i.name, description: i.shortDescription ?? undefined,
        offers: { "@type": "Offer", price: i.price, priceCurrency: "BDT" },
      })),
    })),
  } : null;
  return (
    <div className="pt-20">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      <header className="mx-auto max-w-7xl px-5 pb-4 pt-14 md:px-10 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park · Bangladesh</p>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
          <h1 className="display text-6xl leading-none md:text-8xl">Our Menu</h1>
          <p className="max-w-sm text-sm leading-7 text-charcoal/65">Chapters of a kitchen that cooks with intention. Search by dish or ingredient, filter by dietary needs, and add to your cart.</p>
        </div>
        {featured.length > 0 && (
          <div className="mt-10 grid grid-cols-3 gap-3 md:gap-5">
            {featured.map((f, i) => (
              <div key={f.slug} className={`relative aspect-[4/5] overflow-hidden ${i === 1 ? "mt-6" : ""}`}>
                <Image src={f.images[0].url} alt={f.images[0].alt ?? f.name} fill sizes="33vw" className="object-cover" priority={i === 0} />
                <span className="absolute bottom-3 left-3 bg-charcoal/75 px-2.5 py-1 text-[10px] uppercase tracking-[.18em] text-ivory">{f.isSample ? "Sample" : f.name}<span className="hidden md:inline">{f.isSample ? ` · ${f.name}` : ""}</span></span>
              </div>
            ))}
          </div>
        )}
      </header>
      <section className="mx-auto max-w-7xl px-5 pb-28 pt-6 md:px-10">
        <MenuExplorer catalog={catalog} initial={initial} />
      </section>
    </div>
  );
}
