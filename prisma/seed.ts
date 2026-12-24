// Labelled SAMPLE seed — idempotent upserts, safe to re-run.
// Dishes use `sample-` slugs and SAMPLE prices; the UI labels them everywhere.
// Replace/archive them in admin (Phase 7) when the real menu is supplied.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { SAMPLE_ADDONS, SAMPLE_CATEGORIES, sampleCatalog } from "../src/lib/menu/sample-data";
import { SAMPLE_RESERVATION_SETTINGS, SAMPLE_TABLES } from "../src/lib/reservations/availability";
import { SAMPLE_GALLERY } from "../src/lib/gallery/sample";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Fill .env.local yourself (never send secrets in chat), then re-run.");
  process.exit(1);
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  for (const name of ["ADMIN", "STAFF", "CUSTOMER"] as const)
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });

  const categoryIds = new Map<string, string>();
  for (const [i, [slug, name, description]] of SAMPLE_CATEGORIES.entries()) {
    const c = await prisma.category.upsert({
      where: { slug }, update: { name, description, sortOrder: i, isActive: true },
      create: { slug, name, description, sortOrder: i },
    });
    categoryIds.set(slug, c.id);
  }
  for (const a of SAMPLE_ADDONS)
    await prisma.addOn.upsert({ where: { id: a.id }, update: { name: a.name, price: a.price, isActive: true }, create: { id: a.id, name: a.name, price: a.price } });

  const { items } = sampleCatalog();
  for (const item of items) {
    const data = {
      name: item.name, shortDescription: item.shortDescription, description: item.description,
      categoryId: categoryIds.get(item.categorySlug)!, price: item.price, currency: "BDT",
      ingredients: item.ingredients, dietary: item.dietary, allergens: item.allergens,
      preparationInfo: item.preparationInfo, isAvailable: item.isAvailable,
      isFeatured: item.isFeatured, isArchived: false, sortOrder: item.sortOrder,
    };
    const saved = await prisma.menuItem.upsert({ where: { slug: item.slug }, update: data, create: { slug: item.slug, ...data } });
    for (const [i, img] of item.images.entries())
      await prisma.menuItemImage.upsert({
        where: { id: `${item.slug}-image-${i}` },
        update: { url: img.url, alt: img.alt, sortOrder: i },
        create: { id: `${item.slug}-image-${i}`, menuItemId: saved.id, url: img.url, alt: img.alt, sortOrder: i },
      });
    for (const [i, v] of item.variants.entries())
      await prisma.menuVariant.upsert({
        where: { id: v.id },
        update: { name: v.name, priceDelta: v.priceDelta, isDefault: v.isDefault, sortOrder: i },
        create: { id: v.id, menuItemId: saved.id, name: v.name, priceDelta: v.priceDelta, isDefault: v.isDefault, sortOrder: i },
      });
    for (const a of item.addOns)
      await prisma.menuItemAddOn.upsert({
        where: { menuItemId_addOnId: { menuItemId: saved.id, addOnId: a.id } }, update: {},
        create: { menuItemId: saved.id, addOnId: a.id },
      });
  }

  const settings: Record<string, unknown> = {
    restaurant_name: "Food Park", currency: "BDT", timezone: "Asia/Dhaka",
    address: "PLACEHOLDER — address to be provided", phone: "PLACEHOLDER",
    email: "PLACEHOLDER", opening_hours: "PLACEHOLDER",
    // SAMPLE ordering values — replace with restaurant-confirmed numbers
    // in admin (Phase 7); ordering_is_sample labels them in the UI.
    delivery_fee: 120, minimum_order: 500,
    cod_enabled: true, pickup_enabled: true, delivery_enabled: true,
    ordering_is_sample: true,
    auto_confirm_reservations: false,
    menu_is_sample: true,
    // SAMPLE reservation values — replace with confirmed hours/capacity
    // in admin (Phase 7); reservations_is_sample labels them in the UI.
    reservation_slot_interval: SAMPLE_RESERVATION_SETTINGS.slotIntervalMinutes,
    reservation_seating_duration: SAMPLE_RESERVATION_SETTINGS.seatingDurationMinutes,
    reservation_lead_time: SAMPLE_RESERVATION_SETTINGS.leadTimeMinutes,
    reservation_advance_days: SAMPLE_RESERVATION_SETTINGS.advanceWindowDays,
    reservation_max_guests_online: SAMPLE_RESERVATION_SETTINGS.maxGuestsOnline,
    reservation_capacity_per_slot: SAMPLE_RESERVATION_SETTINGS.capacityPerSlot,
    reservations_is_sample: true,
    social_links: [],
    map_embed_url: "",
  };
  for (const [key, value] of Object.entries(settings))
    await prisma.siteSetting.upsert({ where: { key }, update: { value: value as never }, create: { key, value: value as never, isPublic: true } });

  // SAMPLE coupon for testing checkout discounts; deactivate in admin
  // before launch if the restaurant does not want it.
  await prisma.coupon.upsert({
    where: { code: "WELCOME10" },
    update: { type: "PERCENT", value: 10, minSubtotal: 1000, maxDiscount: 300, isActive: true },
    create: { code: "WELCOME10", type: "PERCENT", value: 10, minSubtotal: 1000, maxDiscount: 300 },
  });

  // SAMPLE operating hours + tables (40 covers) for reservation testing.
  for (const h of SAMPLE_RESERVATION_SETTINGS.hours)
    await prisma.operatingHour.upsert({
      where: { dayOfWeek: h.dayOfWeek },
      update: { opensAt: h.opensAt, closesAt: h.closesAt, isClosed: h.isClosed },
      create: h,
    });
  for (const t of SAMPLE_TABLES)
    await prisma.restaurantTable.upsert({
      where: { label: t.label }, update: { capacity: t.capacity, isActive: true },
      create: { label: t.label, capacity: t.capacity },
    });
  // SAMPLE gallery (licensed Pexels, labelled); admin replaces in Phase 7.
  for (const [i, g] of SAMPLE_GALLERY.entries())
    await prisma.galleryImage.upsert({
      where: { id: g.id },
      update: { url: g.url, alt: g.alt, caption: g.caption, category: g.category, sortOrder: i, isActive: true },
      create: { id: g.id, url: g.url, alt: g.alt, caption: g.caption, category: g.category, sortOrder: i },
    });

  console.log(`Seeded roles, ${SAMPLE_CATEGORIES.length} categories, ${items.length} SAMPLE dishes (sample prices), SAMPLE hours/tables/gallery, placeholder settings.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
