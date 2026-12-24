import { createHash, randomBytes } from "node:crypto";
import type { PricedOrder } from "./pricing";
import { fromPaisa } from "./pricing";
import { normalizeBdPhone, type CheckoutInput } from "./validation";

export const ORDER_STATUSES = [
  "PENDING", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Pending", CONFIRMED: "Confirmed", PREPARING: "Preparing",
  READY: "Ready", OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed", CANCELLED: "Cancelled",
};

// Forward-only kitchen flow; cancellation allowed before dispatch.
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};
export const canTransition = (from: OrderStatus, to: OrderStatus) =>
  TRANSITIONS[from]?.includes(to) ?? false;

/** FP-YYYYMMDD-XXXX in Asia/Dhaka date; XXXX unambiguous alphanumerics. */
export function generateOrderNumber(now = new Date(), rand: () => number = Math.random): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const suffix = Array.from({ length: 4 }, () => alphabet[Math.floor(rand() * alphabet.length)]).join("");
  return `FP-${get("year")}${get("month")}${get("day")}-${suffix}`;
}

export const generateTrackingToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Canonical payload hash for idempotency conflict detection. */
export function payloadHash(input: CheckoutInput): string {
  const canonical = {
    name: input.customerName.trim(),
    phone: normalizeBdPhone(input.customerPhone),
    email: input.customerEmail || null,
    fulfillment: input.fulfillment,
    address: input.address.trim(), area: input.area.trim(), city: input.city.trim(),
    instructions: input.instructions.trim(), notes: input.notes.trim(),
    paymentMethod: input.paymentMethod,
    couponCode: input.couponCode.trim().toUpperCase(),
    lines: input.lines.map((l) => ({
      slug: l.slug, variantId: l.variantId ?? null,
      addOnIds: [...(l.addOnIds ?? [])].sort(), quantity: l.quantity,
    })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

export interface StoredOrder {
  id: string;
  orderNumber: string;
  idempotencyPayloadHash: string | null;
  status: OrderStatus;
  totalPaisa: number;
}

export interface CreateOrderData {
  orderNumber: string;
  trackingTokenHash: string;
  idempotencyKey: string;
  idempotencyPayloadHash: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  fulfillment: "DELIVERY" | "PICKUP";
  address: string | null; area: string | null; city: string | null;
  instructions: string | null; notes: string | null;
  subtotal: number; deliveryFee: number; discount: number; total: number; // BDT decimals
  couponId: string | null;
  couponMaxRedemptions: number | null;
  paymentMethod: "COD" | "BKASH" | "SSLCOMMERZ";
  paymentStatus: "UNPAID" | "PENDING";
  items: {
    menuItemId: string | null; nameSnapshot: string; variantSnapshot: string | null;
    unitPrice: number; quantity: number; lineTotal: number;
    addOns: { nameSnapshot: string; priceSnapshot: number; quantity: number }[];
  }[];
}

export interface OrderStore {
  findByIdempotencyKey(key: string): Promise<StoredOrder | null>;
  /** Must be atomic: order + items + add-ons + payment + coupon redemption + audit. */
  create(data: CreateOrderData): Promise<StoredOrder>;
  rotateTrackingToken(orderId: string, tokenHash: string): Promise<void>;
}

export class IdempotencyConflict extends Error {}
export class OrderNumberCollision extends Error {}
export class CouponExhausted extends Error {}

export type PlaceOrderResult =
  | { kind: "created"; order: StoredOrder; trackingToken: string }
  | { kind: "replayed"; order: StoredOrder; trackingToken: string };

/**
 * Place an order against any store (Prisma in prod, fake in tests).
 * Snapshots come from the server-priced order — never client data.
 */
export async function placeOrder(
  store: OrderStore,
  input: CheckoutInput,
  priced: PricedOrder,
  opts: { now?: Date; rand?: () => number } = {},
): Promise<PlaceOrderResult> {
  const hash = payloadHash(input);
  const existing = await store.findByIdempotencyKey(input.idempotencyKey);
  if (existing) {
    if (existing.idempotencyPayloadHash !== hash) throw new IdempotencyConflict("idempotency_conflict");
    // Original token is hash-only at rest; rotate so the retrying customer
    // (who holds the idempotency key) gets a fresh working tracking link.
    const trackingToken = generateTrackingToken();
    await store.rotateTrackingToken(existing.id, hashToken(trackingToken));
    return { kind: "replayed", order: existing, trackingToken };
  }

  const trackingToken = generateTrackingToken();
  const base: Omit<CreateOrderData, "orderNumber"> = {
    trackingTokenHash: hashToken(trackingToken),
    idempotencyKey: input.idempotencyKey,
    idempotencyPayloadHash: hash,
    customerName: input.customerName.trim(),
    customerPhone: normalizeBdPhone(input.customerPhone)!,
    customerEmail: input.customerEmail || null,
    fulfillment: input.fulfillment === "delivery" ? "DELIVERY" : "PICKUP",
    address: input.fulfillment === "delivery" ? input.address.trim() : null,
    area: input.fulfillment === "delivery" ? input.area.trim() : null,
    city: input.fulfillment === "delivery" ? input.city.trim() : null,
    instructions: input.instructions.trim() || null,
    notes: input.notes.trim() || null,
    subtotal: fromPaisa(priced.subtotalPaisa),
    deliveryFee: fromPaisa(priced.deliveryFeePaisa),
    discount: fromPaisa(priced.discountPaisa),
    total: fromPaisa(priced.totalPaisa),
    couponId: priced.coupon?.ok ? priced.coupon.coupon.id : null,
    couponMaxRedemptions: priced.coupon?.ok ? priced.coupon.coupon.maxRedemptions : null,
    paymentMethod: input.paymentMethod.toUpperCase() as CreateOrderData["paymentMethod"],
    paymentStatus: input.paymentMethod === "cod" ? "UNPAID" : "PENDING",
    items: priced.lines.map((l) => ({
      menuItemId: l.menuItemId,
      nameSnapshot: l.name,
      variantSnapshot: l.variantName,
      unitPrice: fromPaisa(l.unitPricePaisa),
      quantity: l.quantity,
      lineTotal: fromPaisa(l.lineTotalPaisa),
      addOns: l.addOns.map((a) => ({
        nameSnapshot: a.name, priceSnapshot: fromPaisa(a.pricePaisa), quantity: 1,
      })),
    })),
  };

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const order = await store.create({
        ...base, orderNumber: generateOrderNumber(opts.now, opts.rand),
      });
      return { kind: "created", order, trackingToken };
    } catch (err) {
      if (err instanceof OrderNumberCollision && attempt < 3) continue;
      // Concurrent duplicate submit: unique idempotency key lost the race.
      const raced = await store.findByIdempotencyKey(input.idempotencyKey).catch(() => null);
      if (raced && !(err instanceof CouponExhausted)) {
        if (raced.idempotencyPayloadHash !== hash) throw new IdempotencyConflict("idempotency_conflict");
        const token = generateTrackingToken();
        await store.rotateTrackingToken(raced.id, hashToken(token));
        return { kind: "replayed", order: raced, trackingToken: token };
      }
      throw err;
    }
  }
  throw new OrderNumberCollision("order_number_collision");
}
