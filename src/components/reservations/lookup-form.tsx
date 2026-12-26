"use client";
import { useState } from "react";
import { ReservationView } from "./reservation-view";
import type { ReservationView as ReservationData } from "@/lib/reservations/repository";

export function ReservationLookupForm() {
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reservation, setReservation] = useState<ReservationData | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true); setError(null); setReservation(null);
    try {
      const res = await fetch("/api/reservations/lookup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, phone, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reservation) setReservation(data.reservation);
      else setError(data.error ?? "We could not find a reservation with those details.");
    } catch { setError("Network error. Please try again."); }
    finally { setLoading(false); }
  };

  if (reservation) return <ReservationView initial={reservation} phone={phone} />;
  return (
    <div className="pt-20">
      <section className="mx-auto max-w-xl px-5 pb-28 pt-14 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park</p>
        <h1 className="display mt-5 text-6xl leading-none">Find your reservation</h1>
        <p className="mt-4 text-sm leading-7 text-charcoal/65">
          Enter your reference (for example FP-R-20261225-AB12) and the mobile
          number used when booking.
        </p>
        <form onSubmit={submit} className="mt-10 space-y-6">
          <div>
            <label htmlFor="reference" className="mb-2 block text-xs uppercase tracking-[.2em] text-charcoal/60">Reference</label>
            <input id="reference" value={reference} onChange={(e) => setReference(e.target.value)}
              required autoComplete="off" placeholder="FP-R-YYYYMMDD-XXXX"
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
            {loading ? "Looking up…" : "Find reservation"}
          </button>
        </form>
      </section>
    </div>
  );
}
