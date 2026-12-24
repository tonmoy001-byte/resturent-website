import type { MenuCatalog } from "@/lib/menu/types";

// All money math in integer paisa (1 BDT = 100 paisa). Catalog prices are
// Decimal BDT in the DB / numbers in DTOs; convert once, never float-math.
export const toPaisa = (bdt: number): number => Math.round(bdt * 100);
export const fromPaisa = (paisa: number): number => paisa / 100;
export const formatPaisa = (paisa: number): string =>
  `৳${(paisa / 100).toLocaleString("en-IN", { minimumFractionDigits: paisa % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

export type Fulfillment = "delivery" | "pickup";

export interface OrderingSettings {
  deliveryFeePaisa: number;
  minimumOrderPaisa: number;
  codEnabled: boolean;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  /** true when values are labelled placeholders, not restaurant-confirmed */
  isSample: boolean;
  source: "database" | "sample";
}

// Placeholder sample values until the restaurant confirms + admin (Phase 7)
// edits them. Always labelled as sample in the UI when isSample.
export const SAMPLE_ORDERING_SETTINGS: OrderingSettings = {
  deliveryFeePaisa: toPaisa(120),
  minimumOrderPaisa: toPaisa(500),
  codEnabled: true,
  pickupEnabled: true,
  deliveryEnabled: true,
  isSample: true,
  source: "sample",
};

export interface CouponDTO {
  id: string | null;
  code: string;
  type: "PERCENT" | "FIXED";
  /** percent points (10 = 10%) or BDT amount for FIXED */
  value: number;
  minSubtotalPaisa: number | null;
  maxDiscountPaisa: number | null;
  maxRedemptions: number | null;
  redeemed: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  isSample: boolean;
}

export const SAMPLE_COUPON: CouponDTO = {
  id: null, code: "WELCOME10", type: "PERCENT", value: 10,
  minSubtotalPaisa: toPaisa(1000), maxDiscountPaisa: toPaisa(300),
  maxRedemptions: null, redeemed: 0, startsAt: null, endsAt: null,
  isActive: true, isSample: true,
};

export type CouponResult =
  | { ok: true; discountPaisa: number; coupon: CouponDTO }
  | { ok: false; reason: "not_found" | "inactive" | "not_started" | "expired" | "min_subtotal" | "exhausted" };

export function evaluateCoupon(coupon: CouponDTO | null, subtotalPaisa: number, now = new Date()): CouponResult {
  if (!coupon) return { ok: false, reason: "not_found" };
  if (!coupon.isActive) return { ok: false, reason: "inactive" };
  if (coupon.startsAt && now < new Date(coupon.startsAt)) return { ok: false, reason: "not_started" };
  if (coupon.endsAt && now > new Date(coupon.endsAt)) return { ok: false, reason: "expired" };
  if (coupon.maxRedemptions !== null && coupon.redeemed >= coupon.maxRedemptions)
    return { ok: false, reason: "exhausted" };
  if (coupon.minSubtotalPaisa !== null && subtotalPaisa < coupon.minSubtotalPaisa)
    return { ok: false, reason: "min_subtotal" };
  let discount = coupon.type === "PERCENT"
    ? Math.floor((subtotalPaisa * coupon.value) / 100)
    : toPaisa(coupon.value);
  if (coupon.maxDiscountPaisa !== null) discount = Math.min(discount, coupon.maxDiscountPaisa);
  discount = Math.min(discount, subtotalPaisa);
  return { ok: true, discountPaisa: discount, coupon };
}

export interface OrderLineInput {
  slug: string;
  variantId?: string | null;
  addOnIds?: string[];
  quantity: number;
}

export interface PricedLine {
  slug: string;
  menuItemId: string | null;
  name: string;
  variantName: string | null;
  addOns: { name: string; pricePaisa: number }[];
  quantity: number;
  unitPricePaisa: number;
  lineTotalPaisa: number;
  isSample: boolean;
}

export interface PricedOrder {
  ok: boolean;
  errors: { slug: string; reason: string; name?: string }[];
  lines: PricedLine[];
  subtotalPaisa: number;
  discountPaisa: number;
  deliveryFeePaisa: number;
  totalPaisa: number;
  coupon: CouponResult | null;
  belowMinimum: boolean;
  fulfillmentAllowed: boolean;
}

/** Authoritative pricing. Client-sent prices are never read. */
export function priceOrder(
  catalog: MenuCatalog,
  lines: OrderLineInput[],
  fulfillment: Fulfillment,
  settings: OrderingSettings,
  coupon: CouponDTO | null,
  now = new Date(),
): PricedOrder {
  const errors: PricedOrder["errors"] = [];
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const item = catalog.items.find((i) => i.slug === line.slug);
    if (!item) { errors.push({ slug: line.slug, reason: "not_found" }); continue; }
    if (!item.isAvailable) { errors.push({ slug: line.slug, reason: "unavailable", name: item.name }); continue; }
    const variant = line.variantId ? item.variants.find((v) => v.id === line.variantId) : undefined;
    if (line.variantId && !variant) { errors.push({ slug: line.slug, reason: "invalid_variant", name: item.name }); continue; }
    const addOnIds = [...new Set(line.addOnIds ?? [])];
    const addOns = item.addOns.filter((a) => addOnIds.includes(a.id));
    if (addOns.length !== addOnIds.length) { errors.push({ slug: line.slug, reason: "invalid_addon", name: item.name }); continue; }
    const unit = toPaisa(item.price) + toPaisa(variant?.priceDelta ?? 0)
      + addOns.reduce((s, a) => s + toPaisa(a.price), 0);
    priced.push({
      slug: item.slug,
      menuItemId: catalog.source === "database" ? item.id : null,
      name: item.name,
      variantName: variant?.name ?? null,
      addOns: addOns.map((a) => ({ name: a.name, pricePaisa: toPaisa(a.price) })),
      quantity: line.quantity,
      unitPricePaisa: unit,
      lineTotalPaisa: unit * line.quantity,
      isSample: item.isSample,
    });
  }
  const subtotalPaisa = priced.reduce((s, l) => s + l.lineTotalPaisa, 0);
  const couponResult = coupon ? evaluateCoupon(coupon, subtotalPaisa, now) : null;
  const discountPaisa = couponResult?.ok ? couponResult.discountPaisa : 0;
  const deliveryFeePaisa = fulfillment === "delivery" ? settings.deliveryFeePaisa : 0;
  const fulfillmentAllowed = fulfillment === "delivery" ? settings.deliveryEnabled : settings.pickupEnabled;
  const belowMinimum = subtotalPaisa - discountPaisa < settings.minimumOrderPaisa;
  return {
    ok: errors.length === 0 && priced.length > 0 && fulfillmentAllowed && !belowMinimum
      && (couponResult === null || couponResult.ok),
    errors, lines: priced, subtotalPaisa, discountPaisa, deliveryFeePaisa,
    totalPaisa: Math.max(0, subtotalPaisa - discountPaisa + deliveryFeePaisa),
    coupon: couponResult, belowMinimum, fulfillmentAllowed,
  };
}
