import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { newsletterSchema } from "@/lib/reservations/validation";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function POST(req: Request) {
  if (rateLimited(`newsletter-ip:${clientIp(req)}`, 10))
    return json({ error: "Too many attempts. Please wait a moment.", code: "rate_limited" }, 429);
  let body: unknown;
  try { body = await req.json(); } catch {
    return json({ error: "Invalid request.", code: "invalid" }, 400);
  }
  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success)
    return json({ error: "Please enter a valid email.", code: "validation" }, 400);
  if (parsed.data.website) return json({ error: "Invalid request.", code: "invalid" }, 400);
  if (!isDatabaseConfigured())
    return json({
      error: "The newsletter is not connected yet. You were NOT subscribed.",
      code: "not_configured",
    }, 503);
  const email = parsed.data.email.toLowerCase();
  await getDb().newsletterSubscriber.upsert({
    where: { email }, update: { isActive: true }, create: { email },
  });
  return json({ message: "Thank you — you are subscribed." }, 201);
}
