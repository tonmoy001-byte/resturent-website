import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleCatalog } from "../src/lib/menu/sample-data";
import {
  SAMPLE_COUPON, SAMPLE_ORDERING_SETTINGS, evaluateCoupon, formatPaisa,
  priceOrder, toPaisa, type CouponDTO,
} from "../src/lib/orders/pricing";
import { checkoutSchema, normalizeBdPhone } from "../src/lib/orders/validation";
import {
  CouponExhausted, IdempotencyConflict, OrderNumberCollision, canTransition,
  generateOrderNumber, hashToken, payloadHash, placeOrder, timingSafeEqualHex,
  type CreateOrderData, type OrderStore, type StoredOrder,
} from "../src/lib/orders/service";

const catalog = sampleCatalog();
const pasta = catalog.items.find((i) => i.slug === "sample-handmade-pasta")!;
const large = pasta.variants.find((v) => v.name === "Large")!;
const cheese = pasta.addOns.find((a) => a.name === "Extra cheese")!;
const settings = SAMPLE_ORDERING_SETTINGS;

test("paisa math is integer-safe and formats BDT", () => {
  assert.equal(toPaisa(1050.5), 105050);
  assert.equal(formatPaisa(310000), "৳3,100");
  assert.equal(formatPaisa(12345), "৳123.45");
});

test("priceOrder: variant+addon, delivery fee, pickup free", () => {
  const lines = [{ slug: pasta.slug, variantId: large.id, addOnIds: [cheese.id], quantity: 2 }];
  const delivery = priceOrder(catalog, lines, "delivery", settings, null);
  assert.equal(delivery.subtotalPaisa, toPaisa(1550 * 2));
  assert.equal(delivery.deliveryFeePaisa, toPaisa(120));
  assert.equal(delivery.totalPaisa, toPaisa(3220));
  assert.equal(delivery.ok, true);
  const pickup = priceOrder(catalog, lines, "pickup", settings, null);
  assert.equal(pickup.deliveryFeePaisa, 0);
  assert.equal(pickup.totalPaisa, toPaisa(3100));
});

test("priceOrder rejects unavailable/invalid and flags below minimum", () => {
  const bad = priceOrder(catalog, [{ slug: "sample-beef-ribs", quantity: 1 }], "delivery", settings, null);
  assert.equal(bad.ok, false);
  assert.equal(bad.errors[0].reason, "unavailable");
  const cheap = catalog.items.filter((i) => i.isAvailable).sort((a, b) => a.price - b.price)[0];
  const small = priceOrder(catalog, [{ slug: cheap.slug, quantity: 1 }], "pickup", settings, null);
  if (cheap.price < 500) { assert.equal(small.belowMinimum, true); assert.equal(small.ok, false); }
});

test("coupon percent with cap, fixed, expiry, min, exhausted", () => {
  const ok = evaluateCoupon(SAMPLE_COUPON, toPaisa(3100));
  assert.deepEqual(ok.ok && ok.discountPaisa, toPaisa(300)); // 10% capped
  const under = evaluateCoupon(SAMPLE_COUPON, toPaisa(900));
  assert.equal(!under.ok && under.reason, "min_subtotal");
  const fixed: CouponDTO = { ...SAMPLE_COUPON, type: "FIXED", value: 200, maxDiscountPaisa: null, minSubtotalPaisa: null };
  const f = evaluateCoupon(fixed, toPaisa(1000));
  assert.equal(f.ok && f.discountPaisa, toPaisa(200));
  const expired = evaluateCoupon({ ...fixed, endsAt: "2020-01-01T00:00:00Z" }, toPaisa(1000), new Date("2026-01-01"));
  assert.equal(!expired.ok && expired.reason, "expired");
  const exhausted = evaluateCoupon({ ...fixed, maxRedemptions: 5, redeemed: 5 }, toPaisa(1000));
  assert.equal(!exhausted.ok && exhausted.reason, "exhausted");
  assert.equal(evaluateCoupon(null, 1000).ok, false);
});

test("BD phone normalization", () => {
  assert.equal(normalizeBdPhone("01712345678"), "+8801712345678");
  assert.equal(normalizeBdPhone("+880 1712-345678"), "+8801712345678");
  assert.equal(normalizeBdPhone("8801712345678"), "+8801712345678");
  assert.equal(normalizeBdPhone("01212345678"), null);
  assert.equal(normalizeBdPhone("017123"), null);
});

const validInput = (over: Record<string, unknown> = {}) => checkoutSchema.parse({
  customerName: "Test Customer", customerPhone: "01712345678", customerEmail: "",
  fulfillment: "delivery", address: "House 1, Road 2, Block C", area: "Dhanmondi", city: "Dhaka",
  instructions: "", notes: "", paymentMethod: "cod", couponCode: "",
  lines: [{ slug: pasta.slug, variantId: large.id, addOnIds: [cheese.id], quantity: 2, price: 1 }],
  idempotencyKey: "123e4567-e89b-12d3-a456-426614174000", website: "",
  ...over,
});

