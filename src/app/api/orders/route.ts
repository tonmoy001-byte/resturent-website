import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getMenuCatalog } from "@/lib/menu/repository";
import { priceOrder, fromPaisa } from "@/lib/orders/pricing";
import { findCoupon, getOrderingSettings, prismaOrderStore } from "@/lib/orders/repository";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { CouponExhausted, IdempotencyConflict, placeOrder } from "@/lib/orders/service";
import { checkoutSchema, normalizeBdPhone } from "@/lib/orders/validation";
import { getPaymentAdapter } from "@/lib/payments";
import { sendOrderConfirmation } from "@/lib/notifications";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (rateLimited(`orders-ip:${ip}`, 10))
    return json({ error: "Too many order attempts. Please wait a moment.", code: "rate_limited" }, 429);

  let body: unknown;
  try { body = await req.json(); } catch {
    return json({ error: "Invalid request.", code: "invalid" }, 400);
  }
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success)
    return json({
      error: "Please check the highlighted fields.", code: "validation",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    }, 400);
  const input = parsed.data;
  if (input.website) return json({ error: "Invalid request.", code: "invalid" }, 400); // honeypot

  const phone = normalizeBdPhone(input.customerPhone)!;
  if (rateLimited(`orders-phone:${phone}`, 5))
    return json({ error: "Too many order attempts for this number. Please wait.", code: "rate_limited" }, 429);

  // Never fake success: without a database there is nowhere to save the order.
  if (!isDatabaseConfigured())
    return json({
      error: "Online ordering is not connected yet. Your order was NOT placed — please try again later or contact the restaurant.",
      code: "not_configured",
    }, 503);

  const [catalog, settings, coupon] = await Promise.all([
    getMenuCatalog(), getOrderingSettings(),
    input.couponCode ? findCoupon(input.couponCode) : Promise.resolve(null),
  ]);
  if (catalog.source !== "database")
    return json({
      error: "The live menu is unavailable right now. Your order was NOT placed.",
      code: "menu_unavailable",
    }, 503);
  if (input.couponCode && !coupon)
    return json({ error: "That coupon code is not valid.", code: "coupon_invalid" }, 400);
  if (input.paymentMethod === "cod" && !settings.codEnabled)
    return json({ error: "Cash on delivery is currently unavailable.", code: "cod_disabled" }, 400);

  // Online payment is credential-gated and fails closed BEFORE creating
  // anything payable: no order is marked paid, no fake session.
  if (input.paymentMethod !== "cod") {
    const adapter = getPaymentAdapter(input.paymentMethod);
    if (!adapter.configured)
      return json({
        error: "Online payment is not configured yet. Your order was NOT placed — please choose Cash on Delivery.",
        code: "payment_not_configured",
      }, 503);
  }

  const priced = priceOrder(catalog, input.lines, input.fulfillment, settings, coupon);
  if (priced.errors.length)
    return json({
      error: "Some items are unavailable or changed. Please review your cart.",
      code: "items_unavailable", items: priced.errors,
    }, 409);
  if (!priced.fulfillmentAllowed)
    return json({ error: "That fulfillment option is currently unavailable.", code: "fulfillment_unavailable" }, 400);
  if (priced.coupon && !priced.coupon.ok)
    return json({ error: "That coupon cannot be applied to this order.", code: "coupon_invalid", reason: priced.coupon.reason }, 400);
  if (priced.belowMinimum)
    return json({
      error: `Minimum order is ৳${fromPaisa(settings.minimumOrderPaisa).toLocaleString("en-IN")}.`,
      code: "below_minimum",
    }, 400);

  try {
    const result = await placeOrder(prismaOrderStore, input, priced);
    const trackingUrl = `/orders/${result.order.id}?token=${result.trackingToken}`;

    if (input.paymentMethod !== "cod") {
      // Adapter configured but live session creation requires provider
      // sandbox verification; fail honestly, order stays PENDING/unpaid.
      try {
        const session = await getPaymentAdapter(input.paymentMethod).createSession({
          orderNumber: result.order.orderNumber,
          amountBdt: fromPaisa(result.order.totalPaisa),
          callbackUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/api/payments/webhook/${input.paymentMethod}`,
        });
        return json({
          orderId: result.order.id, orderNumber: result.order.orderNumber,
          status: result.order.status, total: fromPaisa(result.order.totalPaisa),
          trackingUrl, paymentRedirectUrl: session.redirectUrl, replayed: result.kind === "replayed",
        }, result.kind === "created" ? 201 : 200);
      } catch {
        return json({
          error: "Online payment could not be started. Your order is saved as pending and NOT paid — please contact the restaurant or pay cash on delivery.",
          code: "payment_not_verified",
          orderId: result.order.id, orderNumber: result.order.orderNumber, trackingUrl,
        }, 503);
      }
    }

    // Notification is best-effort and never blocks the order.
    void sendOrderConfirmation({
      to: input.customerEmail || null,
      orderNumber: result.order.orderNumber,
      totalBdt: fromPaisa(result.order.totalPaisa),
      trackingUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}${trackingUrl}`,
    });

    return json({
      orderId: result.order.id, orderNumber: result.order.orderNumber,
      status: result.order.status, total: fromPaisa(result.order.totalPaisa),
      trackingUrl, replayed: result.kind === "replayed",
    }, result.kind === "created" ? 201 : 200);
  } catch (err) {
    if (err instanceof IdempotencyConflict)
      return json({ error: "This checkout was already submitted with different details. Please refresh and try again.", code: "idempotency_conflict" }, 409);
    if (err instanceof CouponExhausted)
      return json({ error: "That coupon has reached its limit.", code: "coupon_exhausted" }, 409);
    console.error("[orders] create failed:", err instanceof Error ? err.message : err);
    return json({ error: "We could not place your order. Nothing was charged — please try again.", code: "order_failed" }, 500);
  }
}
