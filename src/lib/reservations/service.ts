import { createHash } from "node:crypto";
import { generateTrackingToken, hashToken } from "@/lib/orders/service";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { validateSlot, type ReservationSettings } from "./availability";
import type { ReservationInput } from "./validation";

export const RESERVATION_STATUSES = [
  "PENDING", "CONFIRMED", "SEATED", "COMPLETED", "CANCELLED", "REJECTED",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  PENDING: "Pending review", CONFIRMED: "Confirmed", SEATED: "Seated",
  COMPLETED: "Completed", CANCELLED: "Cancelled", REJECTED: "Rejected",
};
const TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  PENDING: ["CONFIRMED", "REJECTED", "CANCELLED"],
  CONFIRMED: ["SEATED", "CANCELLED"],
  SEATED: ["COMPLETED"],
  COMPLETED: [], CANCELLED: [], REJECTED: [],
};
export const canTransitionReservation = (from: ReservationStatus, to: ReservationStatus) =>
  TRANSITIONS[from]?.includes(to) ?? false;

/** Customer may cancel a pending/confirmed request before it starts. */
export const canCustomerCancel = (status: ReservationStatus, startsAt: Date, now = new Date()) =>
  (status === "PENDING" || status === "CONFIRMED") && startsAt.getTime() > now.getTime();

/** FP-R-YYYYMMDD-XXXX using the reservation date (Asia/Dhaka calendar). */
export function generateReference(dateStr: string, rand: () => number = Math.random): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const suffix = Array.from({ length: 4 }, () => alphabet[Math.floor(rand() * alphabet.length)]).join("");
  return `FP-R-${dateStr.replaceAll("-", "")}-${suffix}`;
}

export function reservationPayloadHash(input: ReservationInput): string {
  return createHash("sha256").update(JSON.stringify({
    name: input.customerName.trim(),
    phone: normalizeBdPhone(input.customerPhone),
    email: input.customerEmail || null,
    date: input.date, time: input.time, guests: input.guests,
    occasion: input.occasion || null,
    specialRequests: input.specialRequests.trim(),
  })).digest("hex");
}

export interface StoredReservation {
  id: string; reference: string; status: ReservationStatus;
  idempotencyPayloadHash: string | null;
}
export interface CreateReservationData {
  reference: string; trackingTokenHash: string;
  idempotencyKey: string; idempotencyPayloadHash: string;
  customerName: string; customerPhone: string; customerEmail: string | null;
  date: string; time: string; startsAt: Date; endsAt: Date;
  guests: number; occasion: string | null; specialRequests: string | null;
  status: ReservationStatus; capacityPerSlot: number;
}
export interface ReservationStore {
  findByIdempotencyKey(key: string): Promise<StoredReservation | null>;
  /** Atomic: advisory-lock the date, recheck overlapping capacity inside the
   *  transaction, then insert + audit. Throws CapacityFull/ReferenceCollision. */
  createWithCapacityCheck(data: CreateReservationData): Promise<StoredReservation>;
  rotateTrackingToken(id: string, tokenHash: string): Promise<void>;
}
export class CapacityFull extends Error {}
export class ReferenceCollision extends Error {}
export class ReservationIdempotencyConflict extends Error {}
export class SlotInvalid extends Error { constructor(public code: string, message: string) { super(message); } }

export type PlaceReservationResult =
  | { kind: "created"; reservation: StoredReservation; trackingToken: string }
  | { kind: "replayed"; reservation: StoredReservation; trackingToken: string };

export async function placeReservation(
  store: ReservationStore, input: ReservationInput,
  settings: ReservationSettings, opts: { now?: Date; rand?: () => number } = {},
): Promise<PlaceReservationResult> {
  const hash = reservationPayloadHash(input);
  const existing = await store.findByIdempotencyKey(input.idempotencyKey);
  if (existing) {
    if (existing.idempotencyPayloadHash !== hash)
      throw new ReservationIdempotencyConflict("idempotency_conflict");
    const trackingToken = generateTrackingToken();
    await store.rotateTrackingToken(existing.id, hashToken(trackingToken));
    return { kind: "replayed", reservation: existing, trackingToken };
  }
  const slot = validateSlot(settings, input.date, input.time, input.guests, opts.now);
  if (!slot.ok) throw new SlotInvalid(slot.code, slot.message);

  const trackingToken = generateTrackingToken();
  const base: Omit<CreateReservationData, "reference"> = {
    trackingTokenHash: hashToken(trackingToken),
    idempotencyKey: input.idempotencyKey,
    idempotencyPayloadHash: hash,
    customerName: input.customerName.trim(),
    customerPhone: normalizeBdPhone(input.customerPhone)!,
    customerEmail: input.customerEmail || null,
    date: input.date, time: input.time,
    startsAt: slot.startsAt, endsAt: slot.endsAt,
    guests: input.guests,
    occasion: input.occasion || null,
    specialRequests: input.specialRequests.trim() || null,
    // Never auto-confirm unless the restaurant explicitly enabled it.
    status: settings.autoConfirm ? "CONFIRMED" : "PENDING",
    capacityPerSlot: settings.capacityPerSlot,
  };
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const reservation = await store.createWithCapacityCheck({
        ...base, reference: generateReference(input.date, opts.rand),
      });
      return { kind: "created", reservation, trackingToken };
    } catch (err) {
      if (err instanceof ReferenceCollision && attempt < 3) continue;
      if (!(err instanceof CapacityFull)) {
        const raced = await store.findByIdempotencyKey(input.idempotencyKey).catch(() => null);
        if (raced) {
          if (raced.idempotencyPayloadHash !== hash)
            throw new ReservationIdempotencyConflict("idempotency_conflict");
          const token = generateTrackingToken();
          await store.rotateTrackingToken(raced.id, hashToken(token));
          return { kind: "replayed", reservation: raced, trackingToken: token };
        }
      }
      throw err;
    }
  }
  throw new ReferenceCollision("reference_collision");
}
