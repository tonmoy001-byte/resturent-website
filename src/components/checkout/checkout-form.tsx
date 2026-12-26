"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Banknote, CreditCard, ShieldCheck, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatBDT } from "@/lib/menu/filters";
import { normalizeBdPhone } from "@/lib/orders/validation";
import { useValidatedTotals } from "./use-validated-totals";
import { TotalsSummary } from "./totals-summary";

const formSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your name").max(80),
  customerPhone: z.string().trim().refine((v) => normalizeBdPhone(v) !== null, "Enter a valid Bangladeshi mobile number (01…)"),
  customerEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
  address: z.string().trim().max(300),
  area: z.string().trim().max(80),
  city: z.string().trim().max(80),
  instructions: z.string().trim().max(300),
  notes: z.string().trim().max(300),
  paymentMethod: z.enum(["cod", "bkash", "sslcommerz"]),
  website: z.string().max(200),
});
type FormValues = z.infer<typeof formSchema>;

const inputCls = "w-full border border-charcoal/25 bg-transparent px-4 py-3 focus:border-gold focus:outline-none aria-[invalid=true]:border-red-700";
const labelCls = "mb-2 block text-xs uppercase tracking-[.2em] text-charcoal/60";
const errCls = "mt-2 text-sm text-red-800";

export function CheckoutForm({ fixture = false, fixtureLines }: { fixture?: boolean; fixtureLines?: import("@/lib/cart/cart").CartLine[] }) {
  const router = useRouter();
  const cart = useCart();
  const lines = fixtureLines ?? cart.lines;
  const subtotal = fixtureLines ? fixtureLines.reduce((s, l) => s + l.unitPriceEstimate * l.quantity, 0) : cart.subtotal;
  const { fulfillment, setFulfillment, couponCode, clear } = cart;
  const { totals, checking } = useValidatedTotals(lines, fulfillment, couponCode);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // One idempotency key per checkout attempt, persisted so a refresh or
  // double-tap replays instead of duplicating the order.
  const [idempotencyKey, setIdempotencyKey] = useState("");
  useEffect(() => {
    try {
      let key = sessionStorage.getItem("food-park-checkout-key");
      if (!key) { key = crypto.randomUUID(); sessionStorage.setItem("food-park-checkout-key", key); }
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIdempotencyKey(key);
    } catch { setIdempotencyKey(crypto.randomUUID()); }
  }, []);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      customerName: "", customerPhone: "", customerEmail: "",
      address: "", area: "", city: "", instructions: "", notes: "",
      paymentMethod: "cod", website: "",
    },
  });
  const { register, handleSubmit, control, setError, formState: { errors } } = form;
  const paymentMethod = useWatch({ control, name: "paymentMethod" });

  const onSubmit = async (values: FormValues) => {
    if (submitting) return;
    if (fulfillment === "delivery") {
      let valid = true;
      if (values.address.trim().length < 10) { setError("address", { message: "Please enter your full delivery address" }); valid = false; }
      if (!values.area.trim()) { setError("area", { message: "Please enter your area" }); valid = false; }
      if (!values.city.trim()) { setError("city", { message: "Please enter your city" }); valid = false; }
      if (!valid) return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values, fulfillment, couponCode,
          lines: lines.map((l) => ({ slug: l.slug, variantId: l.variantId, addOnIds: l.addOnIds, quantity: l.quantity })),
          idempotencyKey: idempotencyKey || crypto.randomUUID(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.trackingUrl) {
        try { sessionStorage.removeItem("food-park-checkout-key"); } catch { /* ignore */ }
        clear();
        if (data.paymentRedirectUrl) { window.location.assign(data.paymentRedirectUrl); return; }
        router.push(data.trackingUrl);
        return;
      }
      if (Array.isArray(data.issues))
        for (const issue of data.issues)
          if (issue.path in values) setError(issue.path as keyof FormValues, { message: issue.message });
      setServerError(data.error ?? "We could not place your order. Nothing was charged — please try again.");
      if (data.trackingUrl) setServerError(`${data.error} Track it: ${data.trackingUrl}`);
    } catch {
      setServerError("Network error. Your order may not have been placed — please check tracking before ordering again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (lines.length === 0)
    return (
      <div className="pt-20"><section className="mx-auto max-w-3xl px-5 pb-28 pt-14 text-center md:pt-20">
        <ShoppingBag className="mx-auto mb-5 text-gold-deep" size={40} strokeWidth={1.1} />
        <h1 className="display text-5xl">Your cart is empty.</h1>
        <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-charcoal/60">Add a dish from the menu before checking out.</p>
        <Link href="/menu" className="btn btn-dark mt-8">Explore the menu</Link>
      </section></div>
    );

  const field = (name: keyof FormValues, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={name} className={labelCls}>{label}</label>
      <input id={name} className={inputCls} aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined} {...props} {...register(name)} />
      {errors[name] && <p id={`${name}-error`} role="alert" className={errCls}>{errors[name]?.message}</p>}
    </div>
  );

  return (
    <div className="pt-20">
      <section className="mx-auto max-w-6xl px-5 pb-36 pt-14 md:px-10 md:pb-28 md:pt-20">
        <p className="text-xs uppercase tracking-[.35em] text-gold-deep">Food Park</p>
        <h1 className="display mt-5 text-6xl leading-none md:text-7xl">Checkout</h1>
        {fixture && <p className="mt-4 border border-gold/60 bg-cream/70 px-4 py-3 text-sm">Preview fixture with sample items — not a real order.</p>}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-12 grid gap-12 lg:grid-cols-[1fr_380px]">
          <div className="space-y-12">
            <fieldset>
              <legend className="display text-3xl">Your details</legend>
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                {field("customerName", "Full name", { autoComplete: "name", placeholder: "Your name" })}
                {field("customerPhone", "Mobile number", { autoComplete: "tel", inputMode: "tel", placeholder: "01XXXXXXXXX" })}
                <div className="sm:col-span-2">
                  {field("customerEmail", "Email (optional, for confirmation)", { autoComplete: "email", inputMode: "email", placeholder: "you@example.com" })}
                </div>
              </div>
            </fieldset>

            <fieldset>
              <legend className="display text-3xl">Delivery or pickup</legend>
              <div className="mt-6 grid grid-cols-2 border border-charcoal/20" role="radiogroup" aria-label="Fulfillment">
                {(["delivery", "pickup"] as const).map((f) => (
                  <button key={f} type="button" role="radio" aria-checked={fulfillment === f}
                    onClick={() => setFulfillment(f)}
                    className={`py-3.5 text-sm uppercase tracking-[.16em] transition ${fulfillment === f ? "bg-olive text-ivory" : "hover:bg-cream"}`}>
                    {f}
                  </button>
                ))}
              </div>
              {fulfillment === "delivery" ? (
                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                  <div className="sm:col-span-2">{field("address", "Delivery address", { autoComplete: "street-address", placeholder: "House, road, block…" })}</div>
                  {field("area", "Area", { placeholder: "e.g. Dhanmondi" })}
                  {field("city", "City", { autoComplete: "address-level2", placeholder: "e.g. Dhaka" })}
                  <div className="sm:col-span-2">{field("instructions", "Delivery instructions (optional)", { placeholder: "Gate, floor, landmark…" })}</div>
                </div>
              ) : (
                <p className="mt-6 border border-gold/50 bg-cream/60 px-5 py-4 text-sm leading-7">
                  Pickup from Food Park. Address and opening hours will be confirmed by the restaurant
                  (placeholder until published).
                </p>
              )}
              <div className="mt-6">{field("notes", "Order notes (optional)", { placeholder: "Less spicy, no coriander…" })}</div>
            </fieldset>

            <fieldset>
              <legend className="display text-3xl">Payment</legend>
              <div className="mt-6 space-y-3">
                <label className={`flex cursor-pointer items-start gap-4 border px-5 py-4 ${paymentMethod === "cod" ? "border-olive bg-cream/70" : "border-charcoal/20"}`}>
                  <input type="radio" value="cod" className="mt-1 accent-[#303d2f]" {...register("paymentMethod")} />
                  <Banknote className="mt-0.5 shrink-0 text-olive" size={20} />
                  <span>
                    <span className="block font-medium">Cash on {fulfillment === "delivery" ? "delivery" : "pickup"}</span>
                    <span className="mt-1 block text-sm text-charcoal/60">Pay when your food arrives. The restaurant confirms your order first.</span>
                  </span>
                </label>
                {(["bkash", "sslcommerz"] as const).map((m) => (
                  <label key={m} className={`flex cursor-pointer items-start gap-4 border px-5 py-4 ${paymentMethod === m ? "border-olive bg-cream/70" : "border-charcoal/20"}`}>
                    <input type="radio" value={m} className="mt-1 accent-[#303d2f]" {...register("paymentMethod")} />
                    <CreditCard className="mt-0.5 shrink-0 text-olive" size={20} />
                    <span>
                      <span className="block font-medium">{m === "bkash" ? "bKash" : "Card / mobile banking (SSLCommerz)"}</span>
                      <span className="mt-1 block text-sm text-charcoal/60">
                        Available once merchant credentials are configured — until then this option
                        will not place or charge an order.
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Honeypot */}
            <div className="hidden" aria-hidden="true">
              <label>Website<input tabIndex={-1} autoComplete="off" {...register("website")} /></label>
            </div>

            {serverError && (
              <p role="alert" className="border border-red-800/40 bg-red-50 px-5 py-4 text-sm leading-7 text-red-900">{serverError}</p>
            )}
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="border border-gold/50 bg-cream/50 p-6">
              <h2 className="display text-3xl">Your order</h2>
              <ul className="mt-5 space-y-4">
                {lines.map((l) => (
                  <li key={l.key} className="flex justify-between gap-3 text-sm">
                    <span>
                      <span className="font-medium">{l.quantity} × {l.name}</span>
                      {l.isSample && <span className="ml-2 text-[10px] uppercase tracking-[.16em] text-gold-deep">Sample</span>}
                      <span className="block text-xs text-charcoal/55">{[l.variantName, ...l.addOnNames].filter(Boolean).join(" · ") || "As served"}</span>
                    </span>
                    <span>{formatBDT(l.unitPriceEstimate * l.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-charcoal/12 pt-2">
                <TotalsSummary totals={totals} checking={checking} estimate={subtotal} fulfillment={fulfillment} />
              </div>
              <button type="submit" disabled={submitting || checking || !totals?.allValid || totals.belowMinimum}
                className="btn btn-dark mt-6 w-full disabled:cursor-not-allowed disabled:opacity-45">
                {submitting ? "Placing order…" : totals ? `Place order · ${formatBDT(totals.total)}` : "Place order"}
              </button>
              <p className="mt-4 flex items-start gap-2 text-xs leading-6 text-charcoal/55">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-olive" />
                Totals are confirmed on the server. If ordering is not connected yet,
                we will tell you plainly — no fake confirmation.
              </p>
              <Link href="/cart" className="mt-4 block text-center text-sm uppercase tracking-[.16em] text-olive hover:text-gold-deep-deep">Back to cart</Link>
            </div>
          </aside>

          {/* Mobile sticky summary */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-gold/50 bg-ivory/95 px-5 py-3 backdrop-blur lg:hidden">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[.18em] text-charcoal/55">Total</p>
                <p className="text-lg font-semibold">{totals ? formatBDT(totals.total) : formatBDT(subtotal)}</p>
              </div>
              <button type="submit" disabled={submitting || checking || !totals?.allValid || totals.belowMinimum}
                className="btn btn-dark disabled:cursor-not-allowed disabled:opacity-45">
                {submitting ? "Placing…" : "Place order"}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
