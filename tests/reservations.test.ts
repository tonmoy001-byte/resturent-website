import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SAMPLE_RESERVATION_SETTINGS, computeAvailability, dhakaToUtc, dhakaToday,
  heldCovers, validateSlot, type ExistingReservation, type ReservationSettings,
} from "../src/lib/reservations/availability";
import {
  CapacityFull, canCustomerCancel, canTransitionReservation, generateReference,
  placeReservation, type CreateReservationData, type ReservationStore,
  type StoredReservation,
} from "../src/lib/reservations/service";
import { reservationSchema } from "../src/lib/reservations/validation";

const settings: ReservationSettings = { ...SAMPLE_RESERVATION_SETTINGS };
// 2026-12-24 is a Thursday. 10:00 Dhaka = 04:00 UTC.
const NOW = new Date("2026-12-24T04:00:00Z");
const DATE = "2026-12-25"; // Friday, sample hours 13:00-23:00

test("Dhaka conversion: 19:00 Dhaka is 13:00 UTC; today rolls at Dhaka midnight", () => {
  assert.equal(dhakaToUtc("2026-12-25", "19:00").toISOString(), "2026-12-25T13:00:00.000Z");
  assert.equal(dhakaToday(new Date("2026-12-24T17:59:00Z")), "2026-12-24");
  assert.equal(dhakaToday(new Date("2026-12-24T18:01:00Z")), "2026-12-25");
});

test("slots generated from hours with last seating 60m before close", () => {
  const day = computeAvailability(settings, DATE, 2, [], NOW);
  assert.equal(day.closed, false);
  assert.equal(day.slots[0].time, "13:00");
  assert.equal(day.slots.at(-1)?.time, "22:00"); // closes 23:00
  assert.ok(day.slots.every((s) => s.available && s.remaining === 40));
});

test("past date, beyond advance window, and closed day are refused", () => {
  assert.equal(computeAvailability(settings, "2026-12-23", 2, [], NOW).closed, true);
  assert.equal(computeAvailability(settings, "2027-02-01", 2, [], NOW).closed, true);
  const closedSettings = { ...settings, hours: settings.hours.map((h) =>
    h.dayOfWeek === 5 ? { ...h, isClosed: true } : h) };
  const day = computeAvailability(closedSettings, DATE, 2, [], NOW);
  assert.equal(day.closed, true);
  assert.match(day.reason ?? "", /closed/i);
});

test("lead time: same-day slots inside 2h are too_soon", () => {
  // Thursday sample opens 12:00; now 10:00 Dhaka, lead 120m -> first ok 12:00.
  const day = computeAvailability(settings, "2026-12-24", 2, [], NOW);
  assert.equal(day.slots[0].time, "12:00");
  assert.equal(day.slots[0].available, true);
  const later = computeAvailability(settings, "2026-12-24", 2, [],
    new Date("2026-12-24T08:30:00Z")); // 14:30 Dhaka
  const slot1500 = later.slots.find((s) => s.time === "15:00")!;
  const slot1700 = later.slots.find((s) => s.time === "17:00")!;
  assert.equal(slot1500.reason, "too_soon");
  assert.equal(slot1700.available, true);
  assert.equal(validateSlot(settings, "2026-12-24", "15:00", 2,
    new Date("2026-12-24T08:30:00Z")).ok, false);
});

test("capacity overlap: pending holds covers, cancelled/completed do not", () => {
  const start = dhakaToUtc(DATE, "19:00");
  const end = new Date(start.getTime() + 120 * 60_000);
  const existing: ExistingReservation[] = [
    { startsAt: start, endsAt: end, guests: 30, status: "PENDING" },
    { startsAt: start, endsAt: end, guests: 8, status: "CONFIRMED" },
    { startsAt: start, endsAt: end, guests: 20, status: "CANCELLED" },
    { startsAt: start, endsAt: end, guests: 20, status: "COMPLETED" },
    // 17:30 seating (120m) overlaps 19:00 slot until 19:30
    { startsAt: dhakaToUtc(DATE, "17:30"), endsAt: dhakaToUtc(DATE, "19:30"), guests: 2, status: "SEATED" },
    // 21:00 seating starts exactly when 19:00+120m ends: no overlap
    { startsAt: dhakaToUtc(DATE, "21:00"), endsAt: dhakaToUtc(DATE, "23:00"), guests: 10, status: "CONFIRMED" },
  ];
  assert.equal(heldCovers(existing, start, end), 40);
  const day = computeAvailability(settings, DATE, 2, existing, NOW);
  const slot = day.slots.find((s) => s.time === "19:00")!;
  assert.equal(slot.remaining, 0);
  assert.equal(slot.available, false);
  assert.equal(slot.reason, "full");
  const early = day.slots.find((s) => s.time === "13:00")!;
  assert.equal(early.available, true);
});

test("guest limits and slot alignment validated server-side", () => {
  assert.equal(validateSlot(settings, DATE, "19:00", 13, NOW).ok, false); // max 12 online
  assert.equal(validateSlot(settings, DATE, "19:15", 2, NOW).ok, false); // not a slot
  assert.equal(validateSlot(settings, DATE, "19:00", 12, NOW).ok, true);
});

