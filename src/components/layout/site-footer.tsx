"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { NewsletterForm } from "./newsletter-form";
export function SiteFooter() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return (
    <footer className="surface-dark bg-charcoal text-ivory">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-4 md:px-10">
        <div className="md:col-span-2">
          <p className="display text-4xl">Food <span className="text-gold">Park</span></p>
          <p className="mt-4 max-w-sm text-sm leading-7 text-ivory/70">A premium fine-dining destination in Bangladesh. Brand story copy is a placeholder until final content is supplied.</p>
          <NewsletterForm />
        </div>
        <nav aria-label="Footer" className="space-y-3 text-sm">
          <p className="text-gold">Explore</p>
          {[["Menu","/menu"],["Our Story","/about"],["Gallery","/gallery"],["Reservations","/reservations"],["Contact","/contact"]].map(([l,h]) => <Link key={h} href={h} className="block text-ivory/75 hover:text-gold">{l}</Link>)}
        </nav>
        <div className="space-y-3 text-sm text-ivory/75">
          <p className="text-gold">Visit</p>
          <p>Address — to be provided</p><p>Phone — to be provided</p>
          <p>Email — to be provided</p><p>Opening hours — to be provided</p>
          <Link href="/reservations" className="btn btn-outline mt-4 !px-5 !py-2.5">Reserve</Link>
        </div>
      </div>
      <div className="border-t border-ivory/10 px-5 py-5 text-center text-xs text-ivory/45">© {new Date().getFullYear()} Food Park. All rights reserved.</div>
    </footer>
  );
}
