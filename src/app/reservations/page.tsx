import type { Metadata } from "next";
import Image from "next/image";
import { ReservationForm } from "@/components/reservations/reservation-form";
import { getReservationSettings } from "@/lib/reservations/repository";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  alternates: { canonical: "/reservations" },
  title: "Reservations",
  description: "Reserve your table at Food Park, Bangladesh. Choose a date, time and party size — requests are reviewed and confirmed by the restaurant.",
  openGraph: { title: "Reservations · Food Park", description: "Your table awaits.", images: [SAMPLE_IMAGES["table.jpg"]] },
};

export default async function ReservationsPage() {
  const settings = await getReservationSettings();
  return (
    <div className="pt-20">
      <header className="mx-auto max-w-7xl px-5 pb-10 pt-14 md:px-10 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park · Bangladesh</p>
        <div className="mt-5 grid items-end gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <h1 className="display text-6xl leading-none md:text-8xl">Your Table Awaits.</h1>
            <p className="mt-6 max-w-xl leading-8 text-charcoal/70">
              Choose a date and seating, tell us who is coming, and we will review
              your request. Reservations are confirmed by the restaurant — never
              automatically — and pending requests hold their seats.
            </p>
            {settings.isSample && (
              <p className="mt-6 max-w-xl border border-gold/50 bg-cream px-5 py-4 text-sm">
                <strong className="uppercase tracking-[.12em]">Sample hours.</strong>{" "}
                Opening hours and capacity shown are samples, to be confirmed by
                the restaurant before launch.
              </p>
            )}
          </div>
          <figure className="relative hidden aspect-[4/3] overflow-hidden lg:block">
            <Image src={SAMPLE_IMAGES["table.jpg"]} alt="Sample photo of a set dining table"
              fill sizes="380px" className="object-cover" />
            <figcaption className="absolute bottom-3 left-3 bg-charcoal/80 px-2.5 py-1 text-[11px] uppercase tracking-[.2em] text-ivory">
              Sample
            </figcaption>
          </figure>
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-5 pb-32 md:px-10 lg:pb-28">
        <ReservationForm advanceDays={settings.advanceWindowDays}
          maxGuests={settings.maxGuestsOnline} isSample={settings.isSample} />
      </section>
    </div>
  );
}
