"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";

const links = [
  ["Menu", "/menu"], ["Our Story", "/about"], ["Gallery", "/gallery"],
  ["Reservations", "/reservations"], ["Contact", "/contact"],
] as const;

export function SiteNav() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const { count, openDrawer } = useCart();
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const solid = scrolled || !isHome || open;
  if (pathname.startsWith("/admin")) return null; // admin has its own shell
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-500 ${solid ? "bg-ivory/95 text-charcoal shadow-[0_1px_0_rgba(182,154,101,.35)] backdrop-blur" : "bg-transparent text-ivory"}`}>
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 md:px-10">
        <Link href="/" className="display whitespace-nowrap text-2xl tracking-wide md:text-3xl">Food <span className="text-gold">Park</span></Link>
        <nav className="hidden items-center gap-9 lg:flex" aria-label="Primary">
          {links.map(([label, href]) => <Link key={href} href={href} className="navlink">{label}</Link>)}
        </nav>
        <div className="flex items-center gap-3">
          <button onClick={openDrawer} aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`} className="relative p-2">
            <ShoppingBag size={21} strokeWidth={1.5} />
            <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-gold px-0.5 text-[10px] font-semibold text-charcoal">{count}</span>
          </button>
          <Link href="/menu" className="btn btn-gold whitespace-nowrap !px-6 !py-3 max-md:!hidden">Order Now</Link>
          <button className="p-2 lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-gold/30 px-6 pb-8 pt-4 lg:hidden" aria-label="Mobile">
          {links.map(([label, href]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="display block py-3 text-3xl">{label}</Link>
          ))}
          <Link href="/menu" onClick={() => setOpen(false)} className="btn btn-gold mt-5 w-full">Order Now</Link>
        </nav>
      )}
    </header>
  );
}
