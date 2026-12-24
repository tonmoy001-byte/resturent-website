import { notFound } from "next/navigation";
import { NotConfigured } from "@/components/admin/admin-shell";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, getOrderAdmin } from "@/lib/admin/queries";
import { STATUS_LABELS, type OrderStatus } from "@/lib/orders/service";
import { formatPaisa } from "@/lib/orders/pricing";

export const metadata = { title: "Receipt", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PrintReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { configured, user } = await adminPage("orders.view");
  if (!configured || !user) return <NotConfigured />;
  const { id } = await params;
  const order = await getOrderAdmin(id);
  if (!order) notFound();
  return (
    <section className="mx-auto max-w-md bg-white p-8 text-sm text-black print:p-0">
      <h1 className="display text-center text-3xl">Food Park</h1>
      <p className="mt-1 text-center text-xs uppercase tracking-[.25em]">Order receipt</p>
      <div className="my-5 border-t border-dashed border-black/40" />
      <p>Order: <strong>{order.orderNumber}</strong></p>
      <p>Placed: {dhakaFmt(order.createdAt)} (Asia/Dhaka)</p>
      <p>Status: {STATUS_LABELS[order.status as OrderStatus]} · {order.fulfillment}</p>
      <p>Customer: {order.customerName} · {order.customerPhone}</p>
      {order.address && <p>Address: {order.address}, {order.area}, {order.city}</p>}
      <div className="my-5 border-t border-dashed border-black/40" />
      <ul className="space-y-2">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-4">
            <span>{i.quantity} × {i.name}{i.variant ? ` (${i.variant})` : ""}
              {i.addOns.length > 0 && <span className="block text-xs">+ {i.addOns.map((a) => a.name).join(", ")}</span>}
            </span>
            <span>{formatPaisa(i.lineTotalPaisa)}</span>
          </li>
        ))}
      </ul>
      <div className="my-5 border-t border-dashed border-black/40" />
      <p className="flex justify-between"><span>Subtotal</span><span>{formatPaisa(order.subtotalPaisa)}</span></p>
      <p className="flex justify-between"><span>Delivery</span><span>{formatPaisa(order.deliveryFeePaisa)}</span></p>
      <p className="flex justify-between"><span>Discount</span><span>−{formatPaisa(order.discountPaisa)}</span></p>
      <p className="mt-2 flex justify-between text-base font-bold"><span>Total</span><span>{formatPaisa(order.totalPaisa)}</span></p>
      <p className="mt-3">
        Payment: {order.payments[0]?.method ?? "—"} · {(order.payments[0]?.status ?? "").replaceAll("_", " ")}
      </p>
      <p className="mt-6 text-center text-xs">Thank you for dining with Food Park.</p>
      <p className="mt-4 text-center print:hidden">
        <span className="text-xs text-black/50">Use your browser Print (Ctrl/Cmd+P) for paper/PDF.</span>
      </p>
    </section>
  );
}
