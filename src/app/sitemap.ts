import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { getMenuCatalog } from "@/lib/menu/repository";

// Public pages only — admin, cart, checkout, orders and API routes stay out.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: Array<[string, number]> = [
    ["/", 1],
    ["/menu", 0.9],
    ["/reservations", 0.9],
    ["/about", 0.7],
    ["/gallery", 0.7],
    ["/contact", 0.6],
  ];
  const catalog = await getMenuCatalog();
  const dishes: Array<[string, number]> = catalog.items.map((i) => [`/menu/${i.slug}`, 0.8]);
  return [...pages, ...dishes].map(([path, priority]) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: path === "/" || path === "/menu" ? "weekly" : "monthly",
    priority,
  }));
}
