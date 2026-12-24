import type { MenuItemDTO } from "./types";

export interface MenuFilters { category?: string; query?: string; dietary?: string[]; }

export function filterMenuItems(items: MenuItemDTO[], f: MenuFilters): MenuItemDTO[] {
  const q = (f.query ?? "").trim().toLowerCase();
  return items.filter((it) => {
    if (f.category && f.category !== "all" && it.categorySlug !== f.category) return false;
    if (f.dietary?.length && !f.dietary.every((d) => it.dietary.includes(d))) return false;
    if (q) {
      const hay = [it.name, it.shortDescription ?? "", it.categoryName, ...it.ingredients].join(" ").toLowerCase();
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export function parseMenuFilters(params: Record<string, string | string[] | undefined>): MenuFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const dietary = (one(params.dietary) ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return { category: one(params.category) || "all", query: one(params.q) ?? "", dietary };
}

export function formatBDT(amount: number): string {
  return `৳${amount.toLocaleString("en-IN", { maximumFractionDigits: amount % 1 ? 2 : 0 })}`;
}
export const unitPrice = (item: MenuItemDTO, variantId?: string | null, addOnIds: string[] = []): number => {
  const variant = item.variants.find((v) => v.id === variantId);
  const addOns = item.addOns.filter((a) => addOnIds.includes(a.id)).reduce((s, a) => s + a.price, 0);
  return item.price + (variant?.priceDelta ?? 0) + addOns;
};
