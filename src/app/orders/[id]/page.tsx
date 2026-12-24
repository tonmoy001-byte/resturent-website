import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderView } from "@/components/orders/order-view";
import { getOrderById } from "@/lib/orders/repository";
import { hashToken, timingSafeEqualHex } from "@/lib/orders/service";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Confirmation + tracking via unguessable token (hash stored at rest).
// Wrong/missing token is a generic 404 — order ids alone reveal nothing.
export default async function Page({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ id }, { token }] = await Promise.all([params, searchParams]);
  if (!token) notFound();
  const order = await getOrderById(id).catch(() => null);
  if (!order?.trackingTokenHash || !timingSafeEqualHex(hashToken(token), order.trackingTokenHash))
    notFound();
  const { trackingTokenHash: _hash, ...view } = order;
  return (
    <>
      <OrderView order={view} confirmation />
      <p className="sr-only">Order tracking link. <Link href="/orders/track">Track by order number</Link></p>
    </>
  );
}
