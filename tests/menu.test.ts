import { test } from "node:test";
import assert from "node:assert/strict";
import { sampleCatalog } from "../src/lib/menu/sample-data";
import { filterMenuItems, formatBDT, parseMenuFilters, unitPrice } from "../src/lib/menu/filters";
import { cartCount, cartLineKey, cartSubtotal, priceCart, validateCartSchema, type CartLine } from "../src/lib/cart/cart";

const catalog = sampleCatalog();

test("sample catalog: 11 categories, 22 labelled sample items, some unavailable", () => {
  assert.equal(catalog.categories.length, 11);
  assert.equal(catalog.items.length, 22);
  assert.ok(catalog.items.every((i) => i.isSample && i.slug.startsWith("sample-") && i.price > 0));
  assert.ok(catalog.items.some((i) => !i.isAvailable));
  assert.ok(catalog.items.filter((i) => i.isFeatured).length >= 3);
  for (const c of catalog.categories) assert.ok(c.itemCount >= 1, c.slug);
});

test("search matches name and ingredients, multi-word", () => {
  assert.ok(filterMenuItems(catalog.items, { query: "salmon" }).some((i) => i.slug === "sample-seared-salmon"));
  assert.ok(filterMenuItems(catalog.items, { query: "saffron" }).some((i) => i.slug === "sample-chicken-biryani"));
  assert.equal(filterMenuItems(catalog.items, { query: "zzzz" }).length, 0);
});

test("category + dietary filters combine", () => {
  const vegan = filterMenuItems(catalog.items, { dietary: ["vegan"] });
  assert.ok(vegan.length > 0 && vegan.every((i) => i.dietary.includes("vegan")));
  const pastaVeg = filterMenuItems(catalog.items, { category: "pasta", dietary: ["vegetarian"] });
  assert.ok(pastaVeg.every((i) => i.categorySlug === "pasta" && i.dietary.includes("vegetarian")));
});

test("parseMenuFilters from searchParams", () => {
  assert.deepEqual(parseMenuFilters({ category: "pasta", q: " basil ", dietary: "vegan,spicy" }),
    { category: "pasta", query: " basil ", dietary: ["vegan", "spicy"] });
  assert.equal(parseMenuFilters({}).category, "all");
});

test("formatBDT and unitPrice with variant + add-ons", () => {
  assert.equal(formatBDT(1850), "৳1,850");
  const pasta = catalog.items.find((i) => i.slug === "sample-handmade-pasta")!;
  const large = pasta.variants.find((v) => v.name === "Large")!;
  const cheese = pasta.addOns.find((a) => a.name === "Extra cheese")!;
  assert.equal(unitPrice(pasta, large.id, [cheese.id]), 1050 + 350 + 150);
});

test("cart math and line keys", () => {
  const line = (qty: number, price: number): CartLine => ({
    key: cartLineKey("x", null, ["b", "a"]), slug: "x", name: "X", image: null,
    variantId: null, variantName: null, addOnIds: ["a", "b"], addOnNames: [],
    quantity: qty, unitPriceEstimate: price, isSample: true,
  });
  assert.equal(cartLineKey("x", null, ["b", "a"]), cartLineKey("x", null, ["a", "b"]));
  assert.equal(cartCount([line(2, 100), line(1, 50)]), 3);
  assert.equal(cartSubtotal([line(2, 100), line(1, 50)]), 250);
});

test("priceCart: authoritative totals, rejects unavailable/invalid, ignores client prices", () => {
  const pasta = catalog.items.find((i) => i.slug === "sample-handmade-pasta")!;
  const ok = priceCart(catalog, { lines: [{ slug: pasta.slug, variantId: pasta.variants[1].id, addOnIds: [pasta.addOns[0].id], quantity: 2 }] });
  assert.equal(ok.allValid, true);
  assert.equal(ok.subtotal, (1050 + 350 + 150) * 2);
  const bad = priceCart(catalog, { lines: [
    { slug: "sample-beef-ribs", addOnIds: [], quantity: 1 },
    { slug: "nope", addOnIds: [], quantity: 1 },
    { slug: pasta.slug, variantId: "bogus", addOnIds: [], quantity: 1 },
    { slug: pasta.slug, addOnIds: ["bogus"], quantity: 1 },
  ] });
  assert.equal(bad.allValid, false);
  assert.deepEqual(bad.lines.map((l) => l.ok ? "ok" : l.reason), ["unavailable", "not_found", "invalid_variant", "invalid_addon"]);
});

test("validateCartSchema bounds", () => {
  assert.equal(validateCartSchema.safeParse({ lines: [{ slug: "a", quantity: 1 }] }).success, true);
  assert.equal(validateCartSchema.safeParse({ lines: [{ slug: "a", quantity: 0 }] }).success, false);
  assert.equal(validateCartSchema.safeParse({ lines: [] }).success, false);
});
