import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { formatPaisa } from "@/lib/orders/pricing";
import { STATUS_LABELS, type OrderStatus } from "@/lib/orders/service";
import type { OrderView as OrderViewData } from "@/lib/orders/repository";

const FLOW: OrderStatus[] = ["PENDING", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "COMPLETED"];

export const dhakaTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short",
  }).format(new Date(iso));

export function OrderView({ order, confirmation = false, fixture = false }: {
  order: OrderViewData; confirmation?: boolean; fixture?: boolean;
}) {
  const flow = order.fulfillment === "PICKUP" ? FLOW.filter((s) => s !== "OUT_FOR_DELIVERY") : FLOW;
  const currentIdx = flow.indexOf(order.status);
  return (
    <div className="pt-20">
      <section className="mx-auto max-w-3xl px-5 pb-28 pt-14 md:pt-20">
        {fixture && <p className="mb-6 border border-gold/60 bg-cream/70 px-4 py-3 text-sm">Preview fixture with sample data — not a real order.</p>}
        {confirmation && (
          <>
            <CheckCircle2 className="text-olive" size={40} strokeWidth={1.2} />
            <h1 className="display mt-5 text-6xl leading-none">Order received.</h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-charcoal/65">
              Thank you, {order.customerName.split(" ")[0]}. Your order is saved and pending
              restaurant confirmation — it is not confirmed yet. Keep this page or your
              order number to track it.
            </p>
          </>
        )}
        {!confirmation && <h1 className="display text-6xl leading-none">Order {order.orderNumber}</h1>}

        <div className="mt-10 border border-gold/50 bg-cream/50 p-6 md:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-sm uppercase tracking-[.2em] text-charcoal/60">
              {order.orderNumber} · {order.fulfillment === "DELIVERY" ? "Delivery" : "Pickup"}
            </p>
            <p className="display text-3xl">{STATUS_LABELS[order.status]}</p>
          </div>
          <p className="mt-2 text-xs text-charcoal/55">
            Placed {dhakaTime(order.createdAt)} (Asia/Dhaka) · Updated {dhakaTime(order.updatedAt)}
          </p>

          {order.status === "CANCELLED" ? (
            <p role="alert" className="mt-6 border border-red-800/30 bg-red-50 px-4 py-3 text-sm text-red-900">
              This order was cancelled. If you paid online, any refund follows the payment provider process.
            </p>
          ) : (
            <ol className="mt-8 space-y-0" aria-label="Order status">
              {flow.map((s, i) => (
                <li key={s} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-[11px] ${
                      i < currentIdx ? "border-olive bg-olive text-ivory"
                      : i === currentIdx ? "border-gold bg-gold text-charcoal"
                      : "border-charcoal/25 text-charcoal/40"}`}>{i + 1}</span>
                    {i < flow.length - 1 && <span className={`h-8 w-px ${i < currentIdx ? "bg-olive" : "bg-charcoal/15"}`} />}
                  </div>
                  <p className={`pb-8 text-sm uppercase tracking-[.14em] ${i === currentIdx ? "font-semibold" : i < currentIdx ? "text-charcoal/70" : "text-charcoal/40"}`}>
                    {STATUS_LABELS[s]}
                  </p>
                </li>
              ))}
            </ol>
          )}

          <h2 className="display mt-2 text-3xl">Items</h2>
          <ul className="mt-4 space-y-3">
            {order.items.map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3 text-sm">
                <span>
                  <span className="font-medium">{i.quantity} × {i.name}</span>
                  <span className="block text-xs text-charcoal/55">
                    {[i.variant, ...i.addOns].filter(Boolean).join(" · ") || "As served"} · {formatPaisa(i.unitPricePaisa)} each
                  </span>
                </span>
                <span>{formatPaisa(i.lineTotalPaisa)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-charcoal/12 pt-4 text-sm">
            <div className="flex justify-between py-1"><span className="text-charcoal/65">Subtotal</span><span>{formatPaisa(order.subtotalPaisa)}</span></div>
            {order.discountPaisa > 0 && <div className="flex justify-between py-1"><span className="text-charcoal/65">Discount</span><span>−{formatPaisa(order.discountPaisa)}</span></div>}
            <div className="flex justify-between py-1"><span className="text-charcoal/65">{order.fulfillment === "DELIVERY" ? "Delivery fee" : "Pickup"}</span><span>{order.deliveryFeePaisa ? formatPaisa(order.deliveryFeePaisa) : "Free"}</span></div>
            <div className="mt-2 flex justify-between border-t border-charcoal/12 pt-3 text-lg"><span className="uppercase tracking-[.14em]">Total</span><strong>{formatPaisa(order.totalPaisa)}</strong></div>
            <p className="mt-3 text-xs leading-6 text-charcoal/55">
              Payment: {order.paymentMethod ?? "—"} · {order.paymentStatus ?? "—"}
              {order.paymentMethod === "COD" && order.paymentStatus === "UNPAID" ? " — pay on delivery/pickup." : ""}
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/menu" className="btn btn-dark">Back to menu</Link>
          <Link href="/orders/track" className="btn border border-charcoal/30 hover:border-gold">Track another order</Link>
        </div>
      </section>
    </div>
  );
}
