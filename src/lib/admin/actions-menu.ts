"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { AdminError, audit, guardMutation, runAction, type ActionResult } from "./guard";
import { parseList, slugify } from "./logic";
import { addOnSchema, categorySchema, menuItemSchema, variantSchema } from "./validation";

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new AdminError("validation", r.error.issues[0]?.message ?? "Check the form and try again.");
  return r.data;
}
const revalidateMenu = () => {
  revalidatePath("/"); revalidatePath("/menu"); revalidatePath("/admin/menu"); revalidatePath("/admin/categories");
};

/* Categories */
export async function saveCategory(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("categories.edit", csrf);
    const data = parse(categorySchema, input);
    const slug = slugify(data.slug || data.name);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      const row = id
        ? await tx.category.update({ where: { id }, data: { name: data.name, slug, description: data.description || null, imageUrl: data.imageUrl || null, sortOrder: data.sortOrder, isActive: data.isActive } })
        : await tx.category.create({ data: { name: data.name, slug, description: data.description || null, imageUrl: data.imageUrl || null, sortOrder: data.sortOrder, isActive: data.isActive } });
      await audit(tx, user.id, id ? "category.updated" : "category.created", "Category", row.id, { name: row.name, slug });
      return row;
    });
    revalidateMenu();
    return { ok: true, message: `Category “${saved.name}” saved.`, id: saved.id };
  });
}
export async function deleteCategory(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("categories.edit", csrf);
    const db = getDb();
    const count = await db.menuItem.count({ where: { categoryId: id } });
    if (count > 0) throw new AdminError("in_use", `Category still has ${count} dish(es). Move or archive them first, or deactivate the category.`);
    await db.$transaction(async (tx) => {
      const row = await tx.category.delete({ where: { id } });
      await audit(tx, user.id, "category.deleted", "Category", id, { name: row.name });
    });
    revalidateMenu();
    return { ok: true, message: "Category deleted." };
  });
}
/** Reorder by swapping sortOrder with neighbour (dir -1 up, +1 down). */
export async function moveCategory(csrf: string, id: string, dir: number): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("categories.edit", csrf);
    const db = getDb();
    const all = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
    const idx = all.findIndex((c) => c.id === id);
    const swap = all[idx + (dir < 0 ? -1 : 1)];
    if (idx < 0 || !swap) return { ok: true, message: "Already at the edge." };
    await db.$transaction(async (tx) => {
      // Renumber sequentially so order is stable even with duplicate values.
      const reordered = [...all];
      [reordered[idx], reordered[idx + (dir < 0 ? -1 : 1)]] = [reordered[idx + (dir < 0 ? -1 : 1)], reordered[idx]];
      for (const [i, c] of reordered.entries())
        await tx.category.update({ where: { id: c.id }, data: { sortOrder: i } });
      await audit(tx, user.id, "category.reordered", "Category", id, { dir });
    });
    revalidateMenu();
    return { ok: true, message: "Order updated." };
  });
}

