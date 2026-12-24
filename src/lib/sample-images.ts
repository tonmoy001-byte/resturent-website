// Sample photography served from the Pexels CDN (same licensed photos listed
// in public/images/sample/SOURCES.md). Local JPG copies exist for reference,
// but the deployed site must not depend on binary files in the repo.
// Replace with Food Park's own photography via admin before launch.
const pexels = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1200`;

export const SAMPLE_IMAGES: Record<string, string> = {
  "salmon.jpg": pexels(842142),
  "pasta.jpg": pexels(1279330),
  "garden.jpg": pexels(1640777),
  "interior.jpg": pexels(262978),
  "chef.jpg": pexels(4252136),
  "table.jpg": pexels(1307698),
  "hero-fallback.jpg": pexels(769289),
  "dessert.jpg": pexels(3026804),
  "soup.jpg": pexels(539451),
  "salad.jpg": pexels(1211887),
  "steak.jpg": pexels(410648),
  "chicken.jpg": pexels(106343),
  "biryani.jpg": pexels(1624487),
  "beverage.jpg": pexels(338713),
  "starter.jpg": pexels(2097090),
  "seafood.jpg": pexels(725991),
  "beef.jpg": pexels(675951),
  "coffee.jpg": pexels(312418),
};

export function sampleImageUrl(file: string): string {
  return SAMPLE_IMAGES[file] ?? SAMPLE_IMAGES["hero-fallback.jpg"];
}
