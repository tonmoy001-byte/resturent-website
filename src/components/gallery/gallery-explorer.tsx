"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { GALLERY_CATEGORIES } from "@/lib/gallery/sample";
import type { GalleryCategory, GalleryItem } from "@/lib/gallery/sample";

const ASPECTS = ["aspect-[3/4]", "aspect-[4/3]", "aspect-square", "aspect-[3/4]", "aspect-[4/5]"];

export function GalleryExplorer({ items }: { items: GalleryItem[] }) {
  const [filter, setFilter] = useState<GalleryCategory | "ALL">("ALL");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const visible = filter === "ALL" ? items : items.filter((i) => i.category === filter);

  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback((dir: 1 | -1) => {
    setOpenIndex((idx) => idx === null ? null
      : (idx + dir + visible.length) % visible.length);
  }, [visible.length]);

  useEffect(() => {
    if (openIndex === null) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [openIndex, close, step]);

  const current = openIndex !== null ? visible[openIndex] : null;
  return (
    <>
      <div className="flex flex-wrap gap-2.5" role="group" aria-label="Gallery categories">
        {(["ALL", ...GALLERY_CATEGORIES.map((c) => c.key)] as const).map((key) => (
          <button key={key} type="button" aria-pressed={filter === key}
            onClick={() => { setFilter(key); setOpenIndex(null); }}
            className={`border px-4 py-2.5 text-xs uppercase tracking-[.15em] transition-colors ${
              filter === key ? "border-olive bg-olive text-ivory"
                : "border-charcoal/25 hover:border-gold"}`}>
            {key === "ALL" ? "All" : GALLERY_CATEGORIES.find((c) => c.key === key)?.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-14 border border-gold/50 bg-cream px-5 py-6 text-sm">
          No photographs in this chapter yet.
        </p>
      ) : (
        <div className="mt-10 columns-2 gap-4 md:columns-3 md:gap-6 [&>*]:mb-4 md:[&>*]:mb-6">
          {visible.map((item, i) => (
            <figure key={item.id} className="break-inside-avoid">
              <button type="button" onClick={() => setOpenIndex(i)}
                aria-label={`View larger: ${item.caption || item.alt}`}
                className={`group relative block w-full overflow-hidden ${ASPECTS[i % ASPECTS.length]}`}>
                <Image src={item.url} alt={item.alt} fill loading="lazy"
                  sizes="(max-width: 768px) 50vw, 33vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-105" />
                {item.isSample && (
                  <span className="absolute bottom-3 left-3 bg-charcoal/80 px-2.5 py-1 text-[11px] uppercase tracking-[.2em] text-ivory">
                    Sample
                  </span>
                )}
              </button>
              {item.caption && (
                <figcaption className="mt-2.5 text-sm text-charcoal/60">{item.caption}</figcaption>
              )}
            </figure>
          ))}
        </div>
      )}

      {current && (
        <div role="dialog" aria-modal="true" aria-label={current.caption || current.alt}
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/95 p-5"
          onClick={close}>
          <button ref={closeRef} type="button" onClick={close} aria-label="Close"
            className="absolute right-5 top-5 text-ivory hover:text-gold"><X size={28} /></button>
          <button type="button" aria-label="Previous photo"
            onClick={(e) => { e.stopPropagation(); step(-1); }}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ivory hover:text-gold md:left-8">
            <ChevronLeft size={36} />
          </button>
          <figure className="max-h-full" onClick={(e) => e.stopPropagation()}>
            <div className="relative h-[75vh] w-[88vw] max-w-4xl">
              <Image src={current.url} alt={current.alt} fill sizes="88vw" className="object-contain" />
            </div>
            <figcaption className="mt-4 flex items-center justify-between text-sm text-ivory/80">
              <span>{current.caption}{current.isSample ? " · Sample photo" : ""}</span>
              <span>{(openIndex ?? 0) + 1} / {visible.length}</span>
            </figcaption>
          </figure>
          <button type="button" aria-label="Next photo"
            onClick={(e) => { e.stopPropagation(); step(1); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ivory hover:text-gold md:right-8">
            <ChevronRight size={36} />
          </button>
        </div>
      )}
    </>
  );
}
