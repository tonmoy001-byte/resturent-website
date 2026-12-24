import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { sendContactMessageEmail } from "@/lib/notifications";
import { contactSchema } from "@/lib/reservations/validation";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function POST(req: Request) {
  if (rateLimited(`contact-ip:${clientIp(req)}`, 5))
    return json({ error: "Too many messages. Please wait a moment.", code: "rate_limited" }, 429);
  let body: unknown;
  try { body = await req.json(); } catch {
    return json({ error: "Invalid request.", code: "invalid" }, 400);
  }
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success)
    return json({
      error: "Please check the highlighted fields.", code: "validation",
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    }, 400);
  const input = parsed.data;
  if (input.website) return json({ error: "Invalid request.", code: "invalid" }, 400); // honeypot
  const phone = input.phone ? normalizeBdPhone(input.phone) : null;

  // Honest failure: nowhere to deliver/store the message yet.
  if (!isDatabaseConfigured()) {
    const emailed = await sendContactMessageEmail({
      name: input.name, email: input.email, phone,
      subject: input.subject, message: input.message,
    });
    if (emailed.sent) return json({ message: "Thank you — your message has been sent." }, 201);
    return json({
      error: "The contact form is not connected yet. Your message was NOT sent — please try again later.",
      code: "not_configured",
    }, 503);
  }
  try {
    await getDb().contactMessage.create({
      data: { name: input.name, email: input.email, phone, subject: input.subject, message: input.message },
    });
  } catch (err) {
    console.error("[contact] save failed:", err instanceof Error ? err.message : err);
    return json({ error: "We could not send your message. Please try again.", code: "contact_failed" }, 500);
  }
  void sendContactMessageEmail({
    name: input.name, email: input.email, phone,
    subject: input.subject, message: input.message,
  });
  return json({ message: "Thank you — your message has been received." }, 201);
}
