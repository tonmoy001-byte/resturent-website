"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

/**
 * Premium cinematic hero.
 *
 * Centerpiece honesty note: there is no photorealistic GLB food model
 * available (zero-key, and binaries cannot be pushed through the GitHub
 * connector), and a geometry-built plate was rejected as fake-looking.
 * So the centerpiece is a REAL plated-dish photograph presented
 * dimensionally — arch mask, layered depth over a blurred cinematic
 * background, realistic shadow, warm rim glow, subtle 3D tilt and steam.
 * When a real optimized GLB dish model exists, replace the
 * [data-hero-dish] block with a lazy-loaded R3F canvas in the same
 * fixed-aspect arch frame; the entrance/scroll choreography stays.
 */
const BG = SAMPLE_IMAGES["interior.jpg"];
const DISH = SAMPLE_IMAGES["salmon.jpg"];
const EASE = [0.22, 1, 0.36, 1] as const;

/** Sparse gold dust. Pauses offscreen/hidden; none on reduced motion. */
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
    type P = { x: number; y: number; r: number; speed: number; sway: number; phase: number; alpha: number };
    let particles: P[] = [];
    const spawn = (anywhere: boolean): P => ({
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : h + 20,
      r: 1 + Math.random() * 2.2,
      speed: 0.2 + Math.random() * 0.45,
      sway: 8 + Math.random() * 20,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.2 + Math.random() * 0.45,
    });
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = Array.from({ length: w < 768 ? 12 : 34 }, () => spawn(true));
    };
    const tick = (t: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.y -= p.speed;
        if (p.y < -30) particles[i] = spawn(false);
        const x = p.x + Math.sin(t / 1700 + p.phase) * p.sway;
        const fade = Math.min(1, Math.max(0, p.y / (h * 0.25)));
        ctx.fillStyle = `rgba(214,178,110,${p.alpha * fade})`;
        ctx.beginPath();
        ctx.arc(x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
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
  const [reduced, setReduced] = useState(false);
  // Brief logo intro, once per session, never blocks interaction.
  const [intro, setIntro] = useState<"playing" | "done">("playing");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    let timer = 0;
    try {
      if (mq.matches || sessionStorage.getItem("fp-hero-intro")) {
        setIntro("done"); // eslint-disable-line react-hooks/set-state-in-effect -- session/reduced-motion check is client-only
      } else {
        sessionStorage.setItem("fp-hero-intro", "1");
        timer = window.setTimeout(() => setIntro("done"), 1050);
      }
    } catch {
      timer = window.setTimeout(() => setIntro("done"), 1050);
    }
    return () => { mq.removeEventListener("change", apply); window.clearTimeout(timer); };
  }, []);

  // Scroll-through fly-through: the camera passes THROUGH the dish arch
  // into Philosophy. Phase A copy leaves + arch centres; phase B arch
  // engulfs the viewport (photo counter-scales, warm bloom at crossing);
  // phase C hero layers fade, revealing Philosophy already rising beneath
  // (philosophy overlaps the hero tail by 100svh, hero sits above it).
  // Reverse scroll replays backward. Mouse depth fades out as it begins.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    const fly = { progress: 0 };
    const ctx = gsap.context(() => {
      const dish = section.current?.querySelector<HTMLElement>("[data-hero-dish-scroll]");
      // Distance from the dish centre to the viewport centre, measured at
      // rest; functional values + invalidateOnRefresh keep it true on resize.
      const centreDelta = () => {
        if (!dish) return { x: 0, y: 0 };
        const r = dish.getBoundingClientRect();
        const scrollY = window.scrollY;
        return {
          x: window.innerWidth / 2 - (r.left + r.width / 2),
          y: window.innerHeight / 2 - (r.top + scrollY + r.height / 2) + scrollY,
        };
      };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section.current, start: "top top", end: "bottom bottom",
          scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (self) => { fly.progress = self.progress; },
        },
      });
      tl
        // Phase A · 0–35%: copy leaves, arch travels to centre + grows,
        // background pushes in and darkens, gold outline begins to glow.
        .to("[data-hero-copy]", { y: -72, autoAlpha: 0, duration: 0.22 }, 0)
        .to("[data-hero-hint], [data-hero-sample]", { autoAlpha: 0, duration: 0.14 }, 0.02)
        .to("[data-hero-dish-scroll]", {
          x: () => centreDelta().x, y: () => centreDelta().y,
          scale: desktop ? 1.55 : 1.45, duration: 0.35, ease: "power1.inOut",
        }, 0)
        .to("[data-hero-dish-photo]", { scale: 1.16, duration: 0.35 }, 0)
        .to("[data-hero-media]", { scale: 1.32, duration: 0.35 }, 0)
        .to("[data-hero-shade]", { opacity: 0.55, duration: 0.35 }, 0)
        .to("[data-hero-arch-outline]", { opacity: 1, duration: 0.35 }, 0)
        // Phase B · 35–75%: pass through the arch. Frame scales far beyond
        // the viewport while the photo inside expands slower — entering
        // the picture. Dust rushes past, warm bloom at the crossing.
        .to("[data-hero-dish-scroll]", { scale: desktop ? 6.2 : 4.6, duration: 0.4, ease: "power2.in" }, 0.35)
        .to("[data-hero-dish-photo]", { scale: 1.02, duration: 0.4 }, 0.35)
        .to("[data-hero-media]", { scale: 1.55, duration: 0.4 }, 0.35)
        .to("[data-hero-shade]", { opacity: 0.94, duration: 0.4 }, 0.35)
        .to("[data-hero-dust]", { scale: 1.9, autoAlpha: 0, duration: 0.38 }, 0.35)
        .to("[data-hero-steam]", { autoAlpha: 0, duration: 0.25 }, 0.4)
        .fromTo("[data-hero-bloom]", { opacity: 0 }, { opacity: 0.6, duration: 0.16, ease: "power1.in" }, 0.58)
        // Phase C · 75–100%: arch + hero layers dissolve as they engulf
        // the screen; Philosophy is revealed underneath, already arrived.
        .to("[data-hero-bloom]", { opacity: 0, duration: 0.18 }, 0.76)
        .to("[data-hero-dish-scroll]", { scale: desktop ? 7.6 : 5.6, autoAlpha: 0, duration: 0.2 }, 0.75)
        .to("[data-hero-bg]", { autoAlpha: 0, duration: 0.22 }, 0.76)
        .set("[data-hero-sticky]", { pointerEvents: "none" }, 0.98);
      if (desktop) {
        gsap.fromTo("[data-hero-media]", { filter: "brightness(1)" },
          { filter: "brightness(0.5)", ease: "none",
            scrollTrigger: { trigger: section.current, start: "top top", end: "bottom bottom", scrub: 0.6 } });
      }
    }, section);

    const fine = window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches;
    let onMove: ((e: MouseEvent) => void) | undefined;
    const el = section.current;
    if (fine && el) {
      const opts = { duration: 1, ease: "power3.out" } as const;
      const bgX = gsap.quickTo("[data-hero-parallax]", "x", opts);
      const bgY = gsap.quickTo("[data-hero-parallax]", "y", opts);
      const dishX = gsap.quickTo("[data-hero-dish-tilt]", "x", opts);
      const dishY = gsap.quickTo("[data-hero-dish-tilt]", "y", opts);
      const rotY = gsap.quickTo("[data-hero-dish-tilt]", "rotationY", opts);
      const rotX = gsap.quickTo("[data-hero-dish-tilt]", "rotationX", opts);
      const glowX = gsap.quickTo("[data-hero-glow]", "x", { duration: 1.3, ease: "power3.out" });
      const glowY = gsap.quickTo("[data-hero-glow]", "y", { duration: 1.3, ease: "power3.out" });
      gsap.set("[data-hero-dish-tilt]", { transformPerspective: 1100 });
      let depthOff = false;
      onMove = (e: MouseEvent) => {
        // Mouse depth hands over to the fly-through; ease back to neutral
        // once so transforms never fight the scroll scrub.
        if (fly.progress > 0.02) {
          if (!depthOff) {
            depthOff = true;
            bgX(0); bgY(0); dishX(0); dishY(0); rotY(0); rotX(0); glowX(0); glowY(0);
          }
          return;
        }
        depthOff = false;
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        bgX(nx * -14); bgY(ny * -10);          // background drifts away
        dishX(nx * 16); dishY(ny * 12);        // centerpiece answers
        rotY(nx * 6); rotX(ny * -5);           // ±3° / ±2.5° tilt, restrained
        glowX(nx * 36); glowY(ny * 26);        // light follows furthest
      };
      el.addEventListener("mousemove", onMove);
    }
    return () => { if (el && onMove) el.removeEventListener("mousemove", onMove); ctx.revert(); };
  }, []);

  const base = reduced ? 0 : intro === "playing" ? 0.5 : 0.05;
  const words = headline.split(" ");

  return (
    <section ref={section} className="relative isolate z-30 h-[230svh] text-ivory lg:h-[270svh] motion-reduce:h-[100svh]">
      {/* Brief logo intro — decorative, pointer-events-none, ≤1.2s. */}
      <AnimatePresence>
        {intro === "playing" && !reduced && (
          <motion.div
            aria-hidden="true"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center bg-charcoal"
          >
            <motion.p
              initial={{ opacity: 0, scale: 0.94, letterSpacing: "0.08em" }}
              animate={{ opacity: 1, scale: 1, letterSpacing: "0.02em" }}
              transition={{ duration: 0.7, ease: EASE }}
              className="display text-4xl text-ivory md:text-5xl"
            >
              Food <span className="text-gold">Park</span>
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <div data-hero-sticky className="sticky top-0 h-[100svh] overflow-hidden [backface-visibility:hidden]">
        {/* Background group — fades out in fly-through phase C to reveal
            Philosophy rising underneath the hero tail. */}
        <div data-hero-bg className="absolute inset-0 bg-charcoal will-change-[opacity]">
        {/* Cinematic background: restaurant interior, blurred + darkened so
            the dish centerpiece stays the focal point. Mask reveal in. */}
        <div data-hero-media className="absolute -inset-6 will-change-transform">
          <div data-hero-parallax className="absolute inset-0 will-change-transform">
            <motion.div
              initial={reduced ? false : { clipPath: "inset(14% 10% 14% 10% round 999px)" }}
              animate={{ clipPath: "inset(0% 0% 0% 0% round 0px)" }}
              transition={{ duration: 1.5, delay: base, ease: EASE }}
              className="absolute inset-0"
            >
              <div className={`absolute inset-0 ${reduced ? "" : "hero-kenburns-a"}`}>
                <Image src={BG} alt="" fill priority sizes="100vw" className="scale-110 object-cover opacity-55 blur-[6px] [object-position:50%_42%]" />
              </div>
            </motion.div>
          </div>
        </div>

        {/* Editorial contrast + warm cinematic light. */}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(25,26,24,.88),rgba(25,26,24,.5)_52%,rgba(25,26,24,.18)_80%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(25,26,24,.92),transparent_48%),linear-gradient(to_bottom,rgba(25,26,24,.6),transparent_24%)]" />
        <div data-hero-glow className="pointer-events-none absolute right-[4%] top-[16%] h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(182,154,101,.34),transparent_65%)] blur-2xl will-change-transform" />
        <div data-hero-shade className="pointer-events-none absolute inset-0 bg-charcoal opacity-[0.12]" />
        {!reduced && <div data-hero-dust className="pointer-events-none absolute inset-0 will-change-transform"><DustCanvas /></div>}
        </div>
        {/* Warm light bloom at the moment of passing through the arch. */}
        <div data-hero-bloom aria-hidden="true" className="pointer-events-none absolute inset-0 z-[15] bg-[radial-gradient(circle_at_center,rgba(247,220,170,.9),rgba(182,154,101,.35)_45%,transparent_72%)] opacity-0 mix-blend-screen" />

        <div className="relative z-10 mx-auto grid h-full max-w-7xl grid-rows-[1fr_auto] px-5 pb-12 pt-20 lg:pt-24 md:px-10 lg:grid-cols-[1.05fr_0.95fr] lg:grid-rows-1 lg:items-center lg:pb-10">
          {/* Copy — left on desktop, top on mobile. Never behind the dish. */}
          <div data-hero-copy className="flex flex-col justify-start will-change-transform [backface-visibility:hidden] [text-shadow:0_1px_18px_rgba(25,26,24,.6)] lg:justify-center">
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: base + 0.1, ease: EASE }} className="text-[11px] uppercase tracking-[.35em] text-gold sm:text-xs">
              Food Park · Bangladesh
            </motion.p>
            <h1 aria-label={headline} className="display mt-4 max-w-2xl text-[2.9rem] leading-[0.98] sm:text-6xl lg:mt-6 lg:text-[5.4rem]">
              {words.map((word, i) => (
                <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                  <motion.span
                    initial={reduced ? false : { y: "112%", rotate: 2 }}
                    animate={{ y: 0, rotate: 0 }}
                    transition={{ duration: 0.95, delay: base + 0.18 + i * 0.09, ease: EASE }}
                    className="inline-block will-change-transform"
                  >
                    {word}{i < words.length - 1 ? "\u00A0" : ""}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.p initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: base + 0.62, ease: EASE }} className="mt-5 max-w-md leading-7 text-ivory/80 lg:mt-7 lg:leading-8">
              {subtext}
            </motion.p>
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.85, delay: base + 0.78, ease: EASE }} className="mt-7 flex flex-wrap gap-3 lg:mt-10 lg:gap-4">
              <Link href="/menu" className="btn btn-gold">Explore Our Menu</Link>
              <Link href="/reservations" className="btn btn-outline">Reserve Your Table</Link>
            </motion.div>
          </div>

          {/* Dish centerpiece — real photograph, dimensional presentation.
              Fixed aspect ratio: no layout shift. */}
          <div data-hero-dish-scroll className="relative mx-auto mt-6 w-[min(52vw,230px)] will-change-transform sm:w-[min(64vw,320px)] lg:mt-0 lg:w-[min(32vw,430px)]">
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 44, clipPath: "inset(18% 8% 0% 8% round 999px 999px 24px 24px)" }}
              animate={{ opacity: 1, y: 0, clipPath: "inset(0% 0% 0% 0% round 999px 999px 24px 24px)" }}
              transition={{ duration: 1.35, delay: base + 0.3, ease: EASE }}
              className="relative"
            >
              <div className={`relative ${reduced ? "" : "hero-dish-sway"}`}>
                {/* Gold arch outline, offset behind — editorial frame + depth. */}
                <div data-hero-arch-outline aria-hidden="true" className="absolute -inset-2 translate-x-2.5 translate-y-2.5 rounded-t-full rounded-b-[28px] border border-gold opacity-45 shadow-[0_0_44px_rgba(182,154,101,.55)]" />
                <div data-hero-dish data-hero-dish-tilt className="relative aspect-[3/4] max-h-[32svh] sm:max-h-[42svh] w-full overflow-hidden rounded-t-full rounded-b-[24px] shadow-[0_50px_90px_-18px_rgba(0,0,0,.85),0_18px_36px_rgba(0,0,0,.55)] ring-1 ring-ivory/15 will-change-transform lg:max-h-[74svh]">
                  <div data-hero-dish-photo className="absolute inset-0 scale-[1.3] will-change-transform">
                  <Image
                    src={DISH}
                    alt="Sample photo of seared salmon with roasted peppers, the signature dish"
                    fill
                    priority
                    sizes="(min-width:1024px) 55vw, 90vw"
                    className="object-cover [object-position:38%_40%]"
                  />
                  </div>
                  {/* Warm rim light + vignette so it sits in the scene. */}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(247,244,237,.16),transparent_38%),radial-gradient(ellipse_at_center,transparent_52%,rgba(25,26,24,.42)_100%)]" />
                </div>
              </div>
              {/* Steam wisps rising off the dish. */}
              {!reduced && (
                <div data-hero-steam aria-hidden="true" className="pointer-events-none absolute -top-10 left-1/2 flex -translate-x-1/2 gap-7">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="hero-steam block h-16 w-5 rounded-full bg-ivory/25 blur-md" style={{ animationDelay: `${i * 1.4}s` }} />
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        </div>

        <p data-hero-hint className="absolute bottom-6 left-5 z-10 hidden sm:block text-[11px] uppercase tracking-[.3em] text-ivory/60 md:left-10">Scroll to enter</p>
        <p data-hero-sample className="absolute bottom-5 left-5 z-10 text-[11px] text-ivory/45 md:left-auto md:right-10">Sample photography</p>
      </div>
    </section>
  );
}