test("status transitions and customer cancel window", () => {
  assert.equal(canTransitionReservation("PENDING", "CONFIRMED"), true);
  assert.equal(canTransitionReservation("PENDING", "REJECTED"), true);
  assert.equal(canTransitionReservation("CONFIRMED", "SEATED"), true);
  assert.equal(canTransitionReservation("SEATED", "COMPLETED"), true);
  assert.equal(canTransitionReservation("COMPLETED", "CANCELLED"), false);
  assert.equal(canTransitionReservation("CANCELLED", "CONFIRMED"), false);
  const future = dhakaToUtc(DATE, "19:00");
  assert.equal(canCustomerCancel("PENDING", future, NOW), true);
  assert.equal(canCustomerCancel("CONFIRMED", future, NOW), true);
  assert.equal(canCustomerCancel("SEATED", future, NOW), false);
  assert.equal(canCustomerCancel("PENDING", dhakaToUtc("2026-12-24", "09:00"), NOW), false);
});

test("reference format FP-R-YYYYMMDD-XXXX", () => {
  assert.match(generateReference("2026-12-25"), /^FP-R-20261225-[A-Z2-9]{4}$/);
});

// Fake store mirroring the Prisma transaction contract: capacity rechecked
// against stored rows at insert time.
class FakeStore implements ReservationStore {
  rows: (StoredReservation & CreateReservationData)[] = [];
  async findByIdempotencyKey(key: string) {
    return this.rows.find((r) => r.idempotencyKey === key) ?? null;
  }
  async rotateTrackingToken(id: string, tokenHash: string) {
    const row = this.rows.find((r) => r.id === id)!;
    row.trackingTokenHash = tokenHash;
  }
  async createWithCapacityCheck(data: CreateReservationData) {
    const held = heldCovers(this.rows.map((r) => ({
      startsAt: r.startsAt, endsAt: r.endsAt, guests: r.guests, status: r.status,
    })), data.startsAt, data.endsAt);
    if (held + data.guests > data.capacityPerSlot) throw new CapacityFull("capacity_full");
    const row = { ...data, id: `res-${this.rows.length + 1}` };
    this.rows.push(row);
    return row;
  }
}
const input = (over: Record<string, unknown> = {}) => reservationSchema.parse({
  customerName: "Test Guest", customerPhone: "01712345678",
  customerEmail: "", date: DATE, time: "19:00", guests: 4,
  occasion: "", specialRequests: "",
  idempotencyKey: crypto.randomUUID(), website: "", ...over,
});

test("placeReservation: PENDING by default, CONFIRMED only if auto-confirm on", async () => {
  const store = new FakeStore();
  const r1 = await placeReservation(store, input(), settings, { now: NOW });
  assert.equal(r1.kind, "created");
  assert.equal(r1.reservation.status, "PENDING");
  assert.match(r1.reservation.reference, /^FP-R-20261225-/);
  const store2 = new FakeStore();
  const r2 = await placeReservation(store2, input(),
    { ...settings, autoConfirm: true }, { now: NOW });
  assert.equal(r2.reservation.status, "CONFIRMED");
});

test("placeReservation: idempotent replay rotates token; conflict rejected", async () => {
  const store = new FakeStore();
  const key = crypto.randomUUID();
  const first = await placeReservation(store, input({ idempotencyKey: key }), settings, { now: NOW });
  const replay = await placeReservation(store, input({ idempotencyKey: key }), settings, { now: NOW });
  assert.equal(replay.kind, "replayed");
  assert.equal(replay.reservation.id, first.reservation.id);
  assert.notEqual(replay.trackingToken, first.trackingToken);
  assert.equal(store.rows.length, 1);
  await assert.rejects(
    placeReservation(store, input({ idempotencyKey: key, guests: 6 }), settings, { now: NOW }),
    /idempotency_conflict/);
});

test("placeReservation: capacity race — second overlapping booking over cap fails", async () => {
  const store = new FakeStore();
  const small = { ...settings, capacityPerSlot: 6 };
  await placeReservation(store, input({ guests: 4 }), small, { now: NOW });
  await assert.rejects(
    placeReservation(store, input({ guests: 4, time: "19:30" }), small, { now: NOW }),
    CapacityFull);
  // Non-overlapping later slot still fits.
  const ok = await placeReservation(store, input({ guests: 4, time: "21:00" }), small, { now: NOW });
  assert.equal(ok.kind, "created");
  // Cancelling (status flip) frees capacity for a new booking.
  store.rows[0].status = "CANCELLED";
  const after = await placeReservation(store, input({ guests: 4, time: "19:00" }), small, { now: NOW });
  assert.equal(after.kind, "created");
});

test("validation: bad phone/date rejected, honeypot field accepted by schema", () => {
  assert.throws(() => input({ customerPhone: "123" }));
  assert.throws(() => input({ date: "2026-13-40" }));
  assert.equal(input({ website: "spam" }).website, "spam");
});
