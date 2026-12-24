// Pure admin business logic (unit-tested): revenue definitions, Dhaka day
// boundaries, payment rules, user-management guards, slug/pagination helpers.
import { dhakaToUtc, dhakaToday, addDays } from "@/lib/reservations/availability";
import type { OrderStatus } from "@/lib/orders/service";

/** UTC [start,end) bounds of "today" in Asia/Dhaka. */
export function dhakaDayBounds(now = new Date()): { start: Date; end: Date; dateStr: string } {
  const dateStr = dhakaToday(now);
  return { start: dhakaToUtc(dateStr, "00:00"), end: dhakaToUtc(addDays(dateStr, 1), "00:00"), dateStr };
}

export interface RevenueOrder {
  status: string;
  totalPaisa: number;
  paymentStatus: string | null; // latest payment
}
export interface RevenueSummary {
  grossPaisa: number;    // all non-cancelled order totals
  paidPaisa: number;     // payment PAID (money actually received)
  refundedPaisa: number; // payment REFUNDED / PARTIALLY_REFUNDED totals
  pendingPaisa: number;  // non-cancelled, not yet paid (UNPAID/PENDING/FAILED/none)
}
/**
 * Revenue definitions (documented in docs/phase-7-admin.md):
 * - gross: sum of totals for orders not CANCELLED.
 * - paid: sum where latest payment status is PAID — the only "revenue earned".
 * - refunded: sum where latest payment is REFUNDED/PARTIALLY_REFUNDED
 *   (full order total; partial amounts are not split in this schema yet).
 * - pending: gross − paid − refunded (money still to collect, incl. COD).
 */
export function summarizeRevenue(orders: RevenueOrder[]): RevenueSummary {
  let gross = 0, paid = 0, refunded = 0;
  for (const o of orders) {
    if (o.status === "CANCELLED") continue;
    gross += o.totalPaisa;
    if (o.paymentStatus === "PAID") paid += o.totalPaisa;
    else if (o.paymentStatus === "REFUNDED" || o.paymentStatus === "PARTIALLY_REFUNDED") refunded += o.totalPaisa;
  }
  return { grossPaisa: gross, paidPaisa: paid, refundedPaisa: refunded, pendingPaisa: gross - paid - refunded };
}

export type PaymentStatus = "UNPAID" | "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "PARTIALLY_REFUNDED";
/**
 * Manual payment-status rules for admin:
 * - COD: UNPAID → PAID (cash collected, typically on completion) or FAILED.
 * - Online: PENDING → PAID only via verified provider webhook, never manual;
 *   manual FAILED allowed. PAID → REFUNDED/PARTIALLY_REFUNDED records a refund.
 * - Terminal: REFUNDED. Nothing moves out of REFUNDED manually.
 */
export function canSetPaymentStatus(
  method: string, from: PaymentStatus, to: PaymentStatus,
): { ok: boolean; reason?: string } {
  if (from === to) return { ok: false, reason: "Payment already has that status." };
  if (from === "REFUNDED") return { ok: false, reason: "Refunded payments cannot change status." };
  if (to === "PAID" && method !== "COD")
    return { ok: false, reason: "Online payments are marked paid only by verified provider webhook." };
  const allowed: Record<PaymentStatus, PaymentStatus[]> = {
    UNPAID: ["PAID", "FAILED"],
    PENDING: ["FAILED"],
    PAID: ["REFUNDED", "PARTIALLY_REFUNDED"],
    FAILED: ["UNPAID"],
    REFUNDED: [],
    PARTIALLY_REFUNDED: ["REFUNDED"],
  };
  return allowed[from].includes(to)
    ? { ok: true }
    : { ok: false, reason: `Cannot move payment from ${from} to ${to}.` };
}

/** Completing a COD order collects cash: auto-mark PAID unless already settled. */
export const shouldAutoMarkCodPaid = (method: string | null, paymentStatus: string | null, nextOrderStatus: OrderStatus) =>
  method === "COD" && paymentStatus === "UNPAID" && nextOrderStatus === "COMPLETED";

export interface UserGuardInput {
  actorId: string;
  targetId: string;
  targetRole: string;
  targetIsActive: boolean;
  activeAdminCount: number;
  action: "deactivate" | "demote" | "delete";
}
/** Prevent self-lockout and removing the last active admin. */
export function userManagementGuard(input: UserGuardInput): { ok: boolean; reason?: string } {
  if (input.actorId === input.targetId)
    return { ok: false, reason: "You cannot deactivate, demote or delete your own account." };
  const removesAdmin = input.targetRole === "ADMIN" && input.targetIsActive;
  if (removesAdmin && input.activeAdminCount <= 1)
    return { ok: false, reason: "This is the last active admin — promote another admin first." };
  return { ok: true };
}

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "item";

export function pageParams(search: { page?: string; pageSize?: string }, defaultSize = 20) {
  const page = Math.max(1, Math.floor(Number(search.page)) || 1);
  const pageSize = Math.min(100, Math.max(5, Math.floor(Number(search.pageSize)) || defaultSize));
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
export const totalPages = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize));

/** Comma/newline list field (ingredients, dietary, allergens) → clean array. */
export const parseList = (s: string) =>
  [...new Set(s.split(/[\n,]/).map((x) => x.trim()).filter(Boolean))].slice(0, 50);
