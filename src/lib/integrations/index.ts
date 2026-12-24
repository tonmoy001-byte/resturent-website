import "server-only";
// Credential-gated integration interfaces. Nothing here fakes success:
// unconfigured providers report `configured: false` and callers must
// surface that honestly (COD remains the Phase 5 default).
export const cloudinaryConfigured = () => Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
export const bkashConfigured = () => Boolean(process.env.BKASH_APP_KEY && process.env.BKASH_APP_SECRET && process.env.BKASH_USERNAME && process.env.BKASH_PASSWORD);
export const sslcommerzConfigured = () => Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);

export interface PaymentProvider {
  id: "cod" | "bkash" | "sslcommerz";
  configured: boolean;
  // Phase 5: createPayment + verifyCallback (signature + idempotency).
}
export const paymentProviders = (): PaymentProvider[] => [
  { id: "cod", configured: true },
  { id: "bkash", configured: bkashConfigured() },
  { id: "sslcommerz", configured: sslcommerzConfigured() },
];
