import Link from "next/link";
import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { FilterField, FilterForm, Pagination, StatusActions } from "@/components/admin/widgets";
import { badge, filterInputCls } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, listOrders } from "@/lib/admin/queries";
import { updateOrderStatus } from "@/lib/admin/actions-ops";
import { ORDER_STATUSES, STATUS_LABELS, canTransition, type OrderStatus } from "@/lib/orders/service";
import { formatPaisa } from "@/lib/orders/pricing";

export const metadata = { title: "Admin · Orders", robots: { index: false } };
export const dynamic = "force-dynamic";

const nextOptions = (status: string) =>
  ORDER_STATUSES.filter((s) => canTransition(status as OrderStatus, s)).map((s) => ({
    value: s, label: STATUS_LABELS[s],
    needsReason: s === "CANCELLED", danger: s === "CANCELLED",
  }));

export default async function AdminOrdersPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { configured, user } = await adminPage("orders.view");
  if (!configured || !user) return <NotConfigured />;
  const sp = await searchParams;
  const { rows, page, pages, total } = await listOrders(sp);
  return (
    <AdminShell user={user} active="/admin/orders">
      <AdminHeader title="Orders" sub={`${total} order(s). Status flow is enforced server-side; completing a COD order marks cash paid automatically.`} />
      <FilterForm>
        <FilterField label="Search">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Order no, name, phone" className={filterInputCls} />
        </FilterField>
        <FilterField label="Status">
          <select name="status" defaultValue={sp.status ?? ""} className={filterInputCls}>
            <option value="">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </FilterField>
        <FilterField label="Payment">
          <select name="payment" defaultValue={sp.payment ?? ""} className={filterInputCls}>
            <option value="">Any payment</option>
            {["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"].map((s) =>
              <option key={s} value={s}>{s.replaceAll("_", " ")}</option>)}
          </select>
        </FilterField>
        <FilterField label="From (Dhaka)">
          <input type="date" name="from" defaultValue={sp.from ?? ""} className={filterInputCls} />
        </FilterField>
        <FilterField label="To (Dhaka)">
          <input type="date" name="to" defaultValue={sp.to ?? ""} className={filterInputCls} />
        </FilterField>
      </FilterForm>
      <section className="border border-charcoal/15 bg-ivory">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-charcoal/55">No orders match. New orders appear here as customers check out.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-charcoal/10 text-[11px] uppercase tracking-[.16em] text-charcoal/55">
                  <th className="px-4 py-3 font-medium">Order</th><th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Total</th><th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Placed</th>
                  <th className="px-4 py-3 font-medium">Move to</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="border-b border-charcoal/5 hover:bg-cream/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/orders/${o.id}`} className="font-medium text-olive hover:underline">{o.orderNumber}</Link>
                      <p className="text-xs text-charcoal/50">{o.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"} · {o.itemCount} item(s)</p>
                    </td>
                    <td className="px-4 py-3">{o.customerName}<p className="text-xs text-charcoal/50">{o.customerPhone}</p></td>
                    <td className="px-4 py-3">{formatPaisa(o.totalPaisa)}</td>
                    <td className="px-4 py-3">{o.paymentMethod ?? "—"}<p className="text-xs text-charcoal/50">{(o.paymentStatus ?? "").replaceAll("_", " ")}</p></td>
                    <td className="px-4 py-3">{badge(STATUS_LABELS[o.status as OrderStatus], o.status === "PENDING" ? "gold" : o.status === "CANCELLED" ? "red" : o.status === "COMPLETED" ? "olive" : "grey")}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-charcoal/60">{dhakaFmt(o.createdAt)}</td>
                    <td className="px-4 py-3"><StatusActions id={o.id} options={nextOptions(o.status)} action={updateOrderStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Pagination base="/admin/orders" page={page} pages={pages} params={sp} />
    </AdminShell>
  );
}
