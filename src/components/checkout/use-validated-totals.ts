"use client";
import { useEffect, useState } from "react";
import type { CartLine } from "@/lib/cart/cart";

export interface ValidatedTotals {
  source: string; allValid: boolean;
  subtotal: number; discount: number; deliveryFee: number; total: number;
  belowMinimum: boolean; minimumOrder: number; fulfillmentAllowed: boolean;
  settings: { codEnabled: boolean; pickupEnabled: boolean; deliveryEnabled: boolean; isSample: boolean };
  coupon: { ok: boolean; code?: string; isSample?: boolean; reason?: string } | null;
  lines: { slug: string; ok: boolean; reason?: string; name?: string }[];
}

/** Server-confirmed totals; revalidates whenever cart/fulfillment/coupon change. */
export function useValidatedTotals(lines: CartLine[], fulfillment: string, couponCode: string) {
  const sig = JSON.stringify([lines.map((l) => [l.key, l.quantity]), fulfillment, couponCode.trim().toUpperCase()]);
  const [result, setResult] = useState<{ sig: string; data: ValidatedTotals | null } | null>(null);

  useEffect(() => {
    if (!lines.length) return;
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/cart/validate", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lines: lines.map((l) => ({ slug: l.slug, variantId: l.variantId, addOnIds: l.addOnIds, quantity: l.quantity })),
            fulfillment, couponCode,
          }),
        });
        setResult({ sig, data: res.ok ? await res.json() : null });
      } catch { setResult({ sig, data: null }); }
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  return {
    totals: result?.sig === sig ? result.data : null,
    checking: lines.length > 0 && result?.sig !== sig,
  };
}

export const COUPON_MESSAGES: Record<string, string> = {
  not_found: "That coupon code is not valid.",
  inactive: "That coupon is no longer active.",
  not_started: "That coupon is not active yet.",
  expired: "That coupon has expired.",
  min_subtotal: "Your subtotal is below this coupon's minimum.",
  exhausted: "That coupon has reached its limit.",
};
