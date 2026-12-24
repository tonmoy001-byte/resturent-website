import { NextResponse } from "next/server";
import { getPaymentAdapter, type OnlineProvider } from "@/lib/payments";

// Provider webhook/IPN skeleton. Fails closed: without a configured
// provider + valid signature nothing is marked paid. Live callback
// handling (amount/order match, idempotent PAID transition, audit log)
// is completed during merchant onboarding with sandbox verification.
export async function POST(req: Request, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  if (provider !== "bkash" && provider !== "sslcommerz")
    return NextResponse.json({ error: "Unknown provider." }, { status: 404 });
  const adapter = getPaymentAdapter(provider as OnlineProvider);
  const rawBody = await req.text();
  const signature = req.headers.get("x-signature") ?? req.headers.get("x-provider-signature");
  if (!adapter.configured || !adapter.verifyWebhook(rawBody, signature))
    return NextResponse.json({ error: "Webhook verification failed." }, { status: 401 });
  // Verified signature but provider payload mapping is not yet onboarded:
  // acknowledge without changing payment state (never fake PAID).
  console.info(`[payments] verified ${provider} webhook received; awaiting provider onboarding mapping`);
  return NextResponse.json({ received: true, processed: false });
}
