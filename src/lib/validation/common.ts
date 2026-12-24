import { z } from "zod";
export const bdPhone = z.string().trim().regex(/^(?:\+?880|0)1[3-9]\d{8}$/, "Enter a valid Bangladeshi mobile number");
export const email = z.string().trim().email().max(254);
export const moneyBdt = z.number().nonnegative().max(1_000_000);
