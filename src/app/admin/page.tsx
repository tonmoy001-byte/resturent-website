import Link from "next/link";
import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { badge } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, getDashboard } from "@/lib/admin/queries";
import { formatPaisa } from "@/lib/orders/pricing";

export const metadata = { title: "Admin dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";
const card = "border border-charcoal/15 bg-ivory p-5";
const label = "text-[11px] uppercase tracking-[.2em] text-charcoal/55";
const big = "display mt-2 text-4xl";

export default async function AdminDashboardPage() {
  const { configured, user } = await adminPage("dashboard.view");
  if (!configured || !user) return <NotConfigured />;
  const d = await getDashboard();
  return (
    <AdminShell user={user} active="/admin">
      <AdminHeader title="Dashboard" sub={`Asia/Dhaka today: ${d.dateStr}. Revenue "paid" counts only orders whose latest payment is PAID; gross excludes cancelled; pending is still to collect (incl. COD).`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className={card}><p className={label}>Orders today</p><p className={big}>{d.todayOrders}</p>
          <p className="mt-1 text-sm text-charcoal/55">{d.totalOrders} total · <Link href="/admin/orders?status=PENDING" className="text-olive underline">{d.pendingOrders} pending</Link></p></div>
        <div className={card}><p className={label}>Reservations</p><p className={big}>{d.totalReservations}</p>
          <p className="mt-1 text-sm text-charcoal/55"><Link href="/admin/reservations?status=PENDING" className="text-olive underline">{d.pendingReservations} pending review</Link></p></div>
        <div className={card}><p className={label}>Revenue paid</p><p className={big}>{formatPaisa(d.revenue.paidPaisa)}</p>
          <p className="mt-1 text-sm text-charcoal/55">Gross {formatPaisa(d.revenue.grossPaisa)}</p></div>
        <div className={card}><p className={label}>Pending collection</p><p className={big}>{formatPaisa(d.revenue.pendingPaisa)}</p>
          <p className="mt-1 text-sm text-charcoal/55">Refunded {formatPaisa(d.revenue.refundedPaisa)}</p></div>
      </div>
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Popular dishes</h2>
          {d.popular.length ? (
            <ul className="space-y-3 text-sm">
              {d.popular.map((p) => (
                <li key={p.name} className="flex items-baseline justify-between gap-3 border-b border-charcoal/5 pb-2">
                  <span>{p.name}</span>
                  <span className="text-charcoal/55">{p.quantity} sold · {formatPaisa(p.revenuePaisa)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No orders yet — popular dishes will appear here.</p>}
        </section>
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Recent orders</h2>
          {d.recentOrders.length ? (
            <ul className="space-y-3 text-sm">
              {d.recentOrders.map((o) => (
                <li key={o.id} className="border-b border-charcoal/5 pb-2">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium text-olive hover:underline">{o.orderNumber}</Link>
                  <span className="ml-2">{badge(o.status.replaceAll("_", " "), o.status === "PENDING" ? "gold" : "grey")}</span>
                  <p className="mt-0.5 text-charcoal/55">{o.customerName} · {formatPaisa(o.totalPaisa)} · {dhakaFmt(o.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No orders yet.</p>}
        </section>
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Upcoming reservations</h2>
          {d.upcomingReservations.length ? (
            <ul className="space-y-3 text-sm">
              {d.upcomingReservations.map((r) => (
                <li key={r.id} className="border-b border-charcoal/5 pb-2">
                  <span className="font-medium">{r.reference}</span>
                  <span className="ml-2">{badge(r.status, r.status === "PENDING" ? "gold" : "olive")}</span>
                  <p className="mt-0.5 text-charcoal/55">{r.customerName} · {r.guests} guests · {r.date} {r.time}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No upcoming reservations.</p>}
        </section>
      </div>
      <section className={`${card} mt-6`}>
        <h2 className="display mb-4 text-2xl">Recent activity</h2>
        {d.recentAudit.length ? (
          <ul className="space-y-2 text-sm">
            {d.recentAudit.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-3 border-b border-charcoal/5 pb-2">
                <code className="text-olive">{a.action}</code>
                <span className="text-charcoal/55">{a.entity}{a.entityId ? ` · ${a.entityId.slice(0, 10)}…` : ""}</span>
                <span className="text-charcoal/55">by {a.actor}</span>
                <span className="ml-auto text-charcoal/45">{dhakaFmt(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-charcoal/55">No activity yet. Every admin change is audit-logged here.</p>}
      </section>
    </AdminShell>
  );
}
