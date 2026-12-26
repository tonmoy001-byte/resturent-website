"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Leaf, Plus, Search, X } from "lucide-react";
import { DishConfigurator } from "./dish-configurator";
import { useDialog } from "@/components/ui/use-dialog";
import { filterMenuItems, formatBDT, type MenuFilters } from "@/lib/menu/filters";
import { DIETARY_FILTERS, type MenuCatalog, type MenuItemDTO } from "@/lib/menu/types";

export function SampleNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p role="note" className="border border-gold/60 bg-cream/80 px-4 py-3 text-sm leading-6 text-charcoal/80">
      <strong className="uppercase tracking-[.14em]">Sample menu.</strong>{" "}
      Dishes, photos and prices shown are samples — replace them with the real
      menu in the admin dashboard (Phase 7) before launch.
    </p>
  );
}

function Badges({ item }: { item: MenuItemDTO }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {item.isSample && <span className="bg-charcoal/85 px-2 py-0.5 text-[10px] uppercase tracking-[.16em] text-ivory">Sample</span>}
      {item.isFeatured && <span className="bg-gold px-2 py-0.5 text-[10px] uppercase tracking-[.16em] text-charcoal">Signature</span>}
      {!item.isAvailable && <span className="bg-olive px-2 py-0.5 text-[10px] uppercase tracking-[.16em] text-ivory">Unavailable</span>}
    </span>
  );
}

