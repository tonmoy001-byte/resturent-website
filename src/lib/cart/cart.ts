import { z } from "zod";
import { unitPrice } from "@/lib/menu/filters";
import type { MenuCatalog } from "@/lib/menu/types";

export interface CartLine {
  key: string; slug: string; name: string; image: string | null;
  variantId: string | null; variantName: string | null;
  addOnIds: string[]; addOnNames: string[];
  quantity: number; unitPriceEstimate: number; isSample: boolean;
}
export const cartLineKey = (slug: string, variantId: string | null, addOnIds: string[]) =>
  [slug, variantId ?? "", [...addOnIds].sort().join(",")].join("|");
export const cartCount = (lines: CartLine[]) => lines.reduce((s, l) => s + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) =>
  lines.reduce((s, l) => s + l.unitPriceEstimate * l.quantity, 0);

export const validateCartSchema = z.object({
  lines: z.array(z.object({
    slug: z.string().min(1).max(120),
    variantId: z.string().max(120).nullable().optional(),
    addOnIds: z.array(z.string().max(120)).max(12).default([]),
    quantity: z.number().int().min(1).max(20),
  })).min(1).max(40),
});
export type ValidateCartInput = z.infer<typeof validateCartSchema>;

/** Authoritative pricing from the catalog (DB or labelled sample). Client prices ignored. */
export function priceCart(catalog: MenuCatalog, input: ValidateCartInput) {
  const lines = input.lines.map((line) => {
    const item = catalog.items.find((i) => i.slug === line.slug);
    if (!item) return { slug: line.slug, ok: false as const, reason: "not_found" };
    if (!item.isAvailable) return { slug: line.slug, ok: false as const, reason: "unavailable", name: item.name };
    const variant = line.variantId ? item.variants.find((v) => v.id === line.variantId) : undefined;
    if (line.variantId && !variant) return { slug: line.slug, ok: false as const, reason: "invalid_variant", name: item.name };
    const addOns = item.addOns.filter((a) => line.addOnIds.includes(a.id));
    if (addOns.length !== new Set(line.addOnIds).size)
      return { slug: line.slug, ok: false as const, reason: "invalid_addon", name: item.name };
    const unit = unitPrice(item, line.variantId, line.addOnIds);
    return {
      slug: line.slug, ok: true as const, name: item.name, isSample: item.isSample,
      variantName: variant?.name ?? null, addOnNames: addOns.map((a) => a.name),
      quantity: line.quantity, unitPrice: unit, lineTotal: unit * line.quantity,
    };
  });
  const valid = lines.filter((l) => l.ok);
  return {
    source: catalog.source, currency: "BDT",
    lines, subtotal: valid.reduce((s, l) => s + (l.ok ? l.lineTotal : 0), 0),
    allValid: valid.length === lines.length,
  };
}
