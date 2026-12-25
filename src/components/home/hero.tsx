"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

/**
 * Real-photography cinematic hero (replaces the geometry plate scene).
 * Licensed Pexels sample dishes crossfade with a slow Ken Burns drift;
 * gold-dust/steam particles and mouse parallax add depth; on scroll the
 * photograph pulls back and darkens as the philosophy panel rises over it.
 */
const PHOTOS = [
  { src: SAMPLE_IMAGES["salmon.jpg"], alt: "Sample photo of seared salmon with roasted peppers on a dark plate", position: "[object-position:36%_42%] md:[object-position:62%_42%]" },
  { src: SAMPLE_IMAGES["hero-fallback.jpg"], alt: "Sample photo of sliced steak with vegetables and peppercorn sauce", position: "[object-position:70%_45%]" },
  { src: SAMPLE_IMAGES["steak.jpg"], alt: "Sample photo of a roasted rack of lamb on dark slate", position: "[object-position:50%_45%]" },
];

/** Lightweight canvas gold dust + steam wisps. Pauses offscreen/hidden. */
function DustCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let running = false;
    let w = 0;
    let h = 0;
    type P = { x: number; y: number; r: number; speed: number; sway: number; phase: number; alpha: number; steam: boolean };
    let particles: P[] = [];
    const spawn = (anywhere: boolean): P => {
      const steam = Math.random() < 0.3;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : h + 30,
        r: steam ? 26 + Math.random() * 46 : 1 + Math.random() * 2.4,
        speed: steam ? 0.16 + Math.random() * 0.22 : 0.25 + Math.random() * 0.55,
        sway: 8 + Math.random() * 22,
        phase: Math.random() * Math.PI * 2,
        alpha: steam ? 0.05 + Math.random() * 0.05 : 0.25 + Math.random() * 0.5,
        steam,
      };
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = w < 768 ? 26 : 60;
      particles = Array.from({ length: count }, () => spawn(true));
    };
    const tick = (t: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y -= p.speed;
        if (p.y < -80) particles[i] = spawn(false);
        const x = p.x + Math.sin(t / 1600 + p.phase) * p.sway;
        const fade = Math.min(1, Math.max(0, p.y / (h * 0.25)));
        const a = p.alpha * fade;
        if (p.steam) {
          const g = ctx.createRadialGradient(x, p.y, 0, x, p.y, p.r);
          g.addColorStop(0, `rgba(247,244,237,${a})`);
          g.addColorStop(1, "rgba(247,244,237,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(214,178,110,${a})`;
          ctx.beginPath();
          ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    const setRunning = (on: boolean) => {
      if (on === running) return;
      running = on;
      if (on) raf = requestAnimationFrame(tick);
      else cancelAnimationFrame(raf);
    };
    resize();
    const io = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting && !document.hidden), { threshold: 0.02 });
    io.observe(el);
    const onVis = () => setRunning(!document.hidden && el.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("resize", resize);
    return () => {
      setRunning(false);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", resize);
    };
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
}

export function Hero({ headline = "An Artful Expression of Taste.", subtext = "Discover a world where exceptional ingredients, thoughtful preparation, and memorable dining come together." }: { headline?: string; subtext?: string }) {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [reduced, setReduced] = useState(false);

  // Crossfade real dish photography every 7s (paused offscreen / hidden tab).
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    if (mq.matches) return () => mq.removeEventListener("change", apply);
    let visible = true;
    const io = section.current
      ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.05 })
      : null;
    if (section.current && io) io.observe(section.current);
    const id = window.setInterval(() => {
      if (visible && !document.hidden) setActive((i) => (i + 1) % PHOTOS.length);
    }, 7000);
    return () => { mq.removeEventListener("change", apply); io?.disconnect(); window.clearInterval(id); };
  }, []);

  // Scroll scrub + mouse parallax. One timeline: the photograph pulls back
  // and darkens while the copy recedes — fully gone before the philosophy
  // panel enters, so the headline never ghosts or doubles over the panel.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.6 },
      });
      tl.fromTo("[data-hero-media]", { scale: 1.16 }, { scale: 1, duration: 1 }, 0)
        .fromTo("[data-hero-shade]", { opacity: 0.15 }, { opacity: 0.88, duration: 1 }, 0)
        .to("[data-hero-copy]", { y: -64, opacity: 0, duration: 0.43 }, 0.22)
        .to("[data-hero-hint]", { opacity: 0, duration: 0.18 }, 0.02);
      if (desktop) {
        // Slight blur as it recedes (desktop only — costly on mobile GPUs).
        tl.fromTo("[data-hero-media]", { filter: "brightness(1) blur(0px)" }, { filter: "brightness(0.72) blur(5px)", duration: 1 }, 0);
      }
    }, section);

    // Depth: background and foreground glow drift opposite the cursor.
    const fine = window.matchMedia("(pointer: fine)").matches;
    let onMove: ((e: MouseEvent) => void) | undefined;
    if (fine && section.current) {
      const mediaX = gsap.quickTo("[data-hero-parallax]", "x", { duration: 0.9, ease: "power3.out" });
      const mediaY = gsap.quickTo("[data-hero-parallax]", "y", { duration: 0.9, ease: "power3.out" });
      const glowX = gsap.quickTo("[data-hero-glow]", "x", { duration: 1.2, ease: "power3.out" });
      const glowY = gsap.quickTo("[data-hero-glow]", "y", { duration: 1.2, ease: "power3.out" });
      onMove = (e: MouseEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        mediaX(nx * -16);
        mediaY(ny * -12);
        glowX(nx * 34);
        glowY(ny * 24);
      };
      section.current.addEventListener("mousemove", onMove);
    }
    const el = section.current;
    return () => { if (el && onMove) el.removeEventListener("mousemove", onMove); ctx.revert(); };
  }, []);

  return (
    <section ref={section} className="relative isolate h-[185svh] bg-charcoal text-ivory md:h-[210svh] motion-reduce:h-[100svh]">
      <div className="sticky top-0 h-[100svh] overflow-hidden [backface-visibility:hidden]">
        {/* Real dish photography, crossfading with a slow Ken Burns drift. */}
        <div data-hero-media className="absolute -inset-6 will-change-transform">
          <div data-hero-parallax className="absolute inset-0 will-change-transform">
            {PHOTOS.map((photo, i) => (
              <div
                key={photo.src}
                aria-hidden={i !== active}
                className={`absolute inset-0 transition-opacity duration-[2200ms] ease-in-out ${i === active ? "opacity-100" : "opacity-0"}`}
              >
                <div className={`absolute inset-0 ${reduced ? "" : i % 2 ? "hero-kenburns-b" : "hero-kenburns-a"}`}>
                  <Image
                    src={photo.src}
                    alt={i === 0 ? photo.alt : ""}
                    fill
                    priority={i === 0}
                    sizes="100vw"
                    className={`object-cover ${photo.position}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Editorial contrast: dark left/bottom for copy, top for the nav. */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(25,26,24,.82),rgba(25,26,24,.38)_52%,rgba(25,26,24,.08)_78%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(25,26,24,.88),transparent_46%),linear-gradient(to_bottom,rgba(25,26,24,.55),transparent_24%)]" />
        <div data-hero-glow className="pointer-events-none absolute -right-32 top-1/4 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(182,154,101,.32),transparent_65%)] blur-2xl will-change-transform" />
        <div data-hero-shade className="pointer-events-none absolute inset-0 bg-charcoal opacity-15" />
        {!reduced && <DustCanvas />}

        <div data-hero-copy className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-24 pt-24 will-change-transform [backface-visibility:hidden] [text-shadow:0_1px_18px_rgba(25,26,24,.55)] md:justify-center md:px-10 md:pb-16">
          <motion.p initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9 }} className="text-[11px] uppercase tracking-[.35em] text-gold sm:text-xs">Food Park · Bangladesh</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 34 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1.1, delay: 0.15 }} className="display mt-5 max-w-3xl text-[3.35rem] leading-[0.98] sm:text-7xl lg:text-8xl">
            {headline}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.35 }} className="mt-6 max-w-md leading-7 text-ivory/80 md:leading-8">
            {subtext}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: 0.5 }} className="mt-8 flex flex-wrap gap-3 md:mt-10 md:gap-4">
            <Link href="/menu" className="btn btn-gold">Explore Our Menu</Link>
            <Link href="/reservations" className="btn btn-outline">Reserve Your Table</Link>
          </motion.div>
        </div>

        <p data-hero-hint className="absolute bottom-7 left-5 z-10 text-[11px] uppercase tracking-[.3em] text-ivory/60 md:left-10">Scroll to enter</p>
        <p className="absolute bottom-7 right-5 z-10 text-[11px] text-ivory/45 md:right-10">Sample photography</p>
        {/* Crossfade progress dots */}
        <div aria-hidden="true" className="absolute bottom-7 left-1/2 z-10 hidden -translate-x-1/2 gap-2 md:flex">
          {PHOTOS.map((photo, i) => (
            <span key={photo.src} className={`h-px transition-all duration-700 ${i === active ? "w-8 bg-gold" : "w-4 bg-ivory/35"}`} />
          ))}
        </div>
      </div>
    </section>
  );
}
