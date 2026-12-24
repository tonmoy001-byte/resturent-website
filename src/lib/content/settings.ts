import "server-only";
import { cache } from "react";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";

export interface SiteContent {
  heroHeadline: string;
  heroSubtext: string;
  aboutStory: string;
  footerText: string;
}
const DEFAULTS: SiteContent = {
  heroHeadline: "An Artful Expression of Taste.",
  heroSubtext:
    "Discover a world where exceptional ingredients, thoughtful preparation, and memorable dining come together.",
  aboutStory: "",
  footerText: "",
};

/** Admin-editable content (SiteSetting); editorial defaults until set. */
export const getSiteContent = cache(async (): Promise<SiteContent> => {
  if (!isDatabaseConfigured()) return DEFAULTS;
  try {
    const rows = await getDb().siteSetting.findMany({
      where: { key: { in: ["hero_headline", "hero_subtext", "about_story", "footer_text"] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const str = (k: string, fallback: string) => {
      const v = map.get(k);
      return typeof v === "string" && v.trim() ? v : fallback;
    };
    return {
      heroHeadline: str("hero_headline", DEFAULTS.heroHeadline),
      heroSubtext: str("hero_subtext", DEFAULTS.heroSubtext),
      aboutStory: str("about_story", ""),
      footerText: str("footer_text", ""),
    };
  } catch {
    return DEFAULTS;
  }
});
