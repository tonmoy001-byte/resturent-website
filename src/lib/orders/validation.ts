import { z } from "zod";

/** Normalize BD mobile to +8801XXXXXXXXX; returns null when invalid. */
export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  const m = digits.match(/^(?:\+?880|0)(1[3-9]\d{8})$/);
  return m ? `+880${m[1]}` : null;
}

export const orderLineSchema = z.object({
  slug: z.string().min(1).max(120),
  variantId: z.string().max(120).nullable().optional(),
  addOnIds: z.array(z.string().max(120)).max(12).default([]),
  quantity: z.number().int().min(1).max(20),
  // Client prices may be present in old payloads; they are stripped/ignored.
}).strip();

export const checkoutSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name").max(80),
  customerPhone: z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number"),
  customerEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(254)]).optional(),
  fulfillment: z.enum(["delivery", "pickup"]),
  address: z.string().trim().max(300).optional().default(""),
  area: z.string().trim().max(80).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  instructions: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(300).optional().default(""),
  paymentMethod: z.enum(["cod", "bkash", "sslcommerz"]),
  couponCode: z.string().trim().max(40).optional().default(""),
  lines: z.array(orderLineSchema).min(1).max(40),
  idempotencyKey: z.string().uuid(),
  // Honeypot: real customers never fill this.
  website: z.string().max(200).optional().default(""),
}).superRefine((v, ctx) => {
  if (v.fulfillment === "delivery") {
    if (v.address.trim().length < 10)
      ctx.addIssue({ code: "custom", path: ["address"], message: "Please enter your full delivery address" });
    if (!v.area.trim())
      ctx.addIssue({ code: "custom", path: ["area"], message: "Please enter your area" });
    if (!v.city.trim())
      ctx.addIssue({ code: "custom", path: ["city"], message: "Please enter your city" });
  }
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export const trackSchema = z.object({
  orderNumber: z.string().trim().min(4).max(40),
  phone: z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number"),
  website: z.string().max(200).optional().default(""),
});
