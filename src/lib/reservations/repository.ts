import "server-only";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import {
  SAMPLE_RESERVATION_SETTINGS, dhakaToUtc, heldCovers,
  type ExistingReservation, type ReservationSettings,
} from "./availability";
import {
  CapacityFull, ReferenceCollision, canCustomerCancel,
  type CreateReservationData, type ReservationStatus, type ReservationStore,
  type StoredReservation,
} from "./service";

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const bool = (v: unknown): boolean | null => (typeof v === "boolean" ? v : null);
const SETTING_KEYS = [
  "reservation_slot_interval", "reservation_seating_duration",
  "reservation_lead_time", "reservation_advance_days",
  "reservation_max_guests_online", "reservation_capacity_per_slot",
  "auto_confirm_reservations", "reservations_is_sample",
];

/** Hours/settings from DB; labelled sample fallback until configured. */
export async function getReservationSettings(): Promise<ReservationSettings> {
  if (!isDatabaseConfigured()) return SAMPLE_RESERVATION_SETTINGS;
  try {
    const db = getDb();
    const [hours, rows, tables] = await Promise.all([
      db.operatingHour.findMany({ orderBy: { dayOfWeek: "asc" } }),
      db.siteSetting.findMany({ where: { key: { in: SETTING_KEYS } } }),
      db.restaurantTable.findMany({ where: { isActive: true } }),
    ]);
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const tableCapacity = tables.reduce((s, t) => s + t.capacity, 0);
    const s = SAMPLE_RESERVATION_SETTINGS;
    return {
      hours: hours.length ? hours.map((h) => ({
        dayOfWeek: h.dayOfWeek, opensAt: h.opensAt, closesAt: h.closesAt, isClosed: h.isClosed,
      })) : s.hours,
      slotIntervalMinutes: num(map.get("reservation_slot_interval")) ?? s.slotIntervalMinutes,
      seatingDurationMinutes: num(map.get("reservation_seating_duration")) ?? s.seatingDurationMinutes,
      leadTimeMinutes: num(map.get("reservation_lead_time")) ?? s.leadTimeMinutes,
      advanceWindowDays: num(map.get("reservation_advance_days")) ?? s.advanceWindowDays,
      maxGuestsOnline: num(map.get("reservation_max_guests_online")) ?? s.maxGuestsOnline,
      capacityPerSlot: num(map.get("reservation_capacity_per_slot"))
        ?? (tableCapacity > 0 ? tableCapacity : s.capacityPerSlot),
      autoConfirm: bool(map.get("auto_confirm_reservations")) ?? false,
      isSample: bool(map.get("reservations_is_sample")) ?? hours.length === 0,
      source: "database",
    };
  } catch (err) {
    console.error("[reservations] settings lookup failed, using labelled sample settings:",
      err instanceof Error ? err.message : err);
    return SAMPLE_RESERVATION_SETTINGS;
  }
}

