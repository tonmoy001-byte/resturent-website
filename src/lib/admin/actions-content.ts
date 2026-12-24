"use server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth/session";
import { AdminError, audit, guardMutation, runAction, type ActionResult } from "./guard";
import { userManagementGuard } from "./logic";
import {
  couponSchema, gallerySchema, settingsSchema, userCreateSchema, userUpdateSchema,
} from "./validation";

function parse<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } } }, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new AdminError("validation", r.error.issues[0]?.message ?? "Check the form and try again.");
  return r.data;
}

/* Gallery */
export async function saveGalleryImage(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("gallery.edit", csrf);
    const data = parse(gallerySchema, input);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      const fields = {
        url: data.url, alt: data.alt || null, caption: data.caption || null,
        category: data.category, sortOrder: data.sortOrder, isActive: data.isActive,
      };
      const row = id
        ? await tx.galleryImage.update({ where: { id }, data: fields })
        : await tx.galleryImage.create({ data: fields });
      await audit(tx, user.id, id ? "gallery.updated" : "gallery.created", "GalleryImage", row.id, { category: row.category });
      return row;
    });
    revalidatePath("/gallery"); revalidatePath("/admin/gallery");
    return { ok: true, message: "Gallery image saved.", id: saved.id };
  });
}
export async function deleteGalleryImage(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("gallery.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      await tx.galleryImage.delete({ where: { id } });
      await audit(tx, user.id, "gallery.deleted", "GalleryImage", id);
    });
    revalidatePath("/gallery"); revalidatePath("/admin/gallery");
    return { ok: true, message: "Gallery image deleted." };
  });
}
export async function moveGalleryImage(csrf: string, id: string, dir: number): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("gallery.edit", csrf);
    const db = getDb();
    const all = await db.galleryImage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
    const idx = all.findIndex((g) => g.id === id);
    const j = idx + (dir < 0 ? -1 : 1);
    if (idx < 0 || !all[j]) return { ok: true, message: "Already at the edge." };
    await db.$transaction(async (tx) => {
      const reordered = [...all];
      [reordered[idx], reordered[j]] = [reordered[j], reordered[idx]];
      for (const [i, g] of reordered.entries())
        await tx.galleryImage.update({ where: { id: g.id }, data: { sortOrder: i } });
      await audit(tx, user.id, "gallery.reordered", "GalleryImage", id, { dir });
    });
    revalidatePath("/gallery"); revalidatePath("/admin/gallery");
    return { ok: true, message: "Order updated." };
  });
}

/* Coupons */
export async function saveCoupon(csrf: string, id: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("coupons.edit", csrf);
    const data = parse(couponSchema, input);
    const db = getDb();
    const saved = await db.$transaction(async (tx) => {
      const fields = {
        code: data.code, type: data.type, value: data.value,
        minSubtotal: data.minSubtotal ?? null, maxDiscount: data.maxDiscount ?? null,
        maxRedemptions: data.maxRedemptions ?? null,
        startsAt: data.startsAt ? new Date(`${data.startsAt}T00:00:00+06:00`) : null,
        endsAt: data.endsAt ? new Date(`${data.endsAt}T23:59:59+06:00`) : null,
        isActive: data.isActive,
      };
      const row = id
        ? await tx.coupon.update({ where: { id }, data: fields })
        : await tx.coupon.create({ data: fields });
      await audit(tx, user.id, id ? "coupon.updated" : "coupon.created", "Coupon", row.id, { code: row.code });
      return row;
    });
    revalidatePath("/admin/coupons");
    return { ok: true, message: `Coupon ${saved.code} saved.`, id: saved.id };
  });
}
export async function deleteCoupon(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("coupons.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.coupon.delete({ where: { id } });
      await audit(tx, user.id, "coupon.deleted", "Coupon", id, { code: row.code });
    });
    revalidatePath("/admin/coupons");
    return { ok: true, message: "Coupon deleted (past orders keep their discount)." };
  });
}

/* Reviews moderation — only approved reviews reach the storefront. */
export async function moderateReview(csrf: string, id: string, approve: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("reviews.moderate", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.review.update({ where: { id }, data: { isApproved: approve } });
      await audit(tx, user.id, approve ? "review.approved" : "review.rejected", "Review", id, { author: row.authorName });
    });
    revalidatePath("/"); revalidatePath("/admin/reviews");
    return { ok: true, message: approve ? "Review approved — now visible on the homepage." : "Review hidden from the storefront." };
  });
}
export async function deleteReview(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("reviews.moderate", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      await tx.review.delete({ where: { id } });
      await audit(tx, user.id, "review.deleted", "Review", id);
    });
    revalidatePath("/"); revalidatePath("/admin/reviews");
    return { ok: true, message: "Review deleted." };
  });
}

/* Settings + content (one form; keys documented in docs/phase-7-admin.md) */
export async function saveSettings(csrf: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("settings.edit", csrf);
    const data = parse(settingsSchema, input);
    let socials: { label: string; url: string }[] = [];
    if (data.social_links.trim()) {
      try {
        const parsed = JSON.parse(data.social_links);
        if (!Array.isArray(parsed) || parsed.some((s) => typeof s?.label !== "string" || typeof s?.url !== "string" || !/^https:\/\//.test(s.url)))
          throw new Error("shape");
        socials = parsed.slice(0, 10);
      } catch {
        throw new AdminError("validation", 'Social links must be a JSON array like [{"label":"Facebook","url":"https://…"}].');
      }
    }
    const entries: Record<string, unknown> = { ...data, social_links: socials, timezone: "Asia/Dhaka" };
    const db = getDb();
    await db.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(entries))
        await tx.siteSetting.upsert({
          where: { key },
          update: { value: value as never, isPublic: true },
          create: { key, value: value as never, isPublic: true },
        });
      await audit(tx, user.id, "settings.updated", "SiteSetting", null, {
        keys: Object.keys(entries),
        autoConfirm: data.auto_confirm_reservations,
      });
    });
    for (const p of ["/", "/menu", "/about", "/contact", "/reservations", "/checkout", "/cart", "/admin/settings", "/admin/content"])
      revalidatePath(p);
    return { ok: true, message: "Settings saved and storefront refreshed." };
  });
}

