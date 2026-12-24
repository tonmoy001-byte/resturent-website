"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { loginSchema } from "@/lib/admin/validation";
import { clientIp, rateLimited } from "@/lib/orders/rate-limit";
import { isAdminRole } from "./permissions";
import {
  DUMMY_PASSWORD_HASH, createSession, destroySession, verifyPassword,
} from "./session";

export type LoginResult = { ok: false; error: string };

/**
 * Admin/staff login. Generic errors + dummy-hash verify (no enumeration),
 * IP+email rate limit, audit-logged success and failure. CUSTOMER accounts
 * cannot use the admin login.
 */
export async function loginAction(input: unknown): Promise<LoginResult> {
  if (!isDatabaseConfigured())
    return { ok: false, error: "Database is not configured yet. Connect it and create the first admin (docs/phase-7-admin.md)." };
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter a valid email and password." };
  const { email, password } = parsed.data;
  const ip = clientIp(new Request("http://internal", { headers: await headers() }));
  if (rateLimited(`login:${ip}`, 10, 10 * 60_000) || rateLimited(`login:${email}`, 10, 10 * 60_000))
    return { ok: false, error: "Too many sign-in attempts. Please wait a few minutes and try again." };

  const db = getDb();
  const user = await db.user.findUnique({ where: { email }, include: { role: true } });
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  const ok = Boolean(user && passwordOk && user.isActive && isAdminRole(user.role.name));
  await db.auditLog.create({
    data: {
      userId: ok ? user!.id : null,
      action: ok ? "auth.login" : "auth.login_failed",
      entity: "User", entityId: user?.id ?? null,
      metadata: { email },
    },
  }).catch(() => {});
  if (!ok) return { ok: false, error: "Email or password is incorrect." };
  await createSession(user!.id);
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}
