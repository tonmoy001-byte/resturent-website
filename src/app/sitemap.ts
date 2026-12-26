import type { MetadataRoute } from "next";

// Public pages only — admin, cart, checkout, orders and API routes stay out.
// Set NEXT_PUBLIC_SITE_URL to the real domain when one is connected.
const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://resturent-website-zeta.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: Array<[string, number]> = [
    ["/", 1],
    ["/menu", 0.9],
    ["/reservations", 0.9],
    ["/about", 0.7],
    ["/gallery", 0.7],
    ["/contact", 0.6],
  ];
  return pages.map(([path, priority]) => ({
    url: `${base}${path}`,
    changeFrequency: path === "/" || path === "/menu" ? "weekly" : "monthly",
    priority,
  }));
}
