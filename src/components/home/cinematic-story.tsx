"use client";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const CHAPTERS = [
  { id: "philosophy", label: "Philosophy" },
  { id: "signature", label: "Signature" },
  { id: "craft", label: "Craft" },
  { id: "interior", label: "Interior" },
  { id: "reservation", label: "Reservation" },
];

/**
 * One coherent scroll narrative for the homepage.
 * Section-level choreography only — camera/image/background/headline groups,
 * scrubbed per transition. Nothing animates element-by-element.
 */
export function CinematicStory({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      mm.add(
        {
          desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
          mobile: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const desktop = Boolean(context.conditions?.desktop);
          const q = gsap.utils.selector(root);
          const scrub = (trigger: string | HTMLElement, start = "top bottom", end = "top 30%") => ({
            trigger, start, end, scrub: 0.8,
          });

          // Chapter markers track the narrative position.
          CHAPTERS.forEach((chapter, i) => {
            ScrollTrigger.create({
              trigger: `[data-story="${chapter.id}"]`,
              // Philosophy activates on fly-through arrival, not while it
              // is still rising underneath the hero.
              start: chapter.id === "philosophy" ? "top 18%" : "top 55%", end: "bottom 55%",
              onToggle: (self) => { if (self.isActive) setActive(i); },
            });
          });
          ScrollTrigger.create({
            trigger: '[data-story="philosophy"]', start: "top 35%",
            endTrigger: '[data-story="reservation"]', end: "bottom 40%",
            onToggle: (self) => { if (!self.isActive) setActive(-1); },
          });

          // 1 · Hero → Philosophy: ivory panel rises over the pulling-back
          // camera; editorial images settle from a clipped inset as one group.
          gsap.timeline({ scrollTrigger: scrub('[data-story="philosophy"]', "top bottom", "top 8%") })
            .fromTo('[data-story-panel]', { borderTopLeftRadius: desktop ? 56 : 28, borderTopRightRadius: desktop ? 56 : 28 },
              { borderTopLeftRadius: 0, borderTopRightRadius: 0, ease: "none" }, 0)
            .fromTo('[data-philosophy-images]', { clipPath: "inset(10% 6% 10% 6%)" },
              { clipPath: "inset(0% 0% 0% 0%)", ease: "none" }, 0)
            .fromTo('[data-philosophy-main] img', { scale: 1.18 }, { scale: 1, ease: "none" }, 0)
            .fromTo('[data-philosophy-copy]', { y: desktop ? 64 : 32, opacity: 0.25 },
              { y: 0, opacity: 1, ease: "none" }, 0);

          // 2 · Philosophy → Signature: food photography becomes prominent —
          // the whole dish composition drifts in and settles, images un-zoom.
          gsap.timeline({ scrollTrigger: scrub('[data-story="signature"]', "top 85%", "top 20%") })
            .fromTo('[data-signature-head]', { y: 48, opacity: 0.3 }, { y: 0, opacity: 1, ease: "none" }, 0)
            .fromTo('[data-signature-grid]', { x: desktop ? 56 : 0, y: desktop ? 72 : 40, opacity: 0.35 },
              { x: 0, y: 0, opacity: 1, ease: "none" }, 0)
            .fromTo('[data-signature-grid] img', { scale: 1.16 }, { scale: 1, ease: "none" }, 0);

          // 3 · Signature → Culinary Craft: one restrained crossfade,
          // chef at work dissolving into the ingredients, text as one block.
          gsap.timeline({ scrollTrigger: scrub('[data-story="craft"]', "top 75%", "bottom 65%") })
            .fromTo('[data-craft-top]', { opacity: 0 }, { opacity: 1, ease: "none" }, 0)
            .fromTo('[data-craft-media] img', { scale: 1.12 }, { scale: 1, ease: "none" }, 0)
            .fromTo('[data-craft-copy]', { x: desktop ? 56 : 0, opacity: 0.35 },
              { x: 0, opacity: 1, ease: "none" }, 0);

          // 4 · Craft → Interior: cinematic pull-back — the room opens up
          // (zoom out) while the overlay lightens.
          gsap.timeline({ scrollTrigger: scrub('[data-story="interior"]', "top bottom", "bottom 55%") })
            .fromTo('[data-interior-media] img', { scale: desktop ? 1.28 : 1.18 }, { scale: 1.02, ease: "none" }, 0)
            .fromTo('[data-interior-overlay]', { opacity: 0.78 }, { opacity: 0.38, ease: "none" }, 0)
            .fromTo('[data-interior-copy]', { y: 56, opacity: 0.2 }, { y: 0, opacity: 1, ease: "none" }, 0);

          // Menu chapters + guest stories: single group settles, no stagger.
          q('[data-story-group]').forEach((el) => {
            gsap.fromTo(el, { y: 44, opacity: 0.3 }, {
              y: 0, opacity: 1, ease: "none",
              scrollTrigger: scrub(el as HTMLElement, "top 88%", "top 45%"),
            });
          });

          // 5 · Interior → Reservation: the room darkens and settles into
          // the final frame; the invitation rises as one composition.
          gsap.timeline({ scrollTrigger: scrub('[data-story="reservation"]', "top 85%", "top 30%") })
            .fromTo('[data-reservation-media] img', { scale: 1.16 }, { scale: 1.02, ease: "none" }, 0)
            .fromTo('[data-reservation-overlay]', { opacity: 0.55 }, { opacity: 0.86, ease: "none" }, 0)
            .fromTo('[data-reservation-copy]', { y: 64, opacity: 0.15, scale: 0.985 },
              { y: 0, opacity: 1, scale: 1, ease: "none" }, 0);
        },
      );
    }, root);
    return () => { mm.revert(); ctx.revert(); };
  }, []);

  return (
    <div ref={root} className="relative">
      {children}
      {/* Chapter markers — narrative position only, decorative. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed right-7 top-1/2 z-40 hidden -translate-y-1/2 flex-col items-end gap-4 mix-blend-difference transition-opacity duration-700 lg:flex ${active >= 0 ? "opacity-100" : "opacity-0"}`}
      >
        {CHAPTERS.map((chapter, i) => (
          <span key={chapter.id} className={`flex items-center gap-3 text-[10px] uppercase tracking-[.3em] transition-all duration-500 ${i === active ? "text-ivory" : "text-ivory/35"}`}>
            {i === active && chapter.label}
            <span className={`block h-px transition-all duration-500 ${i === active ? "w-10 bg-gold" : "w-4 bg-ivory/40"}`} />
            0{i + 1}
          </span>
        ))}
      </div>
    </div>
  );
}
