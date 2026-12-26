"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { cartCount, cartLineKey, cartSubtotal, type CartLine } from "@/lib/cart/cart";
import { formatBDT } from "@/lib/menu/filters";
import { useDialog } from "@/components/ui/use-dialog";

export type FulfillmentChoice = "delivery" | "pickup";
interface CartCtx {
  lines: CartLine[]; count: number; subtotal: number; drawerOpen: boolean;
  fulfillment: FulfillmentChoice; couponCode: string;
  add: (line: Omit<CartLine, "key">) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setFulfillment: (f: FulfillmentChoice) => void;
  setCouponCode: (c: string) => void;
  openDrawer: () => void; closeDrawer: () => void;
}
const Ctx = createContext<CartCtx | null>(null);
export const useCart = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
};
const KEY = "food-park-cart-v1";
const PREFS_KEY = "food-park-cart-prefs-v1";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [fulfillment, setFulfillment] = useState<FulfillmentChoice>("delivery");
  const [couponCode, setCouponCode] = useState("");
  useEffect(() => {
    // Hydrate persisted cart after mount (localStorage is client-only).
    /* eslint-disable react-hooks/set-state-in-effect */
    try {
      const raw = localStorage.getItem(KEY); if (raw) setLines(JSON.parse(raw));
      const prefs = localStorage.getItem(PREFS_KEY);
      if (prefs) { const p = JSON.parse(prefs); if (p.fulfillment) setFulfillment(p.fulfillment); if (p.couponCode) setCouponCode(p.couponCode); }
    } catch { /* ignore */ }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* ignore */ } }, [lines]);
  useEffect(() => { try { localStorage.setItem(PREFS_KEY, JSON.stringify({ fulfillment, couponCode })); } catch { /* ignore */ } }, [fulfillment, couponCode]);

  const add = useCallback((line: Omit<CartLine, "key">) => {
    const key = cartLineKey(line.slug, line.variantId, line.addOnIds);
    setLines((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => l.key === key ? { ...l, quantity: Math.min(20, l.quantity + line.quantity) } : l);
      return [...prev, { ...line, key }];
    });
    setDrawerOpen(true);
  }, []);
  const setQty = useCallback((key: string, qty: number) =>
    setLines((p) => qty <= 0 ? p.filter((l) => l.key !== key) : p.map((l) => l.key === key ? { ...l, quantity: Math.min(20, qty) } : l)), []);
  const remove = useCallback((key: string) => setLines((p) => p.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => { setLines([]); setCouponCode(""); }, []);

  const dialogRef = useDialog<HTMLDivElement>(drawerOpen, () => setDrawerOpen(false));
  const value = useMemo<CartCtx>(() => ({
    lines, count: cartCount(lines), subtotal: cartSubtotal(lines), drawerOpen,
    fulfillment, couponCode,
    add, setQty, remove, clear, setFulfillment, setCouponCode,
    openDrawer: () => setDrawerOpen(true), closeDrawer: () => setDrawerOpen(false),
  }), [lines, drawerOpen, fulfillment, couponCode, add, setQty, remove, clear]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {drawerOpen && (
        <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Your cart">
          <button data-dialog-backdrop aria-label="Close cart" className="absolute inset-0 bg-charcoal/50" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-ivory shadow-2xl">
            <div className="flex items-center justify-between border-b border-gold/40 px-6 py-5">
              <h2 className="display text-3xl">Your Cart</h2>
              <button onClick={() => setDrawerOpen(false)} aria-label="Close cart" className="p-2"><X size={22} /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {lines.length === 0 ? (
                <div className="py-16 text-center text-charcoal/60">
                  <ShoppingBag className="mx-auto mb-4 text-gold-deep" size={36} strokeWidth={1.2} />
                  <p>Your cart is empty.</p>
                  <Link href="/menu" onClick={() => setDrawerOpen(false)} className="btn btn-dark mt-6">Explore the menu</Link>
                </div>
              ) : lines.map((l) => (
                <div key={l.key} className="border-b border-charcoal/10 py-4">
                  <div className="flex justify-between gap-3">
                    <div>
                      <p className="display text-xl leading-tight">{l.name}{l.isSample && <span className="ml-2 align-middle text-[10px] uppercase tracking-[.18em] text-gold-deep">Sample</span>}</p>
                      <p className="mt-1 text-xs text-charcoal/55">{[l.variantName, ...l.addOnNames].filter(Boolean).join(" · ") || "As served"}</p>
                    </div>
                    <p className="text-sm">{formatBDT(l.unitPriceEstimate * l.quantity)}</p>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <button aria-label="Decrease quantity" className="border border-charcoal/20 p-1.5" onClick={() => setQty(l.key, l.quantity - 1)}><Minus size={14} /></button>
                    <span className="w-6 text-center text-sm">{l.quantity}</span>
                    <button aria-label="Increase quantity" className="border border-charcoal/20 p-1.5" onClick={() => setQty(l.key, l.quantity + 1)}><Plus size={14} /></button>
                    <button aria-label={`Remove ${l.name}`} className="ml-auto p-1.5 text-charcoal/50 hover:text-charcoal" onClick={() => remove(l.key)}><Trash2 size={16} /></button>
                  </div>
                </div>
              ))}
            </div>
            {lines.length > 0 && (
              <div className="border-t border-gold/40 px-6 py-5">
                <div className="flex justify-between text-sm"><span>Subtotal (estimate)</span><strong>{formatBDT(cartSubtotal(lines))}</strong></div>
                <p className="mt-2 text-xs leading-5 text-charcoal/55">Final prices, delivery fee and discounts are confirmed on the server at checkout.</p>
                <Link href="/checkout" onClick={() => setDrawerOpen(false)} className="btn btn-dark mt-4 w-full">Checkout</Link>
                <Link href="/cart" onClick={() => setDrawerOpen(false)} className="mt-3 block text-center text-sm uppercase tracking-[.16em] text-olive hover:text-gold-deep-deep">View cart</Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </Ctx.Provider>
  );
}
