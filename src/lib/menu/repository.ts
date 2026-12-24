import "server-only";
import { cache } from "react";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { sampleCatalog } from "./sample-data";
import { isSampleSlug, type MenuCatalog, type MenuItemDTO } from "./types";

// DB-driven when DATABASE_URL is set; clearly-labelled sample fallback when
// unset OR unreachable (preview must work before the user fills .env.local).
// Pages using this set `revalidate = 300`.
async function fromDatabase(): Promise<MenuCatalog> {
  const db = getDb();
  const [categories, items] = await Promise.all([
    db.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.menuItem.findMany({
      where: { isArchived: false, category: { isActive: true } },
      orderBy: [{ category: { sortOrder: "asc" } }, { sortOrder: "asc" }, { name: "asc" }],
      include: {
        category: true,
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: { sortOrder: "asc" } },
        addOns: { include: { addOn: true } },
      },
    }),
  ]);
  const dtos: MenuItemDTO[] = items.map((it) => ({
    id: it.id, slug: it.slug, name: it.name,
    shortDescription: it.shortDescription, description: it.description,
    categorySlug: it.category.slug, categoryName: it.category.name,
    price: Number(it.price), currency: it.currency,
    ingredients: it.ingredients, dietary: it.dietary, allergens: it.allergens,
    preparationInfo: it.preparationInfo,
    isAvailable: it.isAvailable, isFeatured: it.isFeatured,
    isSample: isSampleSlug(it.slug), sortOrder: it.sortOrder,
    images: it.images.map((im) => ({ url: im.url, alt: im.alt })),
    variants: it.variants.map((v) => ({ id: v.id, name: v.name, priceDelta: Number(v.priceDelta), isDefault: v.isDefault })),
    addOns: it.addOns.filter((x) => x.addOn.isActive).map((x) => ({ id: x.addOn.id, name: x.addOn.name, price: Number(x.addOn.price) })),
  }));
  return {
    source: "database",
    categories: categories.map((c) => ({
      id: c.id, slug: c.slug, name: c.name, description: c.description,
      imageUrl: c.imageUrl, sortOrder: c.sortOrder,
      itemCount: dtos.filter((d) => d.categorySlug === c.slug).length,
    })),
    items: dtos,
  };
}

export const getMenuCatalog = cache(async (): Promise<MenuCatalog> => {
  if (!isDatabaseConfigured()) return sampleCatalog();
  try {
    const catalog = await fromDatabase();
    // Empty DB (migration run, seed not yet) — sample preview beats blank menu,
    // and the sample notice makes the state explicit.
    return catalog.items.length ? catalog : sampleCatalog();
  } catch (err) {
    console.error("[menu] database unreachable, serving labelled sample menu:", err instanceof Error ? err.message : err);
    return sampleCatalog();
  }
});

export async function getMenuItem(slug: string) {
  const catalog = await getMenuCatalog();
  const item = catalog.items.find((i) => i.slug === slug) ?? null;
  const related = item
    ? catalog.items.filter((i) => i.categorySlug === item.categorySlug && i.slug !== slug).slice(0, 3)
    : [];
  return { catalog, item, related };
}
export const featuredItems = (c: MenuCatalog, n = 3) =>
  c.items.filter((i) => i.isFeatured && i.isAvailable).slice(0, n);
