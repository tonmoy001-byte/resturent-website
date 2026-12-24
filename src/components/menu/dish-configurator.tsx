"use client";
import { useMemo, useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { formatBDT, unitPrice } from "@/lib/menu/filters";
import type { MenuItemDTO } from "@/lib/menu/types";

/** Variant / add-on / quantity picker + Add to Cart. Used in quick-view modal and detail page. */
export function DishConfigurator({ item, compact = false }: { item: MenuItemDTO; compact?: boolean }) {
  const { add } = useCart();
  const [variantId, setVariantId] = useState<string | null>(
    item.variants.find((v) => v.isDefault)?.id ?? item.variants[0]?.id ?? null);
  const [addOnIds, setAddOnIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const unit = useMemo(() => unitPrice(item, variantId, addOnIds), [item, variantId, addOnIds]);

  if (!item.isAvailable)
    return <p className="border border-charcoal/15 px-4 py-3 text-sm uppercase tracking-[.16em] text-charcoal/55">Currently unavailable</p>;

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      {item.variants.length > 0 && (
        <fieldset>
          <legend className="text-xs uppercase tracking-[.22em] text-charcoal/55">Portion</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {item.variants.map((v) => (
              <button key={v.id} type="button" onClick={() => setVariantId(v.id)} aria-pressed={variantId === v.id}
                className={`border px-4 py-2 text-sm transition-colors ${variantId === v.id ? "border-olive bg-olive text-ivory" : "border-charcoal/25 hover:border-gold"}`}>
                {v.name}{v.priceDelta ? ` · +${formatBDT(v.priceDelta)}` : ""}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {item.addOns.length > 0 && (
        <fieldset>
          <legend className="text-xs uppercase tracking-[.22em] text-charcoal/55">Add-ons</legend>
          <div className="mt-2 space-y-2">
            {item.addOns.map((a) => {
              const on = addOnIds.includes(a.id);
              return (
                <label key={a.id} className={`flex cursor-pointer items-center justify-between border px-4 py-2.5 text-sm transition-colors ${on ? "border-gold bg-cream/70" : "border-charcoal/15 hover:border-gold/60"}`}>
                  <span className="flex items-center gap-3">
                    <input type="checkbox" className="accent-[#303d2f]" checked={on}
                      onChange={() => setAddOnIds((p) => on ? p.filter((x) => x !== a.id) : [...p, a.id])} />
                    {a.name}
                  </span>
                  <span className="text-charcoal/60">+{formatBDT(a.price)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center border border-charcoal/25">
          <button aria-label="Decrease quantity" className="p-3" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={15} /></button>
          <span className="w-8 text-center">{qty}</span>
          <button aria-label="Increase quantity" className="p-3" onClick={() => setQty(Math.min(20, qty + 1))}><Plus size={15} /></button>
        </div>
        <button type="button" className="btn btn-dark flex-1"
          onClick={() => {
            add({
              slug: item.slug, name: item.name, image: item.images[0]?.url ?? null,
              variantId, variantName: item.variants.find((v) => v.id === variantId)?.name ?? null,
              addOnIds, addOnNames: item.addOns.filter((a) => addOnIds.includes(a.id)).map((a) => a.name),
              quantity: qty, unitPriceEstimate: unit, isSample: item.isSample,
            });
            setAdded(true); setTimeout(() => setAdded(false), 1800);
          }}>
          {added ? <><Check size={16} /> Added</> : <><ShoppingBag size={16} /> Add to cart · {formatBDT(unit * qty)}</>}
        </button>
      </div>
      {item.isSample && <p className="text-xs text-charcoal/50">Sample price — final price confirmed when the real menu is published.</p>}
    </div>
  );
}
