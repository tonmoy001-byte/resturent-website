import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { sendReservationNotice } from "@/lib/notifications";
import { getReservationSettings, prismaReservationStore } from "@/lib/reservations/repository";
import {
  CapacityFull, ReservationIdempotencyConflict, SlotInvalid, placeReservation,
} from "@/lib/reservations/service";
import { reservationSchema } from "@/lib/reservations/validation";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function POST(req: Request) {
  if (rateLimited(`resv-ip:${clientIp(req)}`, 10))
    return json({ error: "Too many reservation attempts. Please wait a moment.", code: "rate_limited" }, 429);
  let body: unknown;
  try { body = await req.json(); } catch {
    return json({ error: "Invalid request.", code: "invalid" }, 400);
  }
  const parsed = reservationSchema.safeParse(body);
  if (!parsed.success)
    return json({
      error: "Please check the highlighted fields.", code: "validation",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    }, 400);
  const input = parsed.data;
  if (input.website) return json({ error: "Invalid request.", code: "invalid" }, 400); // honeypot
  const phone = normalizeBdPhone(input.customerPhone)!;
  if (rateLimited(`resv-phone:${phone}`, 5))
    return json({ error: "Too many reservation attempts for this number. Please wait.", code: "rate_limited" }, 429);

  // Never fake success: without a database the request cannot be saved.
  if (!isDatabaseConfigured())
    return json({
      error: "Online reservations are not connected yet. Your request was NOT saved — please try again later or contact the restaurant.",
      code: "not_configured",
    }, 503);

  try {
    const settings = await getReservationSettings();
    const result = await placeReservation(prismaReservationStore, input, settings);
    const trackingUrl = `/reservations/${result.reservation.id}?token=${result.trackingToken}`;
    void sendReservationNotice({
      to: input.customerEmail || null,
      reference: result.reservation.reference,
      status: result.reservation.status,
      date: input.date, time: input.time, guests: input.guests,
      trackingUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}${trackingUrl}`,
    });
    return json({
      id: result.reservation.id, reference: result.reservation.reference,
      status: result.reservation.status, trackingUrl,
      replayed: result.kind === "replayed",
      message: result.reservation.status === "CONFIRMED"
        ? "Your table is confirmed."
        : "Request received. It is pending review — not confirmed yet.",
    }, result.kind === "created" ? 201 : 200);
  } catch (err) {
    if (err instanceof CapacityFull)
      return json({ error: "That time just filled up. Please choose another time.", code: "capacity_full" }, 409);
    if (err instanceof SlotInvalid)
      return json({ error: err.message, code: err.code }, 400);
    if (err instanceof ReservationIdempotencyConflict)
      return json({ error: "This request was already submitted with different details. Please refresh and try again.", code: "idempotency_conflict" }, 409);
    console.error("[reservations] create failed:", err instanceof Error ? err.message : err);
    return json({ error: "We could not save your reservation request. Please try again.", code: "reservation_failed" }, 500);
  }
}
