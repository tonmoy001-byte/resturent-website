// Pure reservation availability logic. All restaurant wall-clock times are
// Asia/Dhaka (UTC+6, no DST); storage/comparison instants are UTC Dates.
export interface DayHours { dayOfWeek: number; opensAt: string | null; closesAt: string | null; isClosed: boolean }
export interface ReservationSettings {
  hours: DayHours[];
  slotIntervalMinutes: number;
  seatingDurationMinutes: number;
  leadTimeMinutes: number;
  advanceWindowDays: number;
  maxGuestsOnline: number;
  capacityPerSlot: number; // total covers held across overlapping seatings
  autoConfirm: boolean;    // default OFF: requests stay PENDING for review
  isSample: boolean;
  source: "database" | "sample";
}

// SAMPLE hours/capacity — labelled in the UI; replace with restaurant-
// confirmed values in admin (Phase 7). Auto-confirm is OFF.
export const SAMPLE_RESERVATION_SETTINGS: ReservationSettings = {
  hours: [
    { dayOfWeek: 0, opensAt: "12:00", closesAt: "22:30", isClosed: false },
    { dayOfWeek: 1, opensAt: "12:00", closesAt: "22:30", isClosed: false },
    { dayOfWeek: 2, opensAt: "12:00", closesAt: "22:30", isClosed: false },
    { dayOfWeek: 3, opensAt: "12:00", closesAt: "22:30", isClosed: false },
    { dayOfWeek: 4, opensAt: "12:00", closesAt: "22:30", isClosed: false },
    { dayOfWeek: 5, opensAt: "13:00", closesAt: "23:00", isClosed: false },
    { dayOfWeek: 6, opensAt: "12:00", closesAt: "23:00", isClosed: false },
  ],
  slotIntervalMinutes: 30,
  seatingDurationMinutes: 120,
  leadTimeMinutes: 120,
  advanceWindowDays: 30,
  maxGuestsOnline: 12,
  capacityPerSlot: 40,
  autoConfirm: false,
  isSample: true,
  source: "sample",
};
export const SAMPLE_TABLES = [
  { label: "SAMPLE-T1", capacity: 2 }, { label: "SAMPLE-T2", capacity: 2 },
  { label: "SAMPLE-T3", capacity: 4 }, { label: "SAMPLE-T4", capacity: 4 },
  { label: "SAMPLE-T5", capacity: 4 }, { label: "SAMPLE-T6", capacity: 6 },
  { label: "SAMPLE-T7", capacity: 6 }, { label: "SAMPLE-T8", capacity: 8 },
  { label: "SAMPLE-T9", capacity: 4 },
]; // sums to the 40-cover sample capacity

