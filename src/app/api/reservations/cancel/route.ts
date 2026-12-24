import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { hashToken, timingSafeEqualHex } from "@/lib/orders/service";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { cancelReservation, getReservationById } from "@/lib/reservations/repository";
import { reservationCancelSchema } from "@/lib/reservations/validation";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const generic = () => json(
  { error: "We could not find a reservation with those details.", code: "not_found" }, 404);

export async function POST(req: Request) {
  if (rateLimited(`resv-cancel:${clientIp(req)}`, 15))
    return json({ error: "Too many attempts. Please wait a moment.", code: "rate_limited" }, 429);
  let body: unknown;
  try { body = await req.json(); } catch { return generic(); }
  const parsed = reservationCancelSchema.safeParse(body);
  if (!parsed.success) return generic();
  if (!isDatabaseConfigured())
    return json({ error: "Reservations are not connected yet.", code: "not_configured" }, 503);
  const row = await getReservationById(parsed.data.id);
  if (!row) return generic();
  const tokenOk = Boolean(parsed.data.token && row.trackingTokenHash &&
    timingSafeEqualHex(hashToken(parsed.data.token), row.trackingTokenHash));
  const phoneOk = normalizeBdPhone(parsed.data.phone) === row.customerPhone;
  if (!tokenOk && !phoneOk) return generic();
  const result = await cancelReservation(parsed.data.id);
  if (result !== "cancelled")
    return json({ error: "This reservation can no longer be cancelled online. Please contact the restaurant.", code: "not_cancellable" }, 409);
  const updated = await getReservationById(parsed.data.id);
  return json({ reservation: updated, message: "Your reservation has been cancelled." });
}
