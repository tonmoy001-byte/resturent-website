// SINGLE SOURCE for labelled SAMPLE menu: used by prisma/seed.ts (DB) and by
// the repository fallback when DATABASE_URL is unset/unreachable.
// Every dish slug is prefixed `sample-`, every price is a SAMPLE price, and
// the UI shows a sample notice wherever this data appears. Real menu/prices
// replace this in admin (Phase 7). Photos: Pexels, see public/images/sample/SOURCES.md.
import type { MenuCatalog, MenuItemDTO } from "./types";
import { sampleImageUrl } from "../sample-images";

export const SAMPLE_CATEGORIES = [
  ["starters", "Starters", "Small plates to begin."],
  ["soups", "Soups", "Warm, composed, seasonal."],
  ["salads", "Salads", "Garden-fresh compositions."],
  ["main-course", "Main Course", "The heart of the table."],
  ["seafood", "Seafood", "From the water, simply honoured."],
  ["chicken", "Chicken", "Free-range, carefully prepared."],
  ["beef", "Beef", "Slow cuts and prime grills."],
  ["pasta", "Pasta", "Handmade, daily."],
  ["rice-biryani", "Rice & Biryani", "Fragrant, layered, celebratory."],
  ["desserts", "Desserts", "A quiet, sweet ending."],
  ["beverages", "Beverages", "Poured with intention."],
] as const;

export const SAMPLE_ADDONS = [
  { id: "sample-addon-grilled-bread", name: "Grilled sourdough", price: 120 },
  { id: "sample-addon-extra-cheese", name: "Extra cheese", price: 150 },
  { id: "sample-addon-truffle-oil", name: "Truffle oil finish", price: 220 },
  { id: "sample-addon-grilled-chicken", name: "Grilled chicken strips", price: 280 },
  { id: "sample-addon-egg", name: "Soft egg", price: 80 },
  { id: "sample-addon-raita", name: "Mint raita", price: 90 },
  { id: "sample-addon-ice-cream", name: "Vanilla ice cream scoop", price: 180 },
] as const;

