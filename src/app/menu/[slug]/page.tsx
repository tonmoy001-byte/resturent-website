import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Leaf, TriangleAlert } from "lucide-react";
import { DishConfigurator } from "@/components/menu/dish-configurator";
import { SampleNotice } from "@/components/menu/menu-explorer";
import { formatBDT } from "@/lib/menu/filters";
import { getMenuCatalog, getMenuItem } from "@/lib/menu/repository";

export const revalidate = 300;
export async function generateStaticParams() {
  const catalog = await getMenuCatalog();
  return catalog.items.map((i) => ({ slug: i.slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { item } = await getMenuItem(slug);
  if (!item) return { title: "Dish not found" };
  return {
    title: item.name,
    alternates: { canonical: `/menu/${slug}` },
    description: item.shortDescription ?? item.description ?? undefined,
    openGraph: { title: `${item.name} · Food Park`, description: item.shortDescription ?? undefined, images: item.images[0] ? [item.images[0].url] : undefined },
  };
}

export default async function DishPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { catalog, item, related } = await getMenuItem(slug);
  if (!item) notFound();
  const jsonLd = catalog.source === "database" && !item.isSample ? {
    "@context": "https://schema.org", "@type": "MenuItem", name: item.name,
    description: item.description ?? undefined,
    offers: { "@type": "Offer", price: item.price, priceCurrency: "BDT", availability: item.isAvailable ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
  } : null;

  return (
    <div className="pt-20">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      <section className="mx-auto max-w-7xl px-5 pb-24 pt-10 md:px-10 md:pt-16">
        <Link href="/menu" className="inline-flex items-center gap-2 text-xs uppercase tracking-[.18em] text-charcoal/60 hover:text-olive"><ArrowLeft size={14} /> Back to menu</Link>
        <div className="mt-6"><SampleNotice show={item.isSample} /></div>
        <div className="mt-10 grid items-start gap-12 lg:grid-cols-12">
          <div className="relative aspect-[4/5] overflow-hidden lg:col-span-6">
            {item.images[0] && <Image src={item.images[0].url} alt={item.images[0].alt ?? item.name} fill priority sizes="(min-width:1024px) 50vw, 100vw" className={`object-cover ${item.isAvailable ? "" : "grayscale"}`} />}
            <span className="absolute left-4 top-4 flex gap-2">
              {item.isSample && <span className="bg-charcoal/85 px-3 py-1 text-[11px] uppercase tracking-[.18em] text-ivory">Sample</span>}
              {item.isFeatured && <span className="bg-gold px-3 py-1 text-[11px] uppercase tracking-[.18em] text-charcoal">Signature</span>}
              {!item.isAvailable && <span className="bg-olive px-3 py-1 text-[11px] uppercase tracking-[.18em] text-ivory">Unavailable</span>}
            </span>
          </div>
          <div className="lg:col-span-6 lg:pt-6">
            <p className="text-xs uppercase tracking-[.3em] text-gold-deep">{item.categoryName}</p>
            <h1 className="display mt-4 text-5xl leading-[1.02] md:text-7xl">{item.name}</h1>
            <p className="mt-5 text-xl text-olive">{formatBDT(item.price)}{item.isSample && <span className="text-sm text-charcoal/50"> sample price</span>}</p>
            <p className="mt-6 max-w-xl leading-8 text-charcoal/70">{item.description}</p>
            <div className="rule my-8 w-24" />
            <dl className="space-y-4 text-sm leading-7">
              <div><dt className="text-xs uppercase tracking-[.2em] text-charcoal/50">Ingredients</dt><dd className="mt-1 capitalize">{item.ingredients.join(", ")}</dd></div>
              {item.dietary.length > 0 && <div><dt className="flex items-center gap-2 text-xs uppercase tracking-[.2em] text-charcoal/50"><Leaf size={13} /> Dietary</dt><dd className="mt-1 capitalize">{item.dietary.join(" · ")}</dd></div>}
              {item.allergens.length > 0 && <div><dt className="flex items-center gap-2 text-xs uppercase tracking-[.2em] text-charcoal/50"><TriangleAlert size={13} /> Allergens</dt><dd className="mt-1 capitalize">{item.allergens.join(", ")}</dd></div>}
              {item.preparationInfo && <div><dt className="flex items-center gap-2 text-xs uppercase tracking-[.2em] text-charcoal/50"><Clock size={13} /> Preparation</dt><dd className="mt-1">{item.preparationInfo}</dd></div>}
            </dl>
            <div className="mt-10 border-t border-gold/40 pt-8"><DishConfigurator item={item} /></div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-28">
            <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Continue the chapter</p>
            <h2 className="display mt-4 text-4xl md:text-5xl">Related dishes</h2>
            <div className="mt-10 grid gap-10 sm:grid-cols-3">
              {related.map((r, i) => (
                <article key={r.slug} className={i === 1 ? "sm:mt-10" : ""}>
                  <Link href={`/menu/${r.slug}`} className="group block">
                    <div className="relative aspect-[4/3] overflow-hidden">
                      {r.images[0] && <Image src={r.images[0].url} alt={r.images[0].alt ?? r.name} fill sizes="(min-width:640px) 30vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />}
                      {r.isSample && <span className="absolute left-3 top-3 bg-charcoal/85 px-2.5 py-1 text-[10px] uppercase tracking-[.16em] text-ivory">Sample</span>}
                    </div>
                    <h3 className="display mt-4 text-2xl group-hover:text-olive">{r.name}</h3>
                    <p className="mt-1 text-sm text-charcoal/60">{r.shortDescription}</p>
                    <p className="mt-2 inline-flex items-center gap-2 text-sm text-olive">{formatBDT(r.price)}{r.isSample ? " sample" : ""} <ArrowRight size={14} /></p>
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}
      </section>
    </div>
  );
}
