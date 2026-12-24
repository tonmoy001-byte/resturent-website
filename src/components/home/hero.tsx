"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

const PlateScene = dynamic(() => import("@/components/three/plate-scene"), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-sm tracking-[.2em] text-ivory/60">PREPARING THE TABLE…</div>,
});

export function Hero({ headline = "An Artful Expression of Taste.", subtext = "Discover a world where exceptional ingredients, thoughtful preparation, and memorable dining come together." }: { headline?: string; subtext?: string }) {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const weak = (navigator.hardwareConcurrency ?? 8) <= 2;
    let webgl = true;
    try { webgl = Boolean(document.createElement("canvas").getContext("webgl2") ?? document.createElement("canvas").getContext("webgl")); } catch { webgl = false; }
    if (reduced || weak || !webgl) { /* capability check can only run client-side */ setFallback(true); return; } // eslint-disable-line react-hooks/set-state-in-effect
    gsap.registerPlugin(ScrollTrigger);
    // One scrubbed timeline: camera pulls away from the table (progress)
    // while headline/CTAs recede — the philosophy panel rises over both.
    const tl = gsap.timeline({
      scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.6 },
    });
    tl.to(progress, { current: 1, ease: "none" }, 0)
      .to("[data-hero-copy]", { y: -72, opacity: 0, ease: "none" }, 0.35)
      .to("[data-hero-hint]", { opacity: 0, ease: "none" }, 0.1);
    return () => { tl.scrollTrigger?.kill(); tl.kill(); };
  }, []);
  return (
    <section ref={section} className="relative h-[210vh] bg-charcoal text-ivory motion-reduce:h-screen">
      <div className="sticky top-0 h-screen overflow-hidden">
        <div className="absolute inset-0 opacity-90">
          {fallback ? (
            <Image src={SAMPLE_IMAGES["hero-fallback.jpg"]} alt="Sample photo of a plated fine-dining dish" fill priority className="object-cover opacity-55" />
          ) : <PlateScene progress={progress} />}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(25,26,24,.88),transparent_62%)]" />
        <div data-hero-copy className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-5 pt-20 md:px-10">
          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }} className="text-xs uppercase tracking-[.35em] text-gold">Food Park · Bangladesh</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 34 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, delay: 0.15 }} className="display mt-6 max-w-3xl text-6xl leading-[0.98] sm:text-7xl lg:text-8xl">
            {headline}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.35 }} className="mt-7 max-w-md leading-8 text-ivory/75">
            {subtext}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.5 }} className="mt-10 flex flex-wrap gap-4">
            <Link href="/menu" className="btn btn-gold">Explore Our Menu</Link>
            <Link href="/reservations" className="btn btn-outline">Reserve Your Table</Link>
          </motion.div>
          <p data-hero-hint className="absolute bottom-8 left-5 text-xs uppercase tracking-[.3em] text-ivory/50 md:left-10">Scroll to enter</p>
          <p className="absolute bottom-8 right-5 hidden text-xs text-ivory/40 md:right-10 md:block">Sample 3D composition</p>
        </div>
      </div>
    </section>
  );
}