/** Holding reservations overlapping a Dhaka calendar date (for availability). */
export async function existingForDate(dateStr: string): Promise<ExistingReservation[]> {
  if (!isDatabaseConfigured()) return [];
  const dayStart = dhakaToUtc(dateStr, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  const rows = await getDb().reservation.findMany({
    where: {
      status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
      startsAt: { lt: dayEnd }, endsAt: { gt: dayStart },
    },
    select: { startsAt: true, endsAt: true, guests: true, status: true },
  });
  return rows.filter((r) => r.startsAt && r.endsAt)
    .map((r) => ({ startsAt: r.startsAt!, endsAt: r.endsAt!, guests: r.guests, status: r.status }));
}

const toStored = (r: {
  id: string; reference: string; status: string; idempotencyPayloadHash: string | null;
}): StoredReservation => ({
  id: r.id, reference: r.reference,
  status: r.status as ReservationStatus,
  idempotencyPayloadHash: r.idempotencyPayloadHash,
});

export const prismaReservationStore: ReservationStore = {
  async findByIdempotencyKey(key) {
    const row = await getDb().reservation.findUnique({ where: { idempotencyKey: key } });
    return row ? toStored(row) : null;
  },
  async rotateTrackingToken(id, tokenHash) {
    await getDb().reservation.update({ where: { id }, data: { trackingTokenHash: tokenHash } });
  },
  async createWithCapacityCheck(data: CreateReservationData) {
    const db = getDb();
    try {
      const created = await db.$transaction(async (tx) => {
        // Serialize bookings for this date so the capacity recheck below
        // cannot race another insert (advisory lock held to commit).
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`food-park-reservations-${data.date}`}))`;
        const overlapping = await tx.reservation.findMany({
          where: {
            status: { in: ["PENDING", "CONFIRMED", "SEATED"] },
            startsAt: { lt: data.endsAt }, endsAt: { gt: data.startsAt },
          },
          select: { startsAt: true, endsAt: true, guests: true, status: true, tableId: true },
        });
        const held = heldCovers(
          overlapping.filter((r) => r.startsAt && r.endsAt)
            .map((r) => ({ startsAt: r.startsAt!, endsAt: r.endsAt!, guests: r.guests, status: r.status })),
          data.startsAt, data.endsAt);
        if (held + data.guests > data.capacityPerSlot)
          throw new CapacityFull("capacity_full");
        // Best-effort table assignment: smallest free table that fits.
        const tables = await tx.restaurantTable.findMany({
          where: { isActive: true, capacity: { gte: data.guests } },
          orderBy: { capacity: "asc" },
        });
        const busyTableIds = new Set(overlapping.map((r) => r.tableId).filter(Boolean));
        const table = tables.find((t) => !busyTableIds.has(t.id)) ?? null;
        const reservation = await tx.reservation.create({
          data: {
            reference: data.reference,
            trackingTokenHash: data.trackingTokenHash,
            idempotencyKey: data.idempotencyKey,
            idempotencyPayloadHash: data.idempotencyPayloadHash,
            customerName: data.customerName,
            customerPhone: data.customerPhone,
            customerEmail: data.customerEmail,
            date: new Date(`${data.date}T00:00:00Z`),
            time: data.time, startsAt: data.startsAt, endsAt: data.endsAt,
            guests: data.guests, occasion: data.occasion,
            specialRequests: data.specialRequests,
            status: data.status, tableId: table?.id ?? null,
          },
        });
        await tx.auditLog.create({
          data: {
            action: "reservation.created", entity: "Reservation", entityId: reservation.id,
            metadata: { reference: reservation.reference, status: data.status, guests: data.guests },
          },
        });
        return reservation;
      }, { isolationLevel: "Serializable" });
      return toStored(created);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/reference/.test(msg) && /unique/i.test(msg)) throw new ReferenceCollision(msg);
      throw err;
    }
  },
};

export interface ReservationView {
  id: string; reference: string; status: ReservationStatus;
  customerName: string; date: string; time: string;
  startsAt: string | null; guests: number;
  occasion: string | null; specialRequests: string | null;
  createdAt: string; canCancel: boolean;
}
type Row = {
  id: string; reference: string; status: string; customerName: string;
  date: Date; time: string; startsAt: Date | null; guests: number;
  occasion: string | null; specialRequests: string | null; createdAt: Date;
};
const toView = (r: Row): ReservationView => ({
  id: r.id, reference: r.reference, status: r.status as ReservationStatus,
  customerName: r.customerName,
  date: r.date.toISOString().slice(0, 10), time: r.time,
  startsAt: r.startsAt?.toISOString() ?? null, guests: r.guests,
  occasion: r.occasion, specialRequests: r.specialRequests,
  createdAt: r.createdAt.toISOString(),
  canCancel: r.startsAt
    ? canCustomerCancel(r.status as ReservationStatus, r.startsAt) : false,
});

export async function getReservationById(id: string) {
  if (!isDatabaseConfigured()) return null;
  const row = await getDb().reservation.findUnique({ where: { id } });
  return row ? { ...toView(row), trackingTokenHash: row.trackingTokenHash, customerPhone: row.customerPhone } : null;
}
export async function getReservationByReferenceAndPhone(reference: string, phone: string) {
  if (!isDatabaseConfigured()) return null;
  const row = await getDb().reservation.findUnique({
    where: { reference: reference.trim().toUpperCase() },
  });
  if (!row || row.customerPhone !== phone) return null;
  return toView(row);
}

/** Customer cancel: conditional update frees held capacity immediately. */
export async function cancelReservation(id: string): Promise<"cancelled" | "not_cancellable"> {
  const db = getDb();
  return db.$transaction(async (tx) => {
    const row = await tx.reservation.findUnique({ where: { id } });
    if (!row || !row.startsAt ||
        !canCustomerCancel(row.status as ReservationStatus, row.startsAt))
      return "not_cancellable" as const;
    const updated = await tx.reservation.updateMany({
      where: { id, status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { gt: new Date() } },
      data: { status: "CANCELLED" },
    });
    if (updated.count === 0) return "not_cancellable" as const;
    await tx.auditLog.create({
      data: { action: "reservation.cancelled_by_customer", entity: "Reservation", entityId: id, metadata: { reference: row.reference } },
    });
    return "cancelled" as const;
  });
}
