import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { StatusActions } from "@/components/admin/widgets";
import { badge } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, getOrderAdmin } from "@/lib/admin/queries";
import { updateOrderStatus, updatePaymentStatus } from "@/lib/admin/actions-ops";
import { canSetPaymentStatus, type PaymentStatus } from "@/lib/admin/logic";
import { hasPermission } from "@/lib/auth/permissions";
import { ORDER_STATUSES, STATUS_LABELS, canTransition, type OrderStatus } from "@/lib/orders/service";
import { formatPaisa } from "@/lib/orders/pricing";

export const metadata = { title: "Admin · Order detail", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { configured, user } = await adminPage("orders.view");
  if (!configured || !user) return <NotConfigured />;
  const { id } = await params;
  const order = await getOrderAdmin(id);
  if (!order) notFound();
  const canPayment = hasPermission(user.role, "orders.payment");
  const statusOptions = ORDER_STATUSES
    .filter((s) => canTransition(order.status as OrderStatus, s))
    .map((s) => ({ value: s, label: STATUS_LABELS[s], needsReason: s === "CANCELLED", danger: s === "CANCELLED" }));
  const card = "border border-charcoal/15 bg-ivory p-5";
  return (
    <AdminShell user={user} active="/admin/orders">
      <AdminHeader title={order.orderNumber} sub={`Placed ${dhakaFmt(order.createdAt)} (Asia/Dhaka) · ${order.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"}${order.couponCode ? ` · Coupon ${order.couponCode}` : ""}`} />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        {badge(STATUS_LABELS[order.status as OrderStatus], order.status === "PENDING" ? "gold" : "grey")}
        <StatusActions id={order.id} options={statusOptions} action={updateOrderStatus} />
        <Link href={`/admin/orders/${order.id}/print`} target="_blank" className="btn border border-charcoal/30 !px-4 !py-2 !text-[11px]">Print receipt</Link>
        <Link href="/admin/orders" className="text-sm text-olive underline">← All orders</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <section className={`${card} lg:col-span-2`}>
          <h2 className="display mb-4 text-2xl">Items (snapshot)</h2>
          <ul className="divide-y divide-charcoal/5 text-sm">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-4 py-3">
                <span>
                  {i.quantity} × {i.name}{i.variant ? ` (${i.variant})` : ""}
                  {i.addOns.length > 0 && (
                    <span className="block text-xs text-charcoal/55">
                      + {i.addOns.map((a) => `${a.name} ${formatPaisa(a.pricePaisa)}`).join(", ")}
                    </span>
                  )}
                  <span className="block text-xs text-charcoal/45">{formatPaisa(i.unitPricePaisa)} each</span>
                </span>
                <span>{formatPaisa(i.lineTotalPaisa)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-charcoal/10 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-charcoal/60">Subtotal</dt><dd>{formatPaisa(order.subtotalPaisa)}</dd></div>
            <div className="flex justify-between"><dt className="text-charcoal/60">Delivery fee</dt><dd>{formatPaisa(order.deliveryFeePaisa)}</dd></div>
            <div className="flex justify-between"><dt className="text-charcoal/60">Discount</dt><dd>−{formatPaisa(order.discountPaisa)}</dd></div>
            <div className="flex justify-between text-base font-medium"><dt>Total</dt><dd>{formatPaisa(order.totalPaisa)}</dd></div>
          </dl>
        </section>
        <div className="space-y-4">
          <section className={card}>
            <h2 className="display mb-3 text-2xl">Customer</h2>
            <p className="text-sm leading-7">
              {order.customerName}<br />{order.customerPhone}
              {order.customerEmail && <><br />{order.customerEmail}</>}
              {order.address && <><br />{order.address}, {order.area}, {order.city}</>}
              {order.instructions && <><br /><span className="text-charcoal/60">Instructions: {order.instructions}</span></>}
              {order.notes && <><br /><span className="text-charcoal/60">Notes: {order.notes}</span></>}
            </p>
          </section>
          <section className={card}>
            <h2 className="display mb-3 text-2xl">Payments</h2>
            {order.payments.map((p) => {
              const targets = (["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"] as PaymentStatus[])
                .filter((t) => canSetPaymentStatus(p.method, p.status as PaymentStatus, t).ok)
                .map((t) => ({
                  value: t, label: t.replaceAll("_", " "),
                  needsReason: t.includes("REFUNDED"), danger: t.includes("REFUNDED") || t === "FAILED",
                }));
              return (
                <div key={p.id} className="border-b border-charcoal/5 py-3 text-sm last:border-0">
                  <p>{p.method} · {formatPaisa(p.amountPaisa)} · {badge(p.status.replaceAll("_", " "), p.status === "PAID" ? "olive" : p.status === "REFUNDED" ? "red" : "gold")}</p>
                  {p.providerRef && <p className="mt-1 text-xs text-charcoal/50">Provider ref: {p.providerRef}</p>}
                  {p.paidAt && <p className="mt-1 text-xs text-charcoal/50">Paid {dhakaFmt(p.paidAt)}</p>}
                  {canPayment ? (
                    <div className="mt-2">
                      <StatusActions id={p.id} options={targets}
                        action={async (csrf, paymentId, next, reason) => {
                          "use server";
                          return updatePaymentStatus(csrf, order.id, paymentId, next, reason);
                        }} />
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-charcoal/50">Payment changes need an admin.</p>
                  )}
                </div>
              );
            })}
            <p className="mt-2 text-xs leading-5 text-charcoal/50">
              Online payments become PAID only through a verified provider webhook — never manually.
              COD can be marked paid when cash is collected; refunds need a reason.
            </p>
          </section>
        </div>
      </div>
    </AdminShell>
  );
}
