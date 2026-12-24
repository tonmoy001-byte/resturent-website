import type { Metadata } from "next";
import { ReservationLookupForm } from "@/components/reservations/lookup-form";
export const metadata: Metadata = { title: "Find your reservation", robots: { index: false, follow: false } };
export default function Page() { return <ReservationLookupForm />; }