test("checkout schema: delivery needs address, pickup does not, client price stripped", () => {
  assert.equal(validInput().lines[0].quantity, 2);
  assert.equal("price" in validInput().lines[0], false);
  const noAddress = checkoutSchema.safeParse({
    ...validInput(), address: "", area: "", city: "",
  });
  assert.equal(noAddress.success, false);
  const pickup = checkoutSchema.safeParse({ ...validInput(), fulfillment: "pickup", address: "", area: "", city: "" });
  assert.equal(pickup.success, true);
});

test("order number format uses Asia/Dhaka date", () => {
  // 2026-12-24 20:00 UTC = 2026-12-25 02:00 Dhaka
  const n = generateOrderNumber(new Date("2026-12-24T20:00:00Z"), () => 0);
  assert.match(n, /^FP-20261225-[A-Z2-9]{4}$/);
});

test("tracking token hash compare", () => {
  const h = hashToken("secret-token");
  assert.equal(timingSafeEqualHex(h, hashToken("secret-token")), true);
  assert.equal(timingSafeEqualHex(h, hashToken("wrong")), false);
  assert.equal(timingSafeEqualHex(h, "short"), false);
});

test("status transitions are forward-only", () => {
  assert.equal(canTransition("PENDING", "CONFIRMED"), true);
  assert.equal(canTransition("PENDING", "COMPLETED"), false);
  assert.equal(canTransition("OUT_FOR_DELIVERY", "COMPLETED"), true);
  assert.equal(canTransition("COMPLETED", "CANCELLED"), false);
  assert.equal(canTransition("PREPARING", "CANCELLED"), true);
});

class FakeStore implements OrderStore {
  orders = new Map<string, StoredOrder & { data: CreateOrderData }>();
  collisionsLeft = 0;
  async findByIdempotencyKey(key: string) {
    return [...this.orders.values()].find((o) => o.data.idempotencyKey === key) ?? null;
  }
  async rotateTrackingToken(orderId: string, tokenHash: string) {
    const o = this.orders.get(orderId)!;
    o.data.trackingTokenHash = tokenHash;
  }
  async create(data: CreateOrderData): Promise<StoredOrder> {
    if (this.collisionsLeft-- > 0) throw new OrderNumberCollision("collision");
    if (data.couponId === "exhausted") throw new CouponExhausted("coupon_exhausted");
    const order: StoredOrder & { data: CreateOrderData } = {
      id: `order-${this.orders.size + 1}`, orderNumber: data.orderNumber,
      idempotencyPayloadHash: data.idempotencyPayloadHash,
      status: "PENDING", totalPaisa: toPaisa(data.total), data,
    };
    this.orders.set(order.id, order);
    return order;
  }
}

test("placeOrder: snapshot from server pricing, tampered client price ignored", async () => {
  const store = new FakeStore();
  const input = validInput();
  const priced = priceOrder(catalog, input.lines, "delivery", settings, null);
  const result = await placeOrder(store, input, priced);
  assert.equal(result.kind, "created");
  const saved = [...store.orders.values()][0];
  assert.equal(saved.data.total, 3220); // not the tampered ৳1
  assert.equal(saved.data.items[0].nameSnapshot, pasta.name);
  assert.equal(saved.data.items[0].variantSnapshot, "Large");
  assert.equal(saved.data.items[0].addOns[0].nameSnapshot, "Extra cheese");
  assert.equal(saved.data.customerPhone, "+8801712345678");
  assert.equal(saved.data.paymentStatus, "UNPAID");
  assert.ok(result.trackingToken.length >= 32);
  assert.equal(saved.data.trackingTokenHash, hashToken(result.trackingToken));
});

test("placeOrder: idempotent replay rotates token, conflict rejected, collision retried", async () => {
  const store = new FakeStore();
  store.collisionsLeft = 1;
  const input = validInput();
  const priced = priceOrder(catalog, input.lines, "delivery", settings, null);
  const first = await placeOrder(store, input, priced);
  assert.equal(store.orders.size, 1);

  const replay = await placeOrder(store, input, priced);
  assert.equal(replay.kind, "replayed");
  assert.equal(replay.order.id, first.order.id);
  assert.notEqual(replay.trackingToken, first.trackingToken);
  assert.equal(store.orders.size, 1);

  const different = validInput({ notes: "changed" });
  assert.notEqual(payloadHash(different), payloadHash(input));
  await assert.rejects(() => placeOrder(store, different, priced), IdempotencyConflict);
});
