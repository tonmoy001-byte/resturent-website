"use client";
import { formatBDT } from "@/lib/menu/filters";
import { COUPON_MESSAGES, type ValidatedTotals } from "./use-validated-totals";

export function TotalsSummary({ totals, checking, estimate, fulfillment }: {
  totals: ValidatedTotals | null; checking: boolean; estimate: number; fulfillment: string;
}) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between py-2 ${strong ? "border-t border-charcoal/15 pt-4 text-lg" : "text-sm"}`}>
      <span className={strong ? "uppercase tracking-[.14em]" : "text-charcoal/65"}>{label}</span>
      <span className={strong ? "font-semibold" : ""}>{value}</span>
    </div>
  );
  if (!totals)
    return (
      <div>
        {row("Subtotal (estimate)", formatBDT(estimate))}
        <p className="py-2 text-xs leading-6 text-charcoal/55">
          {checking ? "Confirming prices on the server…" : "Server confirmation unavailable; final total is confirmed when you place the order."}
        </p>
      </div>
    );
  return (
    <div>
      {row("Subtotal", formatBDT(totals.subtotal))}
      {totals.discount > 0 && row(`Discount${totals.coupon?.code ? ` (${totals.coupon.code})` : ""}`, `−${formatBDT(totals.discount)}`)}
      {row(fulfillment === "delivery" ? "Delivery fee" : "Pickup", totals.deliveryFee ? formatBDT(totals.deliveryFee) : "Free")}
      {row("Total", formatBDT(totals.total), true)}
      {totals.settings.isSample && (
        <p className="pt-2 text-xs leading-6 text-charcoal/55">
          Delivery fee and minimum order are sample values until the restaurant confirms them.
        </p>
      )}
      {totals.belowMinimum && (
        <p role="alert" className="mt-3 border border-gold/60 bg-cream/70 px-4 py-3 text-sm">
          Minimum order is {formatBDT(totals.minimumOrder)}. Please add a little more.
        </p>
      )}
      {totals.coupon && !totals.coupon.ok && (
        <p role="alert" className="mt-3 border border-gold/60 bg-cream/70 px-4 py-3 text-sm">
          {COUPON_MESSAGES[totals.coupon.reason ?? ""] ?? "That coupon cannot be applied."}
        </p>
      )}
      {totals.coupon?.ok && (
        <p className="mt-3 text-sm text-olive">
          Coupon {totals.coupon.code} applied{totals.coupon.isSample ? " (sample coupon)" : ""}.
        </p>
      )}
      {!totals.allValid && (
        <p role="alert" className="mt-3 border border-gold/60 bg-cream/70 px-4 py-3 text-sm">
          Some items changed or became unavailable. Please review your cart.
        </p>
      )}
    </div>
  );
}
