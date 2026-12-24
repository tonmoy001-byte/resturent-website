export type DietaryTag = "vegetarian" | "vegan" | "gluten-free" | "spicy";

export interface MenuCategoryDTO {
  id: string; slug: string; name: string; description: string | null;
  imageUrl: string | null; sortOrder: number; itemCount: number;
}
export interface MenuVariantDTO { id: string; name: string; priceDelta: number; isDefault: boolean; }
export interface MenuAddOnDTO { id: string; name: string; price: number; }
export interface MenuItemDTO {
  id: string; slug: string; name: string;
  shortDescription: string | null; description: string | null;
  categorySlug: string; categoryName: string;
  price: number; currency: string;
  ingredients: string[]; dietary: string[]; allergens: string[];
  preparationInfo: string | null;
  isAvailable: boolean; isFeatured: boolean; isSample: boolean;
  sortOrder: number;
  images: { url: string; alt: string | null }[];
  variants: MenuVariantDTO[]; addOns: MenuAddOnDTO[];
}
export type MenuSource = "database" | "sample";
export interface MenuCatalog {
  source: MenuSource;
  categories: MenuCategoryDTO[];
  items: MenuItemDTO[];
}
export const DIETARY_FILTERS: { value: DietaryTag; label: string }[] = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "gluten-free", label: "Gluten-free" },
  { value: "spicy", label: "Spicy" },
];
export const isSampleSlug = (slug: string) => slug.startsWith("sample-");