export function MenuExplorer({ catalog, initial }: { catalog: MenuCatalog; initial: MenuFilters }) {
  const router = useRouter(); const pathname = usePathname();
  const [category, setCategory] = useState(initial.category ?? "all");
  const [query, setQuery] = useState(initial.query ?? "");
  const [dietary, setDietary] = useState<string[]>(initial.dietary ?? []);
  const [quick, setQuick] = useState<MenuItemDTO | null>(null);
  const first = useRef(true);
  const quickRef = useDialog<HTMLDivElement>(quick !== null, () => setQuick(null));

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const p = new URLSearchParams();
    if (category !== "all") p.set("category", category);
    if (query.trim()) p.set("q", query.trim());
    if (dietary.length) p.set("dietary", dietary.join(","));
    const t = setTimeout(() => router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false }), 250);
    return () => clearTimeout(t);
  }, [category, query, dietary, pathname, router]);

  const items = useMemo(() => filterMenuItems(catalog.items, { category, query, dietary }), [catalog, category, query, dietary]);
  const showSample = catalog.source === "sample" || catalog.items.some((i) => i.isSample);

  return (
    <div>
      <SampleNotice show={showSample} />
      {/* Sticky controls */}
      <div className="sticky top-20 z-40 -mx-5 mt-6 border-y border-gold/35 bg-ivory/95 px-5 py-3 backdrop-blur md:-mx-10 md:px-10">
        <label className="flex items-center gap-3 border border-charcoal/20 bg-ivory px-4 py-2.5">
          <Search size={17} className="shrink-0 text-gold-deep" />
          <span className="sr-only">Search dishes or ingredients</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search dishes or ingredients…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-charcoal/45" />
          {query && <button aria-label="Clear search" onClick={() => setQuery("")}><X size={15} /></button>}
        </label>
        <nav aria-label="Menu categories" className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[{ slug: "all", name: "All" }, ...catalog.categories].map((c) => (
            <button key={c.slug} onClick={() => setCategory(c.slug)} aria-pressed={category === c.slug}
              className={`whitespace-nowrap border px-4 py-2 text-xs uppercase tracking-[.14em] transition-colors ${category === c.slug ? "border-olive bg-olive text-ivory" : "border-charcoal/25 hover:border-gold"}`}>
              {c.name}
            </button>
          ))}
        </nav>
        <div className="mt-2 flex flex-wrap gap-2" aria-label="Dietary filters">
          {DIETARY_FILTERS.map((d) => {
            const on = dietary.includes(d.value);
            return (
              <button key={d.value} aria-pressed={on}
                onClick={() => setDietary((p) => on ? p.filter((x) => x !== d.value) : [...p, d.value])}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs transition-colors ${on ? "bg-gold text-charcoal" : "text-charcoal/60 hover:text-olive"}`}>
                <Leaf size={12} /> {d.label}
              </button>
            );
          })}
          <span className="ml-auto self-center text-xs text-charcoal/50" aria-live="polite">{items.length} dish{items.length === 1 ? "" : "es"}</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="py-24 text-center">
          <p className="display text-4xl">Nothing on this page of the menu.</p>
          <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-charcoal/60">Try another search, category or dietary filter.</p>
          <button className="btn btn-dark mt-8" onClick={() => { setCategory("all"); setQuery(""); setDietary([]); }}>Clear filters</button>
        </div>
      ) : (
        <motion.ul layout className="mt-4 grid gap-x-14 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {items.map((item, i) => (
              <motion.li key={item.slug} layout initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.35, delay: Math.min(i, 8) * 0.03 }}
                className={`border-b border-charcoal/12 ${i % 2 === 1 ? "md:translate-y-6" : ""}`}>
                <article className="group flex gap-4 py-4 md:gap-6 md:py-6">
                  <button onClick={() => setQuick(item)} className="relative h-24 w-24 shrink-0 overflow-hidden md:h-36 md:w-32" aria-label={`Quick view ${item.name}`}>
                    {item.images[0] && <Image src={item.images[0].url} alt={item.images[0].alt ?? item.name} fill sizes="128px" className={`object-cover transition-transform duration-700 group-hover:scale-105 ${item.isAvailable ? "" : "grayscale"}`} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-[11px] uppercase tracking-[.24em] text-gold-deep">{item.categoryName}</p>
                      <Badges item={item} />
                    </div>
                    <h3 className="display mt-1 text-2xl leading-tight md:text-3xl">
                      <Link href={`/menu/${item.slug}`} className="hover:text-olive">{item.name}</Link>
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm leading-6 text-charcoal/60">{item.shortDescription}</p>
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <p className="text-sm text-olive">{formatBDT(item.price)}{item.isSample && <span className="text-charcoal/45"> sample</span>}</p>
                      <button onClick={() => setQuick(item)} disabled={!item.isAvailable}
                        className="inline-flex items-center gap-1.5 border border-charcoal/25 px-3 py-1.5 text-xs uppercase tracking-[.14em] transition-colors enabled:hover:border-olive enabled:hover:bg-olive enabled:hover:text-ivory disabled:opacity-40">
                        <Plus size={13} /> Add
                      </button>
                    </div>
                    {item.dietary.length > 0 && <p className="mt-1.5 text-[11px] capitalize tracking-wide text-charcoal/45">{item.dietary.join(" · ")}</p>}
                  </div>
                </article>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      {/* Quick view modal */}
      <AnimatePresence>
        {quick && (
          <motion.div ref={quickRef} tabIndex={-1} className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={quick.name}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button data-dialog-backdrop aria-label="Close quick view" className="absolute inset-0 bg-charcoal/60" onClick={() => setQuick(null)} />
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
              className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto bg-ivory">
              <div className="relative h-60 sm:h-72">
                {quick.images[0] && <Image src={quick.images[0].url} alt={quick.images[0].alt ?? quick.name} fill sizes="672px" className="object-cover" />}
                <button onClick={() => setQuick(null)} aria-label="Close" className="absolute right-4 top-4 bg-ivory/90 p-2"><X size={19} /></button>
                <span className="absolute left-4 top-4"><Badges item={quick} /></span>
              </div>
              <div className="px-6 py-6 sm:px-8">
                <p className="text-[11px] uppercase tracking-[.24em] text-gold-deep">{quick.categoryName}</p>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="display text-4xl">{quick.name}</h3>
                  <p className="text-olive">{formatBDT(quick.price)}{quick.isSample ? " sample" : ""}</p>
                </div>
                <p className="mt-3 text-sm leading-7 text-charcoal/65">{quick.description}</p>
                <p className="mt-3 text-xs leading-6 text-charcoal/55">
                  Ingredients: {quick.ingredients.join(", ")}
                  {quick.allergens.length > 0 && <> · Allergens: {quick.allergens.join(", ")}</>}
                  {quick.preparationInfo && <> · {quick.preparationInfo}</>}
                </p>
                <div className="mt-6"><DishConfigurator item={quick} compact /></div>
                <Link href={`/menu/${quick.slug}`} className="mt-6 inline-flex items-center gap-2 text-sm uppercase tracking-[.16em] text-olive hover:text-gold-deep-deep">
                  Full details <ArrowRight size={15} />
                </Link>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
