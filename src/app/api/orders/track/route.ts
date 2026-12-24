import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getOrderByNumberAndPhone } from "@/lib/orders/repository";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { normalizeBdPhone, trackSchema } from "@/lib/orders/validation";

export async function POST(req: Request) {
  if (rateLimited(`track:${clientIp(req)}`, 15))
    return NextResponse.json({ error: "Too many attempts. Please wait a moment." }, { status: 429 });
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = trackSchema.safeParse(body);
  if (!parsed.success || parsed.data.website)
    return NextResponse.json({ error: "Enter your order number and the phone number used for the order." }, { status: 400 });
  if (!isDatabaseConfigured())
    return NextResponse.json({ error: "Order tracking is not connected yet." }, { status: 503 });

  const order = await getOrderByNumberAndPhone(
    parsed.data.orderNumber, normalizeBdPhone(parsed.data.phone)!);
  // Generic response: never reveal whether the number or phone was wrong.
  if (!order)
    return NextResponse.json({ error: "We could not find an order with those details." }, { status: 404 });
  return NextResponse.json({ order });
}
