"use client";
import { useState } from "react";
import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock, Hourglass, Users, XCircle } from "lucide-react";
import { formatTimeLabel } from "@/lib/reservations/availability";
import { RESERVATION_STATUS_LABELS } from "@/lib/reservations/service";
import type { ReservationView as ReservationData } from "@/lib/reservations/repository";

const prettyDate = (dateStr: string) =>
  new Date(`${dateStr}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

export function ReservationView({ initial, token, phone }: {
  initial: ReservationData; token?: string; phone?: string;
}) {
  const [reservation, setReservation] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const cancel = async () => {
    if (cancelling) return;
    setCancelling(true); setError(null);
    try {
      const res = await fetch("/api/reservations/cancel", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reservation.id, token: token ?? "", phone: phone ?? "" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reservation) setReservation(data.reservation);
      else setError(data.error ?? "We could not cancel this reservation.");
    } catch { setError("Network error. Please try again."); }
    finally { setCancelling(false); setConfirming(false); }
  };

  const pending = reservation.status === "PENDING";
  const confirmed = reservation.status === "CONFIRMED";
  const cancelled = reservation.status === "CANCELLED" || reservation.status === "REJECTED";
  return (
    <div className="pt-20">
      <section className="mx-auto max-w-2xl px-5 pb-28 pt-14 md:pt-20">
        {confirmed && <CheckCircle2 className="text-olive" size={44} strokeWidth={1.1} />}
        {pending && <Hourglass className="text-gold-deep" size={44} strokeWidth={1.1} />}
        {cancelled && <XCircle className="text-charcoal/50" size={44} strokeWidth={1.1} />}
        <p className="mt-6 text-xs uppercase tracking-[.35em] text-gold-deep">
          Reservation {reservation.reference}
        </p>
        <h1 className="display mt-4 text-5xl leading-tight md:text-6xl">
          {confirmed ? "Your table is confirmed."
            : pending ? "Request received — pending review."
            : cancelled ? `This reservation is ${RESERVATION_STATUS_LABELS[reservation.status].toLowerCase()}.`
            : RESERVATION_STATUS_LABELS[reservation.status]}
        </h1>
        {pending && (
          <p className="mt-4 leading-7 text-charcoal/70">
            This is <strong>not confirmed yet</strong>. The restaurant reviews every
            request and will confirm shortly — your seats are held meanwhile.
          </p>
        )}
        <dl className="mt-10 space-y-5 border border-charcoal/15 bg-cream/60 p-7 text-sm">
          <div className="flex gap-3"><CalendarDays size={17} className="text-gold-deep" />
            <div><dt className="text-charcoal/55">Date</dt><dd className="font-medium">{prettyDate(reservation.date)}</dd></div></div>
          <div className="flex gap-3"><Clock size={17} className="text-gold-deep" />
            <div><dt className="text-charcoal/55">Time</dt><dd className="font-medium">{formatTimeLabel(reservation.time)} (Asia/Dhaka)</dd></div></div>
          <div className="flex gap-3"><Users size={17} className="text-gold-deep" />
            <div><dt className="text-charcoal/55">Guests</dt><dd className="font-medium">{reservation.guests}</dd></div></div>
          <div><dt className="text-charcoal/55">Name</dt><dd className="font-medium">{reservation.customerName}</dd></div>
          <div><dt className="text-charcoal/55">Status</dt><dd className="font-medium">{RESERVATION_STATUS_LABELS[reservation.status]}</dd></div>
          {reservation.occasion && (
            <div><dt className="text-charcoal/55">Occasion</dt><dd className="font-medium">{reservation.occasion}</dd></div>
          )}
          {reservation.specialRequests && (
            <div><dt className="text-charcoal/55">Special requests</dt><dd className="font-medium">{reservation.specialRequests}</dd></div>
          )}
        </dl>
        {error && <p role="alert" className="mt-5 border border-red-800/40 bg-red-50 px-5 py-4 text-sm text-red-900">{error}</p>}
        {reservation.canCancel && !confirming && (
          <button type="button" onClick={() => setConfirming(true)}
            className="btn mt-8 border border-charcoal/30 hover:border-red-800 hover:text-red-800">
            Cancel this reservation
          </button>
        )}
        {reservation.canCancel && confirming && (
          <div className="mt-8 border border-red-800/40 bg-red-50 px-5 py-5">
            <p className="text-sm text-red-900">Cancel this reservation? Your seats will be released.</p>
            <div className="mt-4 flex gap-3">
              <button type="button" disabled={cancelling} onClick={() => void cancel()}
                className="btn bg-red-900 text-ivory disabled:opacity-45">
                {cancelling ? "Cancelling…" : "Yes, cancel"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="btn border border-charcoal/30">
                Keep it
              </button>
            </div>
          </div>
        )}
        <div className="mt-10 flex flex-wrap gap-4">
          <Link href="/menu" className="btn btn-dark">Explore the menu</Link>
          <Link href="/reservations" className="btn border border-charcoal/30">Book another table</Link>
        </div>
      </section>
    </div>
  );
}
