"use client";
import { useState } from "react";
import { OrderView } from "./order-view";
import type { OrderView as OrderViewData } from "@/lib/orders/repository";

export function TrackForm() {
  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<OrderViewData | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true); setError(null); setOrder(null);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.order) setOrder(data.order);
      else setError(data.error ?? "We could not find an order with those details.");
    } catch {
      setError("Network error. Please try again.");
    } finally { setLoading(false); }
  };

  if (order) return <OrderView order={order} />;
  return (
    <div className="pt-20">
      <section className="mx-auto max-w-xl px-5 pb-28 pt-14 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park</p>
        <h1 className="display mt-5 text-6xl leading-none">Track your order</h1>
        <p className="mt-4 text-sm leading-7 text-charcoal/65">
          Enter your order number (for example FP-20261224-AB12) and the mobile
          number used at checkout.
        </p>
        <form onSubmit={submit} className="mt-10 space-y-6">
          <div>
            <label htmlFor="orderNumber" className="mb-2 block text-xs uppercase tracking-[.2em] text-charcoal/60">Order number</label>
            <input id="orderNumber" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)}
              required autoComplete="off" placeholder="FP-YYYYMMDD-XXXX"
              className="w-full border border-charcoal/25 bg-transparent px-4 py-3 uppercase focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label htmlFor="phone" className="mb-2 block text-xs uppercase tracking-[.2em] text-charcoal/60">Mobile number</label>
            <input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)}
              required inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX"
              className="w-full border border-charcoal/25 bg-transparent px-4 py-3 focus:border-gold focus:outline-none" />
          </div>
          <div className="hidden" aria-hidden="true">
            <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
          </div>
          {error && <p role="alert" className="border border-red-800/40 bg-red-50 px-5 py-4 text-sm text-red-900">{error}</p>}
          <button type="submit" disabled={loading} className="btn btn-dark w-full disabled:opacity-45">
            {loading ? "Looking up…" : "Track order"}
          </button>
        </form>
      </section>
    </div>
  );
}
