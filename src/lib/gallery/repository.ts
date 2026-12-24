import "server-only";
import { cache } from "react";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { SAMPLE_GALLERY, type GalleryCategory, type GalleryItem } from "./sample";
export type { GalleryCategory, GalleryItem };


export const getGallery = cache(async (): Promise<{ source: "database" | "sample"; items: GalleryItem[] }> => {
  if (!isDatabaseConfigured()) return { source: "sample", items: SAMPLE_GALLERY };
  try {
    const rows = await getDb().galleryImage.findMany({
      where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    if (!rows.length) return { source: "sample", items: SAMPLE_GALLERY };
    return {
      source: "database",
      items: rows.map((r) => ({
        id: r.id, url: r.url, alt: r.alt ?? "Food Park gallery photo",
        caption: r.caption ?? "", category: r.category as GalleryCategory,
        isSample: r.id.startsWith("sample-gallery-"),
      })),
    };
  } catch (err) {
    console.error("[gallery] database unreachable, serving labelled sample gallery:",
      err instanceof Error ? err.message : err);
    return { source: "sample", items: SAMPLE_GALLERY };
  }
});

export interface ContactInfo {
  address: string; phone: string; email: string; openingHours: string;
  socials: { label: string; url: string }[];
  mapEmbedUrl: string | null; // only when a real address is configured
  isPlaceholder: boolean;
}
const PLACEHOLDER_CONTACT: ContactInfo = {
  address: "Address — to be provided", phone: "Phone — to be provided",
  email: "Email — to be provided", openingHours: "Opening hours — to be provided",
  socials: [], mapEmbedUrl: null, isPlaceholder: true,
};
export const getContactInfo = cache(async (): Promise<ContactInfo> => {
  if (!isDatabaseConfigured()) return PLACEHOLDER_CONTACT;
  try {
    const rows = await getDb().siteSetting.findMany({
      where: { key: { in: ["address", "phone", "email", "opening_hours", "social_links", "map_embed_url"] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const str = (k: string, fallback: string) => {
      const v = map.get(k);
      return typeof v === "string" && v && !v.startsWith("PLACEHOLDER") ? v : fallback;
    };
    const socialsRaw = map.get("social_links");
    const socials = Array.isArray(socialsRaw)
      ? socialsRaw.filter((s): s is { label: string; url: string } =>
          typeof s === "object" && s !== null && "label" in s && "url" in s)
      : [];
    const mapUrl = str("map_embed_url", "");
    return {
      address: str("address", PLACEHOLDER_CONTACT.address),
      phone: str("phone", PLACEHOLDER_CONTACT.phone),
      email: str("email", PLACEHOLDER_CONTACT.email),
      openingHours: str("opening_hours", PLACEHOLDER_CONTACT.openingHours),
      socials,
      // Embed only a configured https map URL; never invent a location.
      mapEmbedUrl: mapUrl.startsWith("https://") ? mapUrl : null,
      isPlaceholder: !mapUrl && str("address", "") === "",
    };
  } catch {
    return PLACEHOLDER_CONTACT;
  }
});
