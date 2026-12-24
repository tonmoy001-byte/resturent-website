import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { getReservationByReferenceAndPhone } from "@/lib/reservations/repository";
import { reservationLookupSchema } from "@/lib/reservations/validation";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const generic = () => json(
  { error: "We could not find a reservation with those details.", code: "not_found" }, 404);

export async function POST(req: Request) {
  if (rateLimited(`resv-lookup:${clientIp(req)}`, 15))
    return json({ error: "Too many lookups. Please wait a moment.", code: "rate_limited" }, 429);
  let body: unknown;
  try { body = await req.json(); } catch { return generic(); }
  const parsed = reservationLookupSchema.safeParse(body);
  if (!parsed.success || parsed.data.website) return generic();
  if (!isDatabaseConfigured())
    return json({ error: "Reservation lookup is not connected yet.", code: "not_configured" }, 503);
  const reservation = await getReservationByReferenceAndPhone(
    parsed.data.reference, normalizeBdPhone(parsed.data.phone)!);
  if (!reservation) return generic();
  return json({ reservation });
}
