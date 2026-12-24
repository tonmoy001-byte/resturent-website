import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { badge } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, getCustomerAdmin } from "@/lib/admin/queries";
import { formatPaisa } from "@/lib/orders/pricing";

export const metadata = { title: "Admin · Customer", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminCustomerPage({ params }: { params: Promise<{ phone: string }> }) {
  const { configured, user } = await adminPage("customers.view");
  if (!configured || !user) return <NotConfigured />;
  const { phone } = await params;
  const customer = await getCustomerAdmin(decodeURIComponent(phone));
  if (!customer) notFound();
  const card = "border border-charcoal/15 bg-ivory p-5";
  return (
    <AdminShell user={user} active="/admin/customers">
      <AdminHeader title={customer.name} sub={customer.phone} />
      <Link href="/admin/customers" className="mb-5 inline-block text-sm text-olive underline">← All customers</Link>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Order history</h2>
          {customer.orders.length ? (
            <ul className="space-y-3 text-sm">
              {customer.orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-2 border-b border-charcoal/5 pb-2">
                  <Link href={`/admin/orders/${o.id}`} className="font-medium text-olive hover:underline">{o.orderNumber}</Link>
                  {badge(o.status.replaceAll("_", " "))}
                  <span className="ml-auto">{formatPaisa(o.totalPaisa)}</span>
                  <span className="w-full text-xs text-charcoal/50">{dhakaFmt(o.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No orders.</p>}
        </section>
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Reservations</h2>
          {customer.reservations.length ? (
            <ul className="space-y-3 text-sm">
              {customer.reservations.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-2 border-b border-charcoal/5 pb-2">
                  <span className="font-medium">{r.reference}</span>
                  {badge(r.status)}
                  <span className="ml-auto text-charcoal/60">{r.date} {r.time} · {r.guests} guests</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No reservations.</p>}
        </section>
      </div>
    </AdminShell>
  );
}
