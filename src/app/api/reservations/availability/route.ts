import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { computeAvailability, dhakaToday, isValidDateStr } from "@/lib/reservations/availability";
import { existingForDate, getReservationSettings } from "@/lib/reservations/repository";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";

export async function GET(req: Request) {
  if (rateLimited(`resv-avail:${clientIp(req)}`, 60))
    return NextResponse.json({ error: "Too many requests. Please wait a moment.", code: "rate_limited" }, { status: 429 });
  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? dhakaToday();
  const guests = Math.min(50, Math.max(1, Number(url.searchParams.get("guests")) || 2));
  if (!isValidDateStr(date))
    return NextResponse.json({ error: "Please choose a valid date.", code: "invalid_date" }, { status: 400 });
  const settings = await getReservationSettings();
  let existing: Awaited<ReturnType<typeof existingForDate>> = [];
  if (isDatabaseConfigured()) {
    try { existing = await existingForDate(date); }
    catch (err) {
      console.error("[reservations] availability lookup failed:", err instanceof Error ? err.message : err);
      return NextResponse.json({ error: "Availability is temporarily unavailable. Please try again.", code: "unavailable" }, { status: 503 });
    }
  }
  const day = computeAvailability(settings, date, guests, existing);
  return NextResponse.json({
    ...day, guests,
    bookingEnabled: isDatabaseConfigured(),
    notice: settings.isSample
      ? "Sample hours and capacity — to be confirmed by the restaurant."
      : null,
  });
}
