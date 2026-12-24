import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReservationView } from "@/components/reservations/reservation-view";
import { hashToken, timingSafeEqualHex } from "@/lib/orders/service";
import { getReservationById } from "@/lib/reservations/repository";

export const metadata: Metadata = { title: "Your reservation", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Confirmation + tracking via unguessable token (hash stored at rest).
// Wrong/missing token is a generic 404 — ids alone reveal nothing.
export default async function Page({
  params, searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ id }, { token }] = await Promise.all([params, searchParams]);
  if (!token) notFound();
  const row = await getReservationById(id).catch(() => null);
  if (!row?.trackingTokenHash || !timingSafeEqualHex(hashToken(token), row.trackingTokenHash))
    notFound();
  const { trackingTokenHash: _hash, customerPhone: _phone, ...view } = row;
  return <ReservationView initial={view} token={token} />;
}
