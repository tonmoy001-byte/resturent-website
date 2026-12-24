import "server-only";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import {
  SAMPLE_COUPON, SAMPLE_ORDERING_SETTINGS, toPaisa,
  type CouponDTO, type OrderingSettings,
} from "./pricing";
import {
  CouponExhausted, OrderNumberCollision,
  type CreateOrderData, type OrderStatus, type OrderStore, type StoredOrder,
} from "./service";

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);

/** Ordering settings from SiteSetting; labelled sample fallback until configured. */
export async function getOrderingSettings(): Promise<OrderingSettings> {
  if (!isDatabaseConfigured()) return SAMPLE_ORDERING_SETTINGS;
  try {
    const rows = await getDb().siteSetting.findMany({
      where: { key: { in: ["delivery_fee", "minimum_order", "cod_enabled", "pickup_enabled", "delivery_enabled", "ordering_is_sample"] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const fee = num(map.get("delivery_fee"));
    const min = num(map.get("minimum_order"));
    if (fee === null && min === null) return { ...SAMPLE_ORDERING_SETTINGS, source: "database" };
    return {
      deliveryFeePaisa: toPaisa(fee ?? 120),
      minimumOrderPaisa: toPaisa(min ?? 500),
      codEnabled: bool(map.get("cod_enabled")) ?? true,
      pickupEnabled: bool(map.get("pickup_enabled")) ?? true,
      deliveryEnabled: bool(map.get("delivery_enabled")) ?? true,
      isSample: bool(map.get("ordering_is_sample")) ?? true,
      source: "database",
    };
  } catch (err) {
    console.error("[orders] settings lookup failed, using labelled sample settings:", err instanceof Error ? err.message : err);
    return SAMPLE_ORDERING_SETTINGS;
  }
}

export async function findCoupon(code: string): Promise<CouponDTO | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  if (!isDatabaseConfigured())
    return normalized === SAMPLE_COUPON.code ? SAMPLE_COUPON : null;
  const row = await getDb().coupon.findUnique({ where: { code: normalized } });
  if (!row) return null;
  return {
    id: row.id, code: row.code, type: row.type, value: Number(row.value),
    minSubtotalPaisa: row.minSubtotal === null ? null : toPaisa(Number(row.minSubtotal)),
    maxDiscountPaisa: row.maxDiscount === null ? null : toPaisa(Number(row.maxDiscount)),
    maxRedemptions: row.maxRedemptions, redeemed: row.redeemed,
    startsAt: row.startsAt?.toISOString() ?? null,
    endsAt: row.endsAt?.toISOString() ?? null,
    isActive: row.isActive,
    isSample: row.code === SAMPLE_COUPON.code,
  };
}

const toStored = (o: { id: string; orderNumber: string; idempotencyPayloadHash: string | null; status: string; total: unknown }): StoredOrder => ({
  id: o.id, orderNumber: o.orderNumber,
  idempotencyPayloadHash: o.idempotencyPayloadHash,
  status: o.status as OrderStatus,
  totalPaisa: toPaisa(Number(o.total)),
});

export const prismaOrderStore: OrderStore = {
  async findByIdempotencyKey(key) {
    const row = await getDb().order.findUnique({ where: { idempotencyKey: key } });
    return row ? toStored(row) : null;
  },
  async rotateTrackingToken(orderId, tokenHash) {
    await getDb().order.update({ where: { id: orderId }, data: { trackingTokenHash: tokenHash } });
  },
  async create(data: CreateOrderData) {
    const db = getDb();
    try {
      const order = await db.$transaction(async (tx) => {
        if (data.couponId) {
          // Conditional increment prevents over-redemption under concurrency.
          const updated = await tx.coupon.updateMany({
            where: {
              id: data.couponId, isActive: true,
              ...(data.couponMaxRedemptions !== null
                ? { redeemed: { lt: data.couponMaxRedemptions } } : {}),
            },
            data: { redeemed: { increment: 1 } },
          });
          if (updated.count === 0) throw new CouponExhausted("coupon_exhausted");
        }
        const created = await tx.order.create({
          data: {
            orderNumber: data.orderNumber,
            trackingTokenHash: data.trackingTokenHash,
            idempotencyKey: data.idempotencyKey,
            idempotencyPayloadHash: data.idempotencyPayloadHash,
            customerName: data.customerName,
            customerPhone: data.customerPhone,
            customerEmail: data.customerEmail,
            fulfillment: data.fulfillment,
            address: data.address, area: data.area, city: data.city,
            instructions: data.instructions, notes: data.notes,
            status: "PENDING", currency: "BDT",
            subtotal: data.subtotal, deliveryFee: data.deliveryFee,
            discount: data.discount, total: data.total,
            couponId: data.couponId,
            items: {
              create: data.items.map((i) => ({
                menuItemId: i.menuItemId,
                nameSnapshot: i.nameSnapshot,
                variantSnapshot: i.variantSnapshot,
                unitPrice: i.unitPrice, quantity: i.quantity, lineTotal: i.lineTotal,
                addOns: { create: i.addOns },
              })),
            },
            payments: {
              create: {
                method: data.paymentMethod, status: data.paymentStatus,
                amount: data.total, currency: "BDT",
              },
            },
          },
        });
        await tx.auditLog.create({
          data: {
            action: "order.created", entity: "Order", entityId: created.id,
            metadata: { orderNumber: created.orderNumber, paymentMethod: data.paymentMethod },
          },
        });
        return created;
      });
      return toStored(order);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/orderNumber/.test(msg) && /unique/i.test(msg)) throw new OrderNumberCollision(msg);
      throw err;
    }
  },
};

export interface OrderView {
  id: string; orderNumber: string; status: OrderStatus;
  fulfillment: "DELIVERY" | "PICKUP";
  customerName: string;
  createdAt: string; updatedAt: string;
  subtotalPaisa: number; deliveryFeePaisa: number; discountPaisa: number; totalPaisa: number;
  paymentMethod: string | null; paymentStatus: string | null;
  items: { name: string; variant: string | null; addOns: string[]; quantity: number; unitPricePaisa: number; lineTotalPaisa: number }[];
}

const toView = (o: Awaited<ReturnType<typeof fetchOrder>>): OrderView | null => {
  if (!o) return null;
  return {
    id: o.id, orderNumber: o.orderNumber, status: o.status as OrderStatus,
    fulfillment: o.fulfillment, customerName: o.customerName,
    createdAt: o.createdAt.toISOString(), updatedAt: o.updatedAt.toISOString(),
    subtotalPaisa: toPaisa(Number(o.subtotal)),
    deliveryFeePaisa: toPaisa(Number(o.deliveryFee)),
    discountPaisa: toPaisa(Number(o.discount)),
    totalPaisa: toPaisa(Number(o.total)),
    paymentMethod: o.payments[0]?.method ?? null,
    paymentStatus: o.payments[0]?.status ?? null,
    items: o.items.map((i) => ({
      name: i.nameSnapshot, variant: i.variantSnapshot,
      addOns: i.addOns.map((a) => a.nameSnapshot),
      quantity: i.quantity,
      unitPricePaisa: toPaisa(Number(i.unitPrice)),
      lineTotalPaisa: toPaisa(Number(i.lineTotal)),
    })),
  };
};

function fetchOrder(where: { id: string } | { orderNumber: string }) {
  return getDb().order.findUnique({
    where, include: { items: { include: { addOns: true } }, payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
}

export async function getOrderById(id: string): Promise<(OrderView & { trackingTokenHash: string | null }) | null> {
  if (!isDatabaseConfigured()) return null;
  const row = await fetchOrder({ id });
  const view = toView(row);
  return view && row ? { ...view, trackingTokenHash: row.trackingTokenHash } : null;
}

export async function getOrderByNumberAndPhone(orderNumber: string, phone: string): Promise<OrderView | null> {
  if (!isDatabaseConfigured()) return null;
  const row = await fetchOrder({ orderNumber: orderNumber.trim().toUpperCase() });
  if (!row || row.customerPhone !== phone) return null;
  return toView(row);
}
