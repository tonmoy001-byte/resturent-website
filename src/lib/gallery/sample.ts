// Licensed Pexels sample photography (sources in public/images/sample/SOURCES.md),
// labelled Sample until Food Park's own photography is uploaded in admin.
// Shared by seed + repository fallback; no server-only imports here.
export type GalleryCategory = "FOOD" | "INTERIOR" | "KITCHEN" | "EVENTS" | "DINING";
export interface GalleryItem {
  id: string; url: string; alt: string; caption: string;
  category: GalleryCategory; isSample: boolean;
}

export const GALLERY_CATEGORIES: { key: GalleryCategory; label: string }[] = [
  { key: "FOOD", label: "Food" }, { key: "INTERIOR", label: "Interior" },
  { key: "KITCHEN", label: "Kitchen" }, { key: "EVENTS", label: "Events" },
  { key: "DINING", label: "Dining Experience" },
];

export const SAMPLE_GALLERY: GalleryItem[] = [
  { id: "sample-gallery-salmon", url: "/images/sample/salmon.jpg", alt: "Sample photo of a plated salmon dish", caption: "Sample — from the kitchen", category: "FOOD", isSample: true },
  { id: "sample-gallery-pasta", url: "/images/sample/pasta.jpg", alt: "Sample photo of handmade pasta", caption: "Sample — handmade pasta", category: "FOOD", isSample: true },
  { id: "sample-gallery-dessert", url: "/images/sample/dessert.jpg", alt: "Sample photo of a plated dessert", caption: "Sample — something sweet", category: "FOOD", isSample: true },
  { id: "sample-gallery-interior", url: "/images/sample/interior.jpg", alt: "Sample photo of a restaurant interior", caption: "Sample — the dining room", category: "INTERIOR", isSample: true },
  { id: "sample-gallery-table", url: "/images/sample/table.jpg", alt: "Sample photo of a set dining table", caption: "Sample — table setting", category: "INTERIOR", isSample: true },
  { id: "sample-gallery-chef", url: "/images/sample/chef.jpg", alt: "Sample photo of a chef at work", caption: "Sample — in the kitchen", category: "KITCHEN", isSample: true },
  { id: "sample-gallery-garden", url: "/images/sample/garden.jpg", alt: "Sample photo of a composed vegetable dish", caption: "Sample — garden composition", category: "KITCHEN", isSample: true },
  { id: "sample-gallery-hero", url: "/images/sample/hero-fallback.jpg", alt: "Sample photo of an evening dining setting", caption: "Sample — evenings at Food Park", category: "EVENTS", isSample: true },
  { id: "sample-gallery-beverage", url: "/images/sample/beverage.jpg", alt: "Sample photo of a crafted beverage", caption: "Sample — from the bar", category: "DINING", isSample: true },
  { id: "sample-gallery-coffee", url: "/images/sample/coffee.jpg", alt: "Sample photo of coffee service", caption: "Sample — coffee to finish", category: "DINING", isSample: true },
];