/* Menu items */
export async function saveMenuItem(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const data = parse(menuItemSchema, input);
    const slug = slugify(data.slug || data.name);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      const fields = {
        name: data.name, slug, categoryId: data.categoryId, price: data.price, currency: "BDT",
        shortDescription: data.shortDescription || null, description: data.description || null,
        ingredients: parseList(data.ingredients), dietary: parseList(data.dietary),
        allergens: parseList(data.allergens), preparationInfo: data.preparationInfo || null,
        isAvailable: data.isAvailable, isFeatured: data.isFeatured, isArchived: data.isArchived,
        sortOrder: data.sortOrder,
      };
      const row = id
        ? await tx.menuItem.update({ where: { id }, data: fields })
        : await tx.menuItem.create({ data: fields });
      if (data.imageUrl) {
        const first = await tx.menuItemImage.findFirst({ where: { menuItemId: row.id }, orderBy: { sortOrder: "asc" } });
        if (first) await tx.menuItemImage.update({ where: { id: first.id }, data: { url: data.imageUrl, alt: data.imageAlt || data.name } });
        else await tx.menuItemImage.create({ data: { menuItemId: row.id, url: data.imageUrl, alt: data.imageAlt || data.name, sortOrder: 0 } });
      }
      await audit(tx, user.id, id ? "menu_item.updated" : "menu_item.created", "MenuItem", row.id, { name: row.name, slug, price: data.price });
      return row;
    });
    revalidateMenu(); revalidatePath(`/menu/${slug}`);
    return { ok: true, message: `Dish “${saved.name}” saved.`, id: saved.id };
  });
}
export async function archiveMenuItem(csrf: string, id: string, archived: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.menuItem.update({ where: { id }, data: { isArchived: archived } });
      await audit(tx, user.id, archived ? "menu_item.archived" : "menu_item.restored", "MenuItem", id, { name: row.name });
    });
    revalidateMenu();
    return { ok: true, message: archived ? "Dish archived (hidden from menu)." : "Dish restored." };
  });
}
export async function deleteMenuItem(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const db = getDb();
    const orderCount = await db.orderItem.count({ where: { menuItemId: id } });
    if (orderCount > 0)
      throw new AdminError("in_use", "This dish appears in past orders, so it cannot be deleted. Archive it instead.");
    await db.$transaction(async (tx) => {
      const row = await tx.menuItem.delete({ where: { id } });
      await audit(tx, user.id, "menu_item.deleted", "MenuItem", id, { name: row.name });
    });
    revalidateMenu();
    return { ok: true, message: "Dish deleted." };
  });
}
/** STAFF-level: toggle availability without touching price/structure. */
export async function setMenuAvailability(csrf: string, id: string, isAvailable: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.availability", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.menuItem.update({ where: { id }, data: { isAvailable } });
      await audit(tx, user.id, "menu_item.availability", "MenuItem", id, { name: row.name, isAvailable });
    });
    revalidateMenu();
    return { ok: true, message: isAvailable ? "Dish marked available." : "Dish marked unavailable." };
  });
}

/* Variants */
export async function saveVariant(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const data = parse(variantSchema, input);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      if (data.isDefault)
        await tx.menuVariant.updateMany({ where: { menuItemId: data.menuItemId }, data: { isDefault: false } });
      const row = id
        ? await tx.menuVariant.update({ where: { id }, data: { name: data.name, priceDelta: data.priceDelta, isDefault: data.isDefault, sortOrder: data.sortOrder } })
        : await tx.menuVariant.create({ data: { menuItemId: data.menuItemId, name: data.name, priceDelta: data.priceDelta, isDefault: data.isDefault, sortOrder: data.sortOrder } });
      await audit(tx, user.id, id ? "variant.updated" : "variant.created", "MenuVariant", row.id, { name: row.name, menuItemId: data.menuItemId });
      return row;
    });
    revalidateMenu();
    return { ok: true, message: `Portion “${saved.name}” saved.`, id: saved.id };
  });
}
export async function deleteVariant(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.menuVariant.delete({ where: { id } });
      await audit(tx, user.id, "variant.deleted", "MenuVariant", id, { name: row.name });
    });
    revalidateMenu();
    return { ok: true, message: "Portion deleted." };
  });
}

/* Add-ons */
export async function saveAddOn(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const data = parse(addOnSchema, input);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      const row = id
        ? await tx.addOn.update({ where: { id }, data: { name: data.name, price: data.price, isActive: data.isActive } })
        : await tx.addOn.create({ data: { name: data.name, price: data.price, isActive: data.isActive } });
      await tx.menuItemAddOn.deleteMany({ where: { addOnId: row.id } });
      if (data.menuItemIds.length)
        await tx.menuItemAddOn.createMany({
          data: [...new Set(data.menuItemIds)].map((menuItemId) => ({ menuItemId, addOnId: row.id })),
          skipDuplicates: true,
        });
      await audit(tx, user.id, id ? "addon.updated" : "addon.created", "AddOn", row.id, { name: row.name, attached: data.menuItemIds.length });
      return row;
    });
    revalidateMenu();
    return { ok: true, message: `Add-on “${saved.name}” saved.`, id: saved.id };
  });
}
export async function deleteAddOn(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("menu.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.addOn.delete({ where: { id } });
      await audit(tx, user.id, "addon.deleted", "AddOn", id, { name: row.name });
    });
    revalidateMenu();
    return { ok: true, message: "Add-on deleted." };
  });
}
