import { z } from "zod";

// Shared admin form schemas — used by client RHF forms AND re-validated in
// every server action (client validation is UX, server is authority).
const str = (max = 200) => z.string().trim().max(max);
const optStr = (max = 500) => z.string().trim().max(max).optional().default("");
const money = z.coerce.number().min(0).max(1_000_000);
const sortOrder = z.coerce.number().int().min(-9999).max(9999).default(0);
const checkbox = z.boolean().default(false);
const urlOrPath = z.string().trim().max(1000).refine(
  (v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v),
  "Use an https:// URL or a /path",
);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  password: z.string().min(1, "Enter your password").max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const categorySchema = z.object({
  name: str(120).min(2, "Name is required"),
  slug: str(80).optional().default(""),
  description: optStr(500),
  imageUrl: urlOrPath.optional().default(""),
  sortOrder, isActive: checkbox,
});
export const menuItemSchema = z.object({
  name: str(160).min(2, "Name is required"),
  slug: str(80).optional().default(""),
  categoryId: str(60).min(1, "Choose a category"),
  price: money,
  shortDescription: optStr(300),
  description: optStr(3000),
  ingredients: optStr(2000),
  dietary: optStr(500),
  allergens: optStr(500),
  preparationInfo: optStr(200),
  imageUrl: urlOrPath.optional().default(""),
  imageAlt: optStr(200),
  isAvailable: checkbox, isFeatured: checkbox, isArchived: checkbox,
  sortOrder,
});
export const variantSchema = z.object({
  menuItemId: str(60).min(1),
  name: str(120).min(1, "Variant name is required"),
  priceDelta: z.coerce.number().min(-100_000).max(1_000_000),
  isDefault: checkbox, sortOrder,
});
export const addOnSchema = z.object({
  name: str(120).min(1, "Add-on name is required"),
  price: money, isActive: checkbox,
  menuItemIds: z.array(z.string().max(60)).max(200).default([]),
});
export const gallerySchema = z.object({
  url: urlOrPath.refine((v) => v !== "", "Image URL is required"),
  alt: optStr(200), caption: optStr(300),
  category: z.enum(["FOOD", "INTERIOR", "KITCHEN", "EVENTS", "DINING"]),
  sortOrder, isActive: checkbox,
});
export const couponSchema = z.object({
  code: str(40).min(3).transform((s) => s.toUpperCase()),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.coerce.number().positive().max(1_000_000),
  minSubtotal: z.coerce.number().min(0).max(1_000_000).optional(),
  maxDiscount: z.coerce.number().min(0).max(1_000_000).optional(),
  maxRedemptions: z.coerce.number().int().min(1).max(1_000_000).optional(),
  startsAt: optStr(40), endsAt: optStr(40),
  isActive: checkbox,
}).refine((c) => c.type !== "PERCENT" || c.value <= 100, {
  message: "Percent discount cannot exceed 100", path: ["value"],
});
export const tableSchema = z.object({
  label: str(40).min(1, "Label is required"),
  capacity: z.coerce.number().int().min(1).max(100),
  isActive: checkbox,
});
export const hoursSchema = z.object({
  dayOfWeek: z.coerce.number().int().min(0).max(6),
  opensAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")),
  closesAt: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).or(z.literal("")),
  isClosed: checkbox,
}).refine((h) => h.isClosed || (h.opensAt !== "" && h.closesAt !== "" && h.opensAt < h.closesAt), {
  message: "Opening time must be before closing time (or mark closed)", path: ["closesAt"],
});
export const userCreateSchema = z.object({
  name: str(120).min(2, "Name is required"),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: optStr(30),
  role: z.enum(["ADMIN", "STAFF", "CUSTOMER"]),
  password: z.string().min(10, "Temporary password must be at least 10 characters").max(200),
});
export const userUpdateSchema = z.object({
  name: str(120).min(2),
  phone: optStr(30),
  role: z.enum(["ADMIN", "STAFF", "CUSTOMER"]),
  isActive: checkbox,
  password: z.string().max(200).optional().default("")
    .refine((p) => p === "" || p.length >= 10, "New password must be at least 10 characters"),
});
export const settingsSchema = z.object({
  // profile / content (placeholders until real info supplied)
  restaurant_name: str(120).min(1), address: optStr(300), phone: optStr(60),
  email: optStr(120), opening_hours: optStr(200),
  hero_headline: optStr(200), hero_subtext: optStr(500),
  about_story: optStr(5000), footer_text: optStr(500),
  social_links: optStr(2000), // JSON array of {label,url}
  map_embed_url: urlOrPath.optional().default(""),
  currency: z.literal("BDT").default("BDT"),
  // ordering
  delivery_fee: money, minimum_order: money,
  cod_enabled: checkbox, pickup_enabled: checkbox, delivery_enabled: checkbox,
  ordering_is_sample: checkbox, menu_is_sample: checkbox,
  // reservations
  reservation_slot_interval: z.coerce.number().int().min(5).max(240),
  reservation_seating_duration: z.coerce.number().int().min(30).max(600),
  reservation_lead_time: z.coerce.number().int().min(0).max(10080),
  reservation_advance_days: z.coerce.number().int().min(1).max(365),
  reservation_max_guests_online: z.coerce.number().int().min(1).max(200),
  reservation_capacity_per_slot: z.coerce.number().int().min(1).max(1000),
  auto_confirm_reservations: checkbox,
  reservations_is_sample: checkbox,
});
export const reservationEditSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  guests: z.coerce.number().int().min(1).max(200),
  occasion: optStr(80), specialRequests: optStr(1000),
  tableId: optStr(60),
});
