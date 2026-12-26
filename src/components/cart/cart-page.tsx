"use client";
import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { useCart, type FulfillmentChoice } from "./cart-provider";
import { formatBDT } from "@/lib/menu/filters";
import { useValidatedTotals } from "@/components/checkout/use-validated-totals";
import { TotalsSummary } from "@/components/checkout/totals-summary";

export function CartPage({ fixture = false, fixtureLines }: { fixture?: boolean; fixtureLines?: import("@/lib/cart/cart").CartLine[] }) {
  const cart = useCart();
  const { setQty, remove, clear, fulfillment, setFulfillment, couponCode, setCouponCode } = cart;
  const lines = fixtureLines ?? cart.lines;
  const subtotal = fixtureLines ? fixtureLines.reduce((s, l) => s + l.unitPriceEstimate * l.quantity, 0) : cart.subtotal;
  const [couponDraft, setCouponDraft] = useState(couponCode);
  const { totals, checking } = useValidatedTotals(lines, fulfillment, couponCode);
  const canCheckout = lines.length > 0 && totals?.allValid && !totals.belowMinimum && totals.fulfillmentAllowed;

  return (
    <div className="pt-20">
      <section className="mx-auto max-w-5xl px-5 pb-28 pt-14 md:px-10 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park</p>
        <h1 className="display mt-5 text-6xl leading-none md:text-7xl">Your Cart</h1>
        {fixture && <p className="mt-4 border border-gold/60 bg-cream/70 px-4 py-3 text-sm">Preview fixture with sample items — not a real order.</p>}
        {lines.length === 0 ? (
          <div className="py-24 text-center">
            <ShoppingBag className="mx-auto mb-5 text-gold-deep" size={40} strokeWidth={1.1} />
            <p className="display text-3xl">Nothing here yet.</p>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-7 text-charcoal/60">Browse the menu and add a dish or two.</p>
            <Link href="/menu" className="btn btn-dark mt-8">Explore the menu</Link>
          </div>
        ) : (
          <>
            <ul className="mt-12">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-4 border-b border-charcoal/12 py-5 md:gap-6">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden bg-cream md:h-24 md:w-24">
                    {l.image && <Image src={l.image} alt={l.name} fill sizes="96px" className="object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <h2 className="display text-2xl leading-tight">{l.name}{l.isSample && <span className="ml-2 align-middle text-[10px] uppercase tracking-[.16em] text-gold-deep">Sample</span>}</h2>
                      <p>{formatBDT(l.unitPriceEstimate * l.quantity)}</p>
                    </div>
                    <p className="mt-1 text-xs text-charcoal/55">{[l.variantName, ...l.addOnNames].filter(Boolean).join(" · ") || "As served"} · {formatBDT(l.unitPriceEstimate)} each</p>
                    <div className="mt-3 flex items-center gap-3">
                      <button aria-label="Decrease quantity" className="border border-charcoal/20 p-1.5" onClick={() => setQty(l.key, l.quantity - 1)}><Minus size={14} /></button>
                      <span className="w-6 text-center text-sm">{l.quantity}</span>
                      <button aria-label="Increase quantity" className="border border-charcoal/20 p-1.5" onClick={() => setQty(l.key, l.quantity + 1)}><Plus size={14} /></button>
                      <button aria-label={`Remove ${l.name}`} className="ml-auto inline-flex items-center gap-1.5 text-xs uppercase tracking-[.14em] text-charcoal/50 hover:text-charcoal" onClick={() => remove(l.key)}><Trash2 size={15} /> Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <button onClick={clear} className="mt-4 text-xs uppercase tracking-[.16em] text-charcoal/50 hover:text-charcoal">Clear cart</button>

            <div className="mt-10 grid gap-10 md:grid-cols-2">
              <div>
                <h2 className="display text-3xl">How would you like it?</h2>
                <div className="mt-5 grid grid-cols-2 border border-charcoal/20" role="radiogroup" aria-label="Fulfillment">
                  {(["delivery", "pickup"] as FulfillmentChoice[]).map((f) => (
                    <button key={f} role="radio" aria-checked={fulfillment === f}
                      onClick={() => setFulfillment(f)}
                      className={`py-3.5 text-sm uppercase tracking-[.16em] transition ${fulfillment === f ? "bg-olive text-ivory" : "bg-transparent hover:bg-cream"}`}>
                      {f}
                    </button>
                  ))}
                </div>
                <form className="mt-8" onSubmit={(e) => { e.preventDefault(); setCouponCode(couponDraft.trim().toUpperCase()); }}>
                  <label htmlFor="coupon" className="text-xs uppercase tracking-[.2em] text-charcoal/60">Coupon code</label>
                  <div className="mt-2 flex">
                    <input id="coupon" value={couponDraft} onChange={(e) => setCouponDraft(e.target.value)}
                      placeholder="e.g. WELCOME10 (sample)" autoComplete="off"
                      className="min-w-0 flex-1 border border-charcoal/25 bg-transparent px-4 py-3 uppercase placeholder:normal-case focus:border-gold focus:outline-none" />
                    <button type="submit" className="btn btn-dark shrink-0">Apply</button>
                  </div>
                  {couponCode && (
                    <button type="button" onClick={() => { setCouponCode(""); setCouponDraft(""); }}
                      className="mt-2 text-xs uppercase tracking-[.14em] text-charcoal/50 hover:text-charcoal">
                      Remove coupon {couponCode}
                    </button>
                  )}
                </form>
                <p className="mt-8 flex items-start gap-2 text-sm leading-7 text-charcoal/65">
                  <ShieldCheck size={17} className="mt-1 shrink-0 text-olive" />
                  Prices, delivery fee and discounts are confirmed on the server — the browser never sets the total.
                </p>
              </div>
              <div>
                <TotalsSummary totals={totals} checking={checking} estimate={subtotal} fulfillment={fulfillment} />
                {canCheckout
                  ? <Link href="/checkout" className="btn btn-dark mt-6 w-full">Proceed to checkout</Link>
                  : <button disabled className="btn btn-dark mt-6 w-full cursor-not-allowed opacity-45" aria-disabled="true">
                      {checking ? "Confirming totals…" : "Proceed to checkout"}
                    </button>}
                <Link href="/menu" className="mt-4 block text-center text-sm uppercase tracking-[.16em] text-olive hover:text-gold-deep-deep">Continue browsing</Link>
                <Link href="/orders/track" className="mt-3 block text-center text-sm uppercase tracking-[.16em] text-charcoal/55 hover:text-gold-deep-deep">Track an order</Link>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