export const HOLDING_STATUSES = ["PENDING", "CONFIRMED", "SEATED"] as const;
export interface ExistingReservation {
  startsAt: Date; endsAt: Date; guests: number; status: string;
}

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
export const isValidDateStr = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
export const isValidTimeStr = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
/** Weekday (0 Sun..6 Sat) of a Dhaka calendar date. */
export const dayOfWeekFor = (dateStr: string) => new Date(`${dateStr}T12:00:00Z`).getUTCDay();
/** Dhaka wall-clock date+time -> UTC instant. */
export function dhakaToUtc(dateStr: string, timeStr: string): Date {
  return new Date(new Date(`${dateStr}T${timeStr}:00Z`).getTime() - DHAKA_OFFSET_MS);
}
/** Today's calendar date in Asia/Dhaka for a given instant. */
export function dhakaToday(now = new Date()): string {
  return new Date(now.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}
export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTimeStr = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const formatTimeLabel = (t: string) => {
  const m = toMinutes(t); const h24 = Math.floor(m / 60);
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m % 60).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`;
};

export interface Slot {
  time: string; label: string; startsAt: string; endsAt: string;
  remaining: number; available: boolean;
  reason: "full" | "too_soon" | null;
}
export interface DayAvailability {
  date: string; closed: boolean; reason: string | null;
  isSample: boolean; source: "database" | "sample";
  maxGuestsOnline: number; autoConfirm: boolean; slots: Slot[];
}

/** Covers already held by reservations overlapping [start, end). */
export function heldCovers(existing: ExistingReservation[], start: Date, end: Date): number {
  return existing
    .filter((r) => (HOLDING_STATUSES as readonly string[]).includes(r.status))
    .filter((r) => r.startsAt < end && r.endsAt > start)
    .reduce((sum, r) => sum + r.guests, 0);
}

export function computeAvailability(
  settings: ReservationSettings, dateStr: string, guests: number,
  existing: ExistingReservation[] = [], now = new Date(),
): DayAvailability {
  const base = {
    date: dateStr, isSample: settings.isSample, source: settings.source,
    maxGuestsOnline: settings.maxGuestsOnline, autoConfirm: settings.autoConfirm,
  };
  if (!isValidDateStr(dateStr))
    return { ...base, closed: true, reason: "Please choose a valid date.", slots: [] };
  const today = dhakaToday(now);
  if (dateStr < today)
    return { ...base, closed: true, reason: "That date has passed. Please choose an upcoming date.", slots: [] };
  if (dateStr > addDays(today, settings.advanceWindowDays))
    return { ...base, closed: true, reason: `Reservations open ${settings.advanceWindowDays} days ahead. Please choose an earlier date.`, slots: [] };
  const hours = settings.hours.find((h) => h.dayOfWeek === dayOfWeekFor(dateStr));
  if (!hours || hours.isClosed || !hours.opensAt || !hours.closesAt)
    return { ...base, closed: true, reason: "The restaurant is closed that day (sample hours).", slots: [] };

  const open = toMinutes(hours.opensAt), close = toMinutes(hours.closesAt);
  const slots: Slot[] = [];
  // Last seating starts at least 60 minutes before close.
  for (let m = open; m + 60 <= close; m += settings.slotIntervalMinutes) {
    const time = toTimeStr(m);
    const startsAt = dhakaToUtc(dateStr, time);
    const endsAt = new Date(startsAt.getTime() + settings.seatingDurationMinutes * 60_000);
    const remaining = Math.max(0, settings.capacityPerSlot - heldCovers(existing, startsAt, endsAt));
    const tooSoon = startsAt.getTime() < now.getTime() + settings.leadTimeMinutes * 60_000;
    const full = remaining < guests;
    slots.push({
      time, label: formatTimeLabel(time),
      startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(),
      remaining, available: !tooSoon && !full,
      reason: tooSoon ? "too_soon" : full ? "full" : null,
    });
  }
  return { ...base, closed: false, reason: null, slots };
}

export type SlotCheck =
  | { ok: true; startsAt: Date; endsAt: Date }
  | { ok: false; code: string; message: string };

/** Server-side slot validation (capacity itself is rechecked inside the DB tx). */
export function validateSlot(
  settings: ReservationSettings, dateStr: string, timeStr: string,
  guests: number, now = new Date(),
): SlotCheck {
  if (!Number.isInteger(guests) || guests < 1)
    return { ok: false, code: "guests_invalid", message: "Please choose at least 1 guest." };
  if (guests > settings.maxGuestsOnline)
    return { ok: false, code: "guests_too_many", message: `Online reservations take up to ${settings.maxGuestsOnline} guests. For larger parties, please contact the restaurant.` };
  if (!isValidTimeStr(timeStr))
    return { ok: false, code: "time_invalid", message: "Please choose a valid time." };
  const day = computeAvailability(settings, dateStr, guests, [], now);
  if (day.closed) return { ok: false, code: "closed", message: day.reason ?? "That date is unavailable." };
  const slot = day.slots.find((s) => s.time === timeStr);
  if (!slot) return { ok: false, code: "slot_unavailable", message: "That time is not a seating slot. Please pick from the available times." };
  if (slot.reason === "too_soon")
    return { ok: false, code: "too_soon", message: `Please book at least ${Math.round(settings.leadTimeMinutes / 60)} hours ahead.` };
  return { ok: true, startsAt: new Date(slot.startsAt), endsAt: new Date(slot.endsAt) };
}
