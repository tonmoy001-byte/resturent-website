import { NextResponse } from "next/server";
import { z } from "zod";
import { orderLineSchema } from "@/lib/orders/validation";
import { priceOrder, fromPaisa } from "@/lib/orders/pricing";
import { findCoupon, getOrderingSettings } from "@/lib/orders/repository";
import { getMenuCatalog } from "@/lib/menu/repository";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";

const schema = z.object({
  lines: z.array(orderLineSchema).min(1).max(40),
  fulfillment: z.enum(["delivery", "pickup"]).default("delivery"),
  couponCode: z.string().trim().max(40).optional().default(""),
});

export async function POST(req: Request) {
  if (rateLimited(`validate:${clientIp(req)}`, 30))
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json({ error: "Invalid cart.", issues: parsed.error.issues.map((i) => i.message) }, { status: 400 });

  const [catalog, settings, coupon] = await Promise.all([
    getMenuCatalog(), getOrderingSettings(),
    parsed.data.couponCode ? findCoupon(parsed.data.couponCode) : Promise.resolve(null),
  ]);
  const priced = priceOrder(catalog, parsed.data.lines, parsed.data.fulfillment, settings, coupon);
  const couponRequested = Boolean(parsed.data.couponCode);
  return NextResponse.json({
    source: catalog.source, currency: "BDT",
    allValid: priced.errors.length === 0,
    lines: [
      ...priced.lines.map((l) => ({
        slug: l.slug, ok: true, name: l.name, variantName: l.variantName,
        addOnNames: l.addOns.map((a) => a.name), quantity: l.quantity,
        unitPrice: fromPaisa(l.unitPricePaisa), lineTotal: fromPaisa(l.lineTotalPaisa),
      })),
      ...priced.errors.map((e) => ({ slug: e.slug, ok: false, reason: e.reason, name: e.name })),
    ],
    subtotal: fromPaisa(priced.subtotalPaisa),
    discount: fromPaisa(priced.discountPaisa),
    deliveryFee: fromPaisa(priced.deliveryFeePaisa),
    total: fromPaisa(priced.totalPaisa),
    belowMinimum: priced.belowMinimum,
    minimumOrder: fromPaisa(settings.minimumOrderPaisa),
    fulfillmentAllowed: priced.fulfillmentAllowed,
    settings: {
      codEnabled: settings.codEnabled, pickupEnabled: settings.pickupEnabled,
      deliveryEnabled: settings.deliveryEnabled, isSample: settings.isSample,
    },
    coupon: couponRequested
      ? priced.coupon?.ok
        ? { ok: true, code: priced.coupon.coupon.code, isSample: priced.coupon.coupon.isSample }
        : { ok: false, reason: coupon && priced.coupon && !priced.coupon.ok ? priced.coupon.reason : "not_found" }
      : null,
  });
}
