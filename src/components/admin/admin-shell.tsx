import Link from "next/link";
import {
  CalendarClock, ClipboardList, FolderTree, Images, LayoutDashboard, Mail,
  Percent, ScrollText, Settings, Star, Users, UtensilsCrossed, FileText, LogOut,
} from "lucide-react";
import { logoutAction } from "@/lib/auth/actions";
import { hasPermission, type Permission } from "@/lib/auth/permissions";

const NAV: { label: string; href: string; icon: typeof LayoutDashboard; permission: Permission }[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, permission: "dashboard.view" },
  { label: "Menu", href: "/admin/menu", icon: UtensilsCrossed, permission: "menu.view" },
  { label: "Categories", href: "/admin/categories", icon: FolderTree, permission: "menu.view" },
  { label: "Orders", href: "/admin/orders", icon: ClipboardList, permission: "orders.view" },
  { label: "Reservations", href: "/admin/reservations", icon: CalendarClock, permission: "reservations.view" },
  { label: "Customers", href: "/admin/customers", icon: Users, permission: "customers.view" },
  { label: "Gallery", href: "/admin/gallery", icon: Images, permission: "gallery.edit" },
  { label: "Content", href: "/admin/content", icon: FileText, permission: "content.edit" },
  { label: "Coupons", href: "/admin/coupons", icon: Percent, permission: "coupons.edit" },
  { label: "Reviews", href: "/admin/reviews", icon: Star, permission: "reviews.moderate" },
  { label: "Settings", href: "/admin/settings", icon: Settings, permission: "settings.edit" },
  { label: "Users", href: "/admin/users", icon: Users, permission: "users.manage" },
  { label: "Audit log", href: "/admin/audit", icon: ScrollText, permission: "audit.view" },
];

export function AdminShell({
  user, active, children,
}: {
  user: { email: string; name: string; role: string };
  active: string;
  children: React.ReactNode;
}) {
  const links = NAV.filter((n) => hasPermission(user.role, n.permission));
  return (
    <div className="min-h-screen bg-cream/50 lg:grid lg:grid-cols-[250px_1fr]">
      <aside className="surface-dark bg-charcoal text-ivory lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="flex items-center justify-between px-5 py-5">
          <Link href="/admin" className="display text-2xl">Food <span className="text-gold">Park</span>
            <span className="ml-2 align-middle text-[10px] uppercase tracking-[.3em] text-ivory/60">Admin</span>
          </Link>
          <form action={logoutAction} className="lg:hidden">
            <button className="p-2 text-ivory/80" aria-label="Sign out"><LogOut size={18} /></button>
          </form>
        </div>
        <nav aria-label="Admin" className="flex gap-1 overflow-x-auto px-3 pb-4 lg:flex-col lg:overflow-visible">
          {links.map((n) => {
            const Icon = n.icon;
            const isActive = active === n.href;
            return (
              <Link key={n.href} href={n.href}
                className={`flex shrink-0 items-center gap-3 px-3 py-2.5 text-sm transition-colors ${isActive ? "bg-olive text-ivory" : "text-ivory/70 hover:bg-ivory/10 hover:text-ivory"}`}>
                <Icon size={17} strokeWidth={1.6} /> {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto hidden border-t border-ivory/10 px-5 py-4 lg:block">
          <p className="truncate text-sm">{user.name}</p>
          <p className="truncate text-xs text-ivory/55">{user.email} · {user.role}</p>
          <form action={logoutAction} className="mt-3">
            <button className="flex items-center gap-2 text-sm text-ivory/75 hover:text-gold">
              <LogOut size={15} /> Sign out
            </button>
          </form>
          <Link href="/" className="mt-2 flex items-center gap-2 text-sm text-ivory/55 hover:text-gold">
            <Mail size={15} className="hidden" /> View storefront
          </Link>
        </div>
      </aside>
      <div className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</div>
    </div>
  );
}

export function AdminHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="mb-7">
      <h1 className="display text-4xl md:text-5xl">{title}</h1>
      {sub && <p className="mt-2 max-w-2xl text-sm leading-6 text-charcoal/65">{sub}</p>}
      <div className="rule mt-5 w-20" />
    </header>
  );
}

export function NotConfigured() {
  return (
    <section className="mx-auto flex min-h-[82vh] max-w-3xl flex-col items-start justify-center px-5 pb-24 pt-16">
      <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park admin</p>
      <h1 className="display mt-6 text-6xl leading-none">Database not<br />configured yet.</h1>
      <div className="rule my-9 w-24" />
      <div className="max-w-xl space-y-4 leading-8 text-charcoal/70">
        <p>The admin dashboard needs the PostgreSQL database. There is no demo login and no fake data.</p>
        <ol className="list-decimal space-y-2 pl-5 text-sm leading-7">
          <li>Create a <strong>new</strong> Supabase project (recommended).</li>
          <li>Fill <code>DATABASE_URL</code> / <code>DIRECT_URL</code> in <code>.env.local</code> yourself — never send them in chat.</li>
          <li>Run <code>npm run db:deploy</code> then <code>npm run db:seed</code>.</li>
          <li>Create the first admin: <code>ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run admin:create</code></li>
          <li>Sign in at <code>/admin/login</code>.</li>
        </ol>
        <p className="text-sm">Full guide: <code>docs/phase-7-admin.md</code></p>
      </div>
    </section>
  );
}