type Raw = {
  slug: string; name: string; cat: string; price: number; img: string;
  short: string; ingredients: string[]; dietary?: string[]; allergens?: string[];
  prep?: string; featured?: boolean; available?: boolean;
  variants?: [string, number][]; addOns?: string[];
};
const A = (id: string) => `sample-addon-${id}`;
const RAW: Raw[] = [
  { slug: "sample-garden-starter", name: "Garden Composition", cat: "starters", price: 650, img: "garden.jpg", short: "Seasonal vegetables, herb oil, citrus.", ingredients: ["seasonal vegetables", "herb oil", "citrus", "sea salt"], dietary: ["vegan", "gluten-free"], prep: "Served chilled", featured: true, addOns: [A("grilled-bread")] },
  { slug: "sample-caesar-starter", name: "Charred Greens & Parmesan", cat: "starters", price: 720, img: "starter.jpg", short: "Crisp greens, parmesan, house dressing.", ingredients: ["romaine", "parmesan", "croutons", "house dressing"], dietary: ["vegetarian"], allergens: ["dairy", "gluten", "egg"], addOns: [A("grilled-chicken"), A("egg")] },
  { slug: "sample-roasted-soup", name: "Roasted Tomato Soup", cat: "soups", price: 550, img: "soup.jpg", short: "Slow-roasted tomato, basil, olive oil.", ingredients: ["tomato", "basil", "olive oil", "garlic"], dietary: ["vegan"], prep: "Served warm with grilled bread", addOns: [A("grilled-bread")] },
  { slug: "sample-chefs-soup", name: "Chef's Seasonal Soup", cat: "soups", price: 600, img: "hero-fallback.jpg", short: "The kitchen's soup of the day.", ingredients: ["seasonal produce", "house stock", "herbs"], dietary: ["vegetarian"], available: false },
  { slug: "sample-mediterranean-salad", name: "Mediterranean Salad", cat: "salads", price: 680, img: "salad.jpg", short: "Tomato, feta, olives, lemon.", ingredients: ["tomato", "feta", "olives", "cucumber", "lemon"], dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"], addOns: [A("grilled-chicken")] },
  { slug: "sample-garden-salad", name: "Garden Salad Bowl", cat: "salads", price: 620, img: "garden.jpg", short: "Grains, greens and roasted vegetables.", ingredients: ["quinoa", "greens", "carrot", "broccoli", "tahini"], dietary: ["vegan"], allergens: ["sesame"], variants: [["Regular", 0], ["Large", 200]] },
  { slug: "sample-signature-main", name: "Signature Main Plate", cat: "main-course", price: 1650, img: "hero-fallback.jpg", short: "The kitchen's composed signature plate.", ingredients: ["seasonal protein", "market vegetables", "house sauce"], prep: "25–30 minutes", featured: true, variants: [["Regular", 0], ["Sharing", 900]], addOns: [A("truffle-oil"), A("grilled-bread")] },
  { slug: "sample-seared-salmon", name: "Seared Salmon", cat: "seafood", price: 1850, img: "salmon.jpg", short: "Crisp skin, citrus butter, garden vegetables.", ingredients: ["salmon", "citrus butter", "zucchini", "carrot", "herbs"], dietary: ["gluten-free"], allergens: ["fish", "dairy"], prep: "20–25 minutes", featured: true, variants: [["Regular", 0], ["Large fillet", 550]] },
  { slug: "sample-grilled-fish", name: "Grilled Fish, Lemon & Herbs", cat: "seafood", price: 1450, img: "seafood.jpg", short: "Whole-grilled fish, lemon, fresh herbs.", ingredients: ["fish", "lemon", "herbs", "olive oil"], dietary: ["gluten-free", "spicy"], allergens: ["fish"], prep: "25 minutes" },
  { slug: "sample-grilled-chicken", name: "Charcoal Grilled Chicken", cat: "chicken", price: 1250, img: "chicken.jpg", short: "Marinated overnight, charcoal finished.", ingredients: ["chicken", "yoghurt marinade", "spices", "herbs"], dietary: ["gluten-free", "spicy"], allergens: ["dairy"], prep: "25–30 minutes", variants: [["Half", 0], ["Whole", 950]], addOns: [A("raita"), A("grilled-bread")] },
  { slug: "sample-chicken-main", name: "Herb Chicken Plate", cat: "chicken", price: 1150, img: "chef.jpg", short: "Pan-roasted chicken, seasonal sides.", ingredients: ["chicken", "herbs", "seasonal vegetables"], allergens: ["dairy"], addOns: [A("extra-cheese")] },
  { slug: "sample-beef-steak", name: "Prime Beef Steak", cat: "beef", price: 2450, img: "beef.jpg", short: "Seared steak, jus, grilled greens.", ingredients: ["beef", "jus", "asparagus", "butter"], dietary: ["gluten-free"], allergens: ["dairy"], prep: "30 minutes, cooked to order", featured: true, variants: [["Regular cut", 0], ["Large cut", 850]], addOns: [A("truffle-oil")] },
  { slug: "sample-beef-ribs", name: "Slow Beef Ribs", cat: "beef", price: 2150, img: "steak.jpg", short: "Slow-cooked ribs, smoked glaze.", ingredients: ["beef ribs", "smoked glaze", "herbs"], dietary: ["spicy"], prep: "Slow-cooked daily; limited", available: false },
  { slug: "sample-handmade-pasta", name: "Handmade Pasta", cat: "pasta", price: 1050, img: "pasta.jpg", short: "Fresh pasta, basil, parmesan.", ingredients: ["fresh pasta", "basil", "parmesan", "olive oil", "garlic"], dietary: ["vegetarian"], allergens: ["gluten", "dairy", "egg"], featured: true, variants: [["Regular", 0], ["Large", 350]], addOns: [A("extra-cheese"), A("grilled-chicken"), A("truffle-oil")] },
  { slug: "sample-garden-pasta", name: "Garden Vegetable Pasta", cat: "pasta", price: 950, img: "garden.jpg", short: "Vegetables folded through fresh pasta.", ingredients: ["fresh pasta", "seasonal vegetables", "herb oil"], dietary: ["vegan"], allergens: ["gluten"], addOns: [A("extra-cheese")] },
  { slug: "sample-chicken-biryani", name: "Chicken Biryani", cat: "rice-biryani", price: 850, img: "biryani.jpg", short: "Layered basmati, saffron, whole spices.", ingredients: ["basmati rice", "chicken", "saffron", "whole spices", "fried onion"], dietary: ["spicy", "gluten-free"], allergens: ["dairy"], prep: "Layered and sealed; 20 minutes", featured: true, variants: [["Regular", 0], ["Family", 1400]], addOns: [A("raita"), A("egg")] },
  { slug: "sample-vegetable-biryani", name: "Vegetable Biryani", cat: "rice-biryani", price: 720, img: "biryani.jpg", short: "Garden vegetables, fragrant basmati.", ingredients: ["basmati rice", "seasonal vegetables", "whole spices"], dietary: ["vegetarian", "spicy"], addOns: [A("raita")] },
  { slug: "sample-plated-dessert", name: "Plated Dessert", cat: "desserts", price: 580, img: "dessert.jpg", short: "The pastry kitchen's daily composition.", ingredients: ["seasonal fruit", "cream", "pastry"], dietary: ["vegetarian"], allergens: ["dairy", "gluten", "egg"], addOns: [A("ice-cream")] },
  { slug: "sample-chocolate-dessert", name: "Dark Chocolate Dessert", cat: "desserts", price: 640, img: "dessert.jpg", short: "Dark chocolate, cocoa nib, cream.", ingredients: ["dark chocolate", "cocoa", "cream"], dietary: ["vegetarian"], allergens: ["dairy", "egg"], addOns: [A("ice-cream")] },
  { slug: "sample-citrus-cooler", name: "Citrus Garden Cooler", cat: "beverages", price: 380, img: "beverage.jpg", short: "Citrus, herbs, sparkling finish. Non-alcoholic.", ingredients: ["citrus", "herbs", "soda"], dietary: ["vegan", "gluten-free"], variants: [["Regular", 0], ["Large", 150]] },
  { slug: "sample-coffee", name: "House Coffee", cat: "beverages", price: 320, img: "coffee.jpg", short: "Espresso-based, steamed milk art.", ingredients: ["coffee", "milk"], dietary: ["vegetarian", "gluten-free"], allergens: ["dairy"], variants: [["Regular", 0], ["Large", 120]] },
  { slug: "sample-table-main", name: "Chef's Table Main", cat: "main-course", price: 1950, img: "chef.jpg", short: "A composed plate from the chef's counter.", ingredients: ["seasonal protein", "grains", "greens", "house sauce"], prep: "25–30 minutes", addOns: [A("truffle-oil"), A("grilled-bread")] },
];

const catName = new Map<string, string>(SAMPLE_CATEGORIES.map(([slug, name]) => [slug, name]));
const addOnById = new Map(SAMPLE_ADDONS.map((a) => [a.id, a]));

export function sampleCatalog(): MenuCatalog {
  const items: MenuItemDTO[] = RAW.map((r, i) => ({
    id: r.slug, slug: r.slug, name: r.name,
    shortDescription: r.short,
    description: `${r.short} Sample dish description — final description to be confirmed by the restaurant.`,
    categorySlug: r.cat, categoryName: catName.get(r.cat) ?? r.cat,
    price: r.price, currency: "BDT",
    ingredients: r.ingredients, dietary: r.dietary ?? [], allergens: r.allergens ?? [],
    preparationInfo: r.prep ?? null,
    isAvailable: r.available !== false, isFeatured: Boolean(r.featured), isSample: true,
    sortOrder: i,
    images: [{ url: sampleImageUrl(r.img), alt: `Sample photo — ${r.name}` }],
    variants: (r.variants ?? []).map(([name, priceDelta], vi) => ({
      id: `${r.slug}-variant-${vi}`, name, priceDelta, isDefault: vi === 0,
    })),
    addOns: (r.addOns ?? []).flatMap((id) => {
      const a = addOnById.get(id as never);
      return a ? [{ id: a.id, name: a.name, price: a.price }] : [];
    }),
  }));
  return {
    source: "sample",
    categories: SAMPLE_CATEGORIES.map(([slug, name, description], i) => ({
      id: slug, slug, name, description, imageUrl: null, sortOrder: i,
      itemCount: items.filter((it) => it.categorySlug === slug).length,
    })),
    items,
  };
}
export { RAW as SAMPLE_RAW_ITEMS };