/* Inbox: contact messages + newsletter */
export async function setMessageRead(csrf: string, id: string, isRead: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("content.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      await tx.contactMessage.update({ where: { id }, data: { isRead } });
      await audit(tx, user.id, isRead ? "message.read" : "message.unread", "ContactMessage", id);
    });
    revalidatePath("/admin/content");
    return { ok: true, message: isRead ? "Marked read." : "Marked unread." };
  });
}
export async function deleteMessage(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("content.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      await tx.contactMessage.delete({ where: { id } });
      await audit(tx, user.id, "message.deleted", "ContactMessage", id);
    });
    revalidatePath("/admin/content");
    return { ok: true, message: "Message deleted." };
  });
}
export async function setSubscriberActive(csrf: string, id: string, isActive: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("content.edit", csrf);
    const db = getDb();
    await db.$transaction(async (tx) => {
      const row = await tx.newsletterSubscriber.update({ where: { id }, data: { isActive } });
      await audit(tx, user.id, isActive ? "subscriber.activated" : "subscriber.deactivated", "NewsletterSubscriber", id, { email: row.email });
    });
    revalidatePath("/admin/content");
    return { ok: true, message: isActive ? "Subscriber reactivated." : "Subscriber deactivated." };
  });
}

/* Users (ADMIN only) */
async function roleId(name: string) {
  const role = await getDb().role.upsert({ where: { name: name as never }, update: {}, create: { name: name as never } });
  return role.id;
}
export async function createUser(csrf: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("users.manage", csrf);
    const data = parse(userCreateSchema, input);
    const db = getDb();
    const passwordHash = await hashPassword(data.password);
    const rid = await roleId(data.role);
    const saved = await db.$transaction(async (tx) => {
      const row = await tx.user.create({
        data: { name: data.name, email: data.email, phone: data.phone || null, roleId: rid, passwordHash },
      });
      await audit(tx, user.id, "user.created", "User", row.id, { email: row.email, role: data.role });
      return row;
    });
    revalidatePath("/admin/users");
    return { ok: true, message: `User ${saved.email} created as ${data.role}. Share the temporary password securely.`, id: saved.id };
  });
}
export async function updateUser(csrf: string, id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("users.manage", csrf);
    const data = parse(userUpdateSchema, input);
    const db = getDb();
    const target = await db.user.findUnique({ where: { id }, include: { role: true } });
    if (!target) throw new AdminError("not_found", "User not found.");
    const demoting = target.role.name === "ADMIN" && data.role !== "ADMIN";
    const deactivating = target.isActive && !data.isActive;
    if (demoting || deactivating) {
      const activeAdminCount = await db.user.count({ where: { isActive: true, role: { name: "ADMIN" } } });
      const guard = userManagementGuard({
        actorId: user.id, targetId: id, targetRole: target.role.name,
        targetIsActive: target.isActive, activeAdminCount,
        action: deactivating ? "deactivate" : "demote",
      });
      if (!guard.ok) throw new AdminError("guard", guard.reason ?? "That change is blocked.");
    }
    const rid = await roleId(data.role);
    const passwordHash = data.password ? await hashPassword(data.password) : null;
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          name: data.name, phone: data.phone || null, roleId: rid, isActive: data.isActive,
          ...(passwordHash ? { passwordHash } : {}),
        },
      });
      // Role/password/deactivation changes revoke existing sessions.
      if (demoting || deactivating || passwordHash)
        await tx.session.deleteMany({ where: { userId: id } });
      await audit(tx, user.id, "user.updated", "User", id, {
        email: target.email, role: data.role, isActive: data.isActive,
        passwordReset: Boolean(passwordHash),
      });
    });
    revalidatePath("/admin/users");
    return { ok: true, message: `User ${target.email} updated.` };
  });
}
export async function revokeUserSessions(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("users.manage", csrf);
    const db = getDb();
    const count = await db.$transaction(async (tx) => {
      const deleted = await tx.session.deleteMany({ where: { userId: id } });
      await audit(tx, user.id, "user.sessions_revoked", "User", id, { count: deleted.count });
      return deleted.count;
    });
    revalidatePath("/admin/users");
    return { ok: true, message: `Revoked ${count} session(s).` };
  });
}
export async function deleteUser(csrf: string, id: string): Promise<ActionResult> {
  return runAction(async () => {
    const user = await guardMutation("users.manage", csrf);
    const db = getDb();
    const target = await db.user.findUnique({ where: { id }, include: { role: true } });
    if (!target) throw new AdminError("not_found", "User not found.");
    const activeAdminCount = await db.user.count({ where: { isActive: true, role: { name: "ADMIN" } } });
    const guard = userManagementGuard({
      actorId: user.id, targetId: id, targetRole: target.role.name,
      targetIsActive: target.isActive, activeAdminCount, action: "delete",
    });
    if (!guard.ok) throw new AdminError("guard", guard.reason ?? "That change is blocked.");
    await db.$transaction(async (tx) => {
      await tx.user.delete({ where: { id } });
      await audit(tx, user.id, "user.deleted", "User", id, { email: target.email, role: target.role.name });
    });
    revalidatePath("/admin/users");
    return { ok: true, message: `User ${target.email} deleted.` };
  });
}
