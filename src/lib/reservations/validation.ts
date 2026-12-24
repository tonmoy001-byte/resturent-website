import { z } from "zod";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { isValidDateStr, isValidTimeStr } from "./availability";

export const OCCASIONS = ["", "Birthday", "Anniversary", "Family gathering", "Business meal", "Date night", "Celebration", "Other"] as const;

export const reservationSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name").max(80),
  customerPhone: z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number"),
  customerEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(254)]).optional(),
  date: z.string().refine(isValidDateStr, "Please choose a valid date"),
  time: z.string().refine(isValidTimeStr, "Please choose a time"),
  guests: z.number().int().min(1).max(50),
  occasion: z.enum(OCCASIONS).optional().default(""),
  specialRequests: z.string().trim().max(500).optional().default(""),
  idempotencyKey: z.string().uuid(),
  website: z.string().max(200).optional().default(""), // honeypot
}).strip();
export type ReservationInput = z.infer<typeof reservationSchema>;

export const reservationLookupSchema = z.object({
  reference: z.string().trim().min(4).max(40),
  phone: z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number"),
  website: z.string().max(200).optional().default(""),
});

export const reservationCancelSchema = z.object({
  id: z.string().min(1).max(60),
  token: z.string().max(200).optional().default(""),
  phone: z.string().max(30).optional().default(""),
}).refine((v) => Boolean(v.token) || normalizeBdPhone(v.phone) !== null,
  { message: "A tracking token or phone number is required." });

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80),
  email: z.string().trim().email("Enter a valid email").max(254),
  phone: z.union([z.literal(""), z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number")]).optional(),
  subject: z.string().trim().min(3, "Please add a subject").max(120),
  message: z.string().trim().min(10, "Please write a little more").max(2000),
  website: z.string().max(200).optional().default(""),
}).strip();
export type ContactInput = z.infer<typeof contactSchema>;

export const newsletterSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(254),
  website: z.string().max(200).optional().default(""),
});
