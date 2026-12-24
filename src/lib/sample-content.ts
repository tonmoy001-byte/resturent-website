import { SAMPLE_IMAGES } from "./sample-images";
// Phase 3 sample content. Dishes are labelled Sample and carry NO price:
// real menu + prices come from the database in Phase 4.
export const signatureDishes = [
  { name: "Sample — Seared Salmon", category: "Seafood", note: "Sample dish. Final menu, description and price to be confirmed.", image: SAMPLE_IMAGES["salmon.jpg"], alt: "Sample photo of a plated salmon dish" },
  { name: "Sample — Handmade Pasta", category: "Pasta", note: "Sample dish. Final menu, description and price to be confirmed.", image: SAMPLE_IMAGES["pasta.jpg"], alt: "Sample photo of handmade pasta" },
  { name: "Sample — Garden Composition", category: "Starters", note: "Sample dish. Final menu, description and price to be confirmed.", image: SAMPLE_IMAGES["garden.jpg"], alt: "Sample photo of a composed vegetable dish" },
];
export const menuCategories = ["Starters","Soups","Salads","Main Course","Seafood","Chicken","Beef","Pasta","Rice & Biryani","Desserts","Beverages"];
