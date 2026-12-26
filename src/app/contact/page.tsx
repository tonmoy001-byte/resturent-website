import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/contact/contact-form";
import { getContactInfo } from "@/lib/gallery/repository";
import { SAMPLE_IMAGES } from "../../lib/sample-images";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact",
  description: "Contact Food Park, Bangladesh — private dining, events and enquiries. Address, phone and hours to be confirmed.",
  openGraph: { title: "Contact · Food Park", description: "We would love to hear from you.", images: [SAMPLE_IMAGES["interior.jpg"]] },
};

export default async function ContactPage() {
  const info = await getContactInfo();
  const rows = [
    { icon: MapPin, label: "Address", value: info.address },
    { icon: Phone, label: "Phone", value: info.phone },
    { icon: Mail, label: "Email", value: info.email },
    { icon: Clock, label: "Opening hours", value: info.openingHours },
  ];
  return (
    <div className="pt-20">
      <header className="mx-auto max-w-7xl px-5 pb-10 pt-14 md:px-10 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park · Bangladesh</p>
        <h1 className="display mt-5 text-6xl leading-none md:text-8xl">Contact</h1>
        <p className="mt-6 max-w-xl leading-8 text-charcoal/70">
          Private dining, celebrations, or simply a question about the menu —
          write to us and we will reply.
        </p>
        {info.isPlaceholder && (
          <p className="mt-6 max-w-xl border border-gold/50 bg-cream px-5 py-4 text-sm">
            <strong className="uppercase tracking-[.12em]">Placeholder details.</strong>{" "}
            Address, phone, email and opening hours are to be provided by the
            restaurant and are editable in admin (Phase 7).
          </p>
        )}
      </header>

      <section className="mx-auto grid max-w-7xl gap-14 px-5 pb-24 md:px-10 lg:grid-cols-[1fr_380px]">
        <div>
          <h2 className="display mb-8 text-4xl">Send a message</h2>
          <ContactForm />
        </div>
        <aside className="space-y-8">
          <div className="border border-charcoal/15 bg-cream/60 p-7">
            <p className="text-xs uppercase tracking-[.3em] text-gold-deep">Visit</p>
            <dl className="mt-6 space-y-5 text-sm">
              {rows.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex gap-3">
                  <Icon size={17} className="mt-0.5 shrink-0 text-gold-deep" />
                  <div><dt className="text-charcoal/55">{label}</dt>
                    <dd className="mt-0.5 font-medium">{value}</dd></div>
                </div>
              ))}
            </dl>
            {info.socials.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-4 border-t border-charcoal/10 pt-5 text-sm">
                {info.socials.map((s) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noreferrer"
                    className="underline decoration-gold underline-offset-4">{s.label}</a>
                ))}
              </div>
            )}
            <Link href="/reservations" className="btn btn-dark mt-7 w-full">Reserve Your Table</Link>
          </div>
          {info.mapEmbedUrl ? (
            <iframe title="Food Park location map" src={info.mapEmbedUrl} loading="lazy"
              className="aspect-[4/3] w-full border border-charcoal/15" />
          ) : (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center border border-dashed border-charcoal/30 bg-cream/40 px-6 text-center">
              <MapPin className="text-gold-deep" size={32} strokeWidth={1.1} />
              <p className="display mt-4 text-2xl">Map to come</p>
              <p className="mt-2 max-w-xs text-sm leading-6 text-charcoal/60">
                The map appears here once the restaurant&apos;s real address is
                configured — we will not invent a location.
              </p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
