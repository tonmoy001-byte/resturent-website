import "server-only";

// Env-gated notifications (Resend). No-op + log when unconfigured;
// never blocks or fails an order.
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendOrderConfirmation(input: {
  to: string | null; orderNumber: string; totalBdt: number; trackingUrl: string;
}): Promise<{ sent: boolean; reason?: string }> {
  if (!input.to) return { sent: false, reason: "no_email" };
  if (!emailConfigured()) {
    console.info(`[notifications] email not configured; order ${input.orderNumber} confirmation skipped`);
    return { sent: false, reason: "not_configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [input.to],
        subject: `Food Park order ${input.orderNumber} received`,
        text: `Thank you. Your order ${input.orderNumber} (৳${input.totalBdt}) has been received and is pending confirmation.\nTrack it: ${input.trackingUrl}`,
      }),
    });
    if (!res.ok) {
      console.error("[notifications] Resend failed:", res.status);
      return { sent: false, reason: "provider_error" };
    }
    return { sent: true };
  } catch (err) {
    console.error("[notifications] send failed:", err instanceof Error ? err.message : err);
    return { sent: false, reason: "provider_error" };
  }
}

// SMS interface placeholder: no BD SMS gateway configured yet.
export async function sendOrderSms(): Promise<{ sent: false; reason: string }> {
  return { sent: false, reason: "sms_not_configured" };
}

async function sendEmail(to: string, subject: string, text: string) {
  if (!emailConfigured()) return { sent: false, reason: "not_configured" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
    });
    if (!res.ok) return { sent: false, reason: "provider_error" };
    return { sent: true };
  } catch {
    return { sent: false, reason: "provider_error" };
  }
}

/** Reservation request email. Wording never claims confirmation when pending. */
export async function sendReservationNotice(input: {
  to: string | null; reference: string; status: string;
  date: string; time: string; guests: number; trackingUrl: string;
}): Promise<{ sent: boolean; reason?: string }> {
  if (!input.to) return { sent: false, reason: "no_email" };
  const confirmed = input.status === "CONFIRMED";
  const result = await sendEmail(
    input.to,
    confirmed
      ? `Food Park reservation ${input.reference} confirmed`
      : `Food Park reservation request ${input.reference} received`,
    confirmed
      ? `Your table for ${input.guests} on ${input.date} at ${input.time} (Asia/Dhaka) is confirmed.\nDetails: ${input.trackingUrl}`
      : `We received your reservation request for ${input.guests} on ${input.date} at ${input.time} (Asia/Dhaka). It is pending review and NOT confirmed yet — the restaurant will confirm shortly.\nDetails: ${input.trackingUrl}`,
  );
  if (!result.sent) console.info(`[notifications] reservation ${input.reference} email skipped: ${result.reason}`);
  return result;
}

export async function sendContactMessageEmail(input: {
  name: string; email: string; phone: string | null; subject: string; message: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const to = process.env.CONTACT_EMAIL;
  if (!to || !emailConfigured()) return { sent: false, reason: "not_configured" };
  return sendEmail(to, `[Food Park contact] ${input.subject}`,
    `From: ${input.name} <${input.email}>${input.phone ? ` · ${input.phone}` : ""}\n\n${input.message}`);
}
