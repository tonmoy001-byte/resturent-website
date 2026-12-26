/**
 * Canonical site origin. Set NEXT_PUBLIC_SITE_URL in Vercel (user-only)
 * when a real domain is connected; until then the live Vercel URL is the
 * default so canonicals, sitemap and robots all agree.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://resturent-website-zeta.vercel.app"
).replace(/\/$/, "");
