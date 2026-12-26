"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CalendarDays, Clock, Minus, Plus, Users } from "lucide-react";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { OCCASIONS } from "@/lib/reservations/validation";
import type { DayAvailability } from "@/lib/reservations/availability";

const formSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name").max(80),
  customerPhone: z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number (01…)"),
  customerEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
  occasion: z.enum(OCCASIONS),
  specialRequests: z.string().trim().max(500),
  website: z.string().max(200),
});
type FormValues = z.infer<typeof formSchema>;

const inputCls = "w-full border border-charcoal/25 bg-transparent px-4 py-3 focus:border-gold focus:outline-none aria-[invalid=true]:border-red-700";
const labelCls = "mb-2 block text-xs uppercase tracking-[.2em] text-charcoal/60";
const errCls = "mt-2 text-sm text-red-800";

const dhakaDate = (offsetDays: number) => {
  const now = new Date(Date.now() + 6 * 60 * 60 * 1000 + offsetDays * 86400000);
  return now.toISOString().slice(0, 10);
};
const prettyDate = (dateStr: string) =>
  new Date(`${dateStr}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

export function ReservationForm({ advanceDays, maxGuests, isSample }: {
  advanceDays: number; maxGuests: number; isSample: boolean;
}) {
  const router = useRouter();
  const [date, setDate] = useState(() => dhakaDate(1));
  const [guests, setGuests] = useState(2);
  const [time, setTime] = useState<string | null>(null);
  const [day, setDay] = useState<(DayAvailability & { bookingEnabled?: boolean; notice?: string | null }) | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const requestSeq = useRef(0);

  useEffect(() => {
    try {
      let key = sessionStorage.getItem("food-park-reservation-key");
      if (!key) { key = crypto.randomUUID(); sessionStorage.setItem("food-park-reservation-key", key); }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIdempotencyKey(key);
    } catch { setIdempotencyKey(crypto.randomUUID()); }
  }, []);

  const loadSlots = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoadingSlots(true); setSlotError(null);
    try {
      const res = await fetch(`/api/reservations/availability?date=${date}&guests=${guests}`);
      const data = await res.json().catch(() => ({}));
      if (seq !== requestSeq.current) return;
      if (res.ok) {
        setDay(data);
        setTime((t) => (data.slots?.some((s: { time: string; available: boolean }) => s.time === t && s.available) ? t : null));
      } else setSlotError(data.error ?? "Availability could not be loaded.");
    } catch {
      if (seq === requestSeq.current) setSlotError("Network error loading times. Please try again.");
    } finally {
      if (seq === requestSeq.current) setLoadingSlots(false);
    }
  }, [date, guests]);

  // Fetch availability whenever date/guests change (external system sync).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadSlots(); }, [loadSlots]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { customerName: "", customerPhone: "", customerEmail: "", occasion: "", specialRequests: "", website: "" },
  });
  const { register, handleSubmit, setError, formState: { errors } } = form;

  const onSubmit = async (values: FormValues) => {
    if (submitting) return;
    if (!time) { setServerError("Please choose an available time."); return; }
    setSubmitting(true); setServerError(null);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values, date, time, guests,
          idempotencyKey: idempotencyKey || crypto.randomUUID(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.trackingUrl) {
        try { sessionStorage.removeItem("food-park-reservation-key"); } catch { /* ignore */ }
        router.push(data.trackingUrl);
        return;
      }
      if (Array.isArray(data.issues))
        for (const issue of data.issues)
          if (issue.path in values) setError(issue.path as keyof FormValues, { message: issue.message });
      setServerError(data.error ?? "We could not save your request. Please try again.");
      if (data.code === "capacity_full") void loadSlots();
    } catch {
      setServerError("Network error. Your request may not have been saved — please check via reservation lookup before booking again.");
    } finally { setSubmitting(false); }
  };

  const selectedSlot = day?.slots.find((s) => s.time === time);
  const field = (name: keyof FormValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <input id={name} className={inputCls} aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined} {...props} {...register(name)} />
      {errors[name] && <p id={`${name}-error`} role="alert" className={errCls}>{errors[name]?.message}</p>}
    </div>
  );

  return (
    // eslint-disable-next-line react-hooks/refs -- RHF handler; refs read in event, not render
    <form id="reservation-form" onSubmit={handleSubmit(onSubmit)} noValidate
      className="grid gap-12 lg:grid-cols-[1fr_360px]">
      <div className="space-y-12">
        <section aria-labelledby="resv-when">
          <h2 id="resv-when" className="display text-4xl">Date, time &amp; guests</h2>
          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="resv-date" className={labelCls}>Date (Asia/Dhaka)</label>
              <input id="resv-date" type="date" value={date}
                min={dhakaDate(0)} max={dhakaDate(advanceDays)}
                onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <span id="guests-label" className={labelCls}>Guests (max {maxGuests} online)</span>
              <div className="flex items-center border border-charcoal/25" role="group" aria-labelledby="guests-label">
                <button type="button" aria-label="Fewer guests" disabled={guests <= 1}
                  onClick={() => setGuests((g) => Math.max(1, g - 1))}
                  className="px-4 py-3 disabled:opacity-35"><Minus size={16} /></button>
                <span className="flex-1 text-center" aria-live="polite">{guests} {guests === 1 ? "guest" : "guests"}</span>
                <button type="button" aria-label="More guests" disabled={guests >= maxGuests}
                  onClick={() => setGuests((g) => Math.min(maxGuests, g + 1))}
                  className="px-4 py-3 disabled:opacity-35"><Plus size={16} /></button>
              </div>
            </div>
          </div>

          <div className="mt-8" aria-live="polite">
            {loadingSlots && <p className="text-sm text-charcoal/60">Loading available times…</p>}
            {slotError && (
              <div className="border border-red-800/40 bg-red-50 px-5 py-4 text-sm text-red-900" role="alert">
                {slotError}{" "}
                <button type="button" onClick={() => void loadSlots()} className="underline">Retry</button>
              </div>
            )}
            {!loadingSlots && day?.closed && (
              <p className="border border-gold/50 bg-cream px-5 py-4 text-sm">{day.reason}</p>
            )}
            {!loadingSlots && day && !day.closed && (
              <>
                <p className="mb-4 flex items-center gap-2 text-sm text-charcoal/65">
                  <Clock size={15} className="text-gold-deep" /> Available seatings — {prettyDate(date)}
                  {isSample && <span className="text-xs uppercase tracking-[.15em] text-gold-deep">Sample hours</span>}
                </p>
                {day.slots.every((s) => !s.available) ? (
                  <p className="border border-gold/50 bg-cream px-5 py-4 text-sm">
                    No seatings remain for {guests} {guests === 1 ? "guest" : "guests"} that day. Please try another date.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5" role="group" aria-label="Seating times">
                    {day.slots.map((slot) => (
                      <button key={slot.time} type="button" disabled={!slot.available}
                        aria-pressed={time === slot.time}
                        onClick={() => setTime(slot.time)}
                        className={`border px-2 py-3 text-sm transition-colors ${
                          time === slot.time
                            ? "border-olive bg-olive text-ivory"
                            : slot.available
                              ? "border-charcoal/25 hover:border-gold"
                              : "border-charcoal/10 text-charcoal/35 line-through"}`}>
                        {slot.label}
                        {slot.available && slot.remaining <= 8 && (
                          <span className="block text-[11px] opacity-75">{slot.remaining} seats left</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="resv-details">
          <h2 id="resv-details" className="display text-4xl">Your details</h2>
          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            {field("customerName", "Full name", { autoComplete: "name", placeholder: "Your name" })}
            {field("customerPhone", "Mobile number", { inputMode: "tel", autoComplete: "tel", placeholder: "01XXXXXXXXX" })}
            {field("customerEmail", "Email (optional, for confirmation)", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
            <div>
              <label htmlFor="occasion" className={labelCls}>Occasion (optional)</label>
              <select id="occasion" className={inputCls} {...register("occasion")}>
                {OCCASIONS.map((o) => <option key={o} value={o}>{o || "No occasion"}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-6">
            <label htmlFor="specialRequests" className={labelCls}>Special requests (optional)</label>
            <textarea id="specialRequests" rows={3} maxLength={500} className={inputCls}
              placeholder="Window seat, allergies, wheelchair access…" {...register("specialRequests")} />
          </div>
          <div className="hidden" aria-hidden="true">
            <label>Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
          </div>
        </section>
      </div>

      <aside className="h-fit border border-charcoal/15 bg-cream/60 p-7 lg:sticky lg:top-28">
        <p className="text-xs uppercase tracking-[.3em] text-gold-deep">Your request</p>
        <dl className="mt-6 space-y-4 text-sm">
          <div className="flex items-start gap-3"><CalendarDays size={17} className="mt-0.5 text-gold-deep" />
            <div><dt className="text-charcoal/55">Date</dt><dd className="mt-0.5 font-medium">{prettyDate(date)}</dd></div></div>
          <div className="flex items-start gap-3"><Clock size={17} className="mt-0.5 text-gold-deep" />
            <div><dt className="text-charcoal/55">Time</dt>
              <dd className="mt-0.5 font-medium">{selectedSlot ? `${selectedSlot.label} (Asia/Dhaka)` : "Choose a time"}</dd></div></div>
          <div className="flex items-start gap-3"><Users size={17} className="mt-0.5 text-gold-deep" />
            <div><dt className="text-charcoal/55">Guests</dt><dd className="mt-0.5 font-medium">{guests}</dd></div></div>
        </dl>
        <p className="mt-6 border-t border-charcoal/10 pt-5 text-sm leading-6 text-charcoal/65">
          Requests are reviewed by the restaurant and are <strong>not confirmed</strong> until
          you receive confirmation. Pending requests hold their seats meanwhile.
        </p>
        {day && day.bookingEnabled === false && (
          <p className="mt-4 border border-gold/50 bg-ivory px-4 py-3 text-sm">
            Online reservations are not connected yet — submitting will not save a request.
          </p>
        )}
        {serverError && <p role="alert" className="mt-4 border border-red-800/40 bg-red-50 px-4 py-3 text-sm text-red-900">{serverError}</p>}
        <button type="submit" disabled={submitting || !time}
          className="btn btn-dark mt-6 hidden w-full disabled:opacity-45 lg:inline-flex">
          {submitting ? "Sending request…" : "Request this table"}
        </button>
        <p className="mt-4 text-sm text-charcoal/60">
          Already booked? <Link href="/reservations/lookup" className="underline decoration-gold underline-offset-4">Find your reservation</Link>
        </p>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-charcoal/15 bg-ivory/95 px-5 py-3 backdrop-blur lg:hidden">
        <p className="text-sm">
          {selectedSlot ? `${selectedSlot.label} · ${guests} guests` : "Choose a time"}
        </p>
        <button type="submit" form="reservation-form" disabled={submitting || !time}
          className="btn btn-dark !px-6 !py-3 disabled:opacity-45">
          {submitting ? "Sending…" : "Request table"}
        </button>
      </div>
    </form>
  );
}
