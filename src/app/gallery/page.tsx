import type { Metadata } from "next";
import Link from "next/link";
import { GalleryExplorer } from "@/components/gallery/gallery-explorer";
import { getGallery } from "@/lib/gallery/repository";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

export const revalidate = 300;
export const metadata: Metadata = {
  alternates: { canonical: "/gallery" },
  title: "Gallery",
  description: "Food, interior, kitchen, events and dining moments at Food Park, Bangladesh.",
  openGraph: { title: "Gallery · Food Park", description: "Moments, composed.", images: [SAMPLE_IMAGES["interior.jpg"]] },
};

export default async function GalleryPage() {
  const gallery = await getGallery();
  const hasSample = gallery.items.some((i) => i.isSample);
  return (
    <div className="pt-20">
      <header className="mx-auto max-w-7xl px-5 pb-10 pt-14 md:px-10 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park · Bangladesh</p>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
          <h1 className="display text-6xl leading-none md:text-8xl">Gallery</h1>
          <p className="max-w-sm text-sm leading-7 text-charcoal/65">
            Chapters of the table — food, room, kitchen and the evenings in
            between. Tap any photograph to view it larger.
          </p>
        </div>
        {hasSample && (
          <p className="mt-8 max-w-xl border border-gold/50 bg-cream px-5 py-4 text-sm">
            <strong className="uppercase tracking-[.12em]">Sample photography.</strong>{" "}
            Images are licensed stand-ins, labelled Sample, until Food Park&apos;s
            own photography is uploaded in admin (Phase 7).
          </p>
        )}
      </header>
      <section className="mx-auto max-w-7xl px-5 pb-24 md:px-10">
        <GalleryExplorer items={gallery.items} />
        <div className="mt-16 flex flex-wrap gap-4">
          <Link href="/menu" className="btn btn-dark">Explore Our Menu</Link>
          <Link href="/reservations" className="btn border border-charcoal/30">Reserve Your Table</Link>
        </div>
      </section>
    </div>
  );
}
