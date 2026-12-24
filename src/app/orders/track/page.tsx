import type { Metadata } from "next";
import { TrackForm } from "@/components/orders/track-form";
export const metadata: Metadata = { title: "Track your order" };
export default function Page() { return <TrackForm />; }
