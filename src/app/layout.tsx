import type { Metadata } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";
import { SiteNav } from "@/components/layout/site-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { CartProvider } from "@/components/cart/cart-provider";
import { SAMPLE_IMAGES } from "../lib/sample-images";
import { SITE_URL } from "@/lib/site";

const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-cormorant", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Food Park — Fine Dining in Bangladesh", template: "%s · Food Park" },
  description: "Food Park is a premium fine-dining restaurant in Bangladesh. Explore the menu, reserve your table, and order online.",
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: { title: "Food Park", description: "An artful expression of taste.", type: "website", images: [SAMPLE_IMAGES["hero-fallback.jpg"]] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable}`}>
      <body>
        <CartProvider>
          <SiteNav />
          <main>{children}</main>
          <SiteFooter />
        </CartProvider>
      </body>
    </html>
  );
}
