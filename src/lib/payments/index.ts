import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Credential-gated BD payment adapters. Unconfigured providers fail closed:
// orders are never marked paid without a verified provider callback.
export type OnlineProvider = "bkash" | "sslcommerz";

export const bkashConfigured = () => Boolean(
  process.env.BKASH_APP_KEY && process.env.BKASH_APP_SECRET
  && process.env.BKASH_USERNAME && process.env.BKASH_PASSWORD);
export const sslcommerzConfigured = () => Boolean(
  process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
export const providerConfigured = (p: OnlineProvider) =>
  p === "bkash" ? bkashConfigured() : sslcommerzConfigured();

export interface PaymentAdapter {
  id: OnlineProvider;
  configured: boolean;
  /** Create a provider payment session; only called when configured. */
  createSession(input: { orderNumber: string; amountBdt: number; callbackUrl: string }):
    Promise<{ redirectUrl: string; providerRef: string }>;
  /** Verify webhook/IPN signature. Must fail closed. */
  verifyWebhook(rawBody: string, signature: string | null): boolean;
}

function notConfigured(id: OnlineProvider): PaymentAdapter {
  return {
    id, configured: false,
    async createSession() { throw new Error("payment_not_configured"); },
    verifyWebhook() { return false; },
  };
}

function hmacVerify(secret: string | undefined, rawBody: string, signature: string | null): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected); const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

// NOTE: live bKash Tokenized Checkout / SSLCommerz session creation needs
// merchant credentials + provider onboarding; the HTTP calls are wired
// behind `configured` and intentionally throw until credentials + sandbox
// verification are supplied by the restaurant. Webhook verification fails
// closed without the provider secret.
export function getPaymentAdapter(id: OnlineProvider): PaymentAdapter {
  if (!providerConfigured(id)) return notConfigured(id);
  return {
    id, configured: true,
    async createSession() {
      throw new Error("payment_provider_not_verified");
    },
    verifyWebhook(rawBody, signature) {
      return hmacVerify(
        id === "bkash" ? process.env.BKASH_APP_SECRET : process.env.SSLCOMMERZ_STORE_PASSWORD,
        rawBody, signature);
    },
  };
}
