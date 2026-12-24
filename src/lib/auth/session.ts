import "server-only";
// Lucia-pattern server sessions: opaque token cookie, SHA-256 hash in DB,
// bcrypt passwords, server-side RBAC (lib/auth/permissions.ts).
// Login/logout actions live in lib/auth/actions.ts.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { CSRF_COOKIE, generateCsrfToken } from "./csrf";
import { hasPermission, type Permission, type RoleName } from "./permissions";

export type { RoleName };
export const SESSION_COOKIE = "foodpark_session";
const SESSION_DAYS = 30;
const ROTATE_AFTER_MS = 24 * 60 * 60 * 1000; // rotate token daily

export const hashPassword = (plain: string) => bcrypt.hash(plain, 12);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);
// Precomputed bcrypt hash of a random string: verifying against it when the
// account does not exist keeps login timing uniform (no user enumeration).
export const DUMMY_PASSWORD_HASH =
  "$2b$12$YjbFRMXQ4JiX3bvMI0KGW.fUaDQc7iSGgDkaX8Mnjs/RHgf/SAJ4C";
export const hashSessionToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
});

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await getDb().session.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5),
    },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, cookieOpts(SESSION_DAYS * 86400));
  // Double-submit CSRF token (readable by our own JS, echoed on mutations).
  jar.set(CSRF_COOKIE, generateCsrfToken(), { ...cookieOpts(SESSION_DAYS * 86400), httpOnly: false });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token && isDatabaseConfigured())
    await getDb().session.deleteMany({ where: { tokenHash: hashSessionToken(token) } }).catch(() => {});
  jar.delete(SESSION_COOKIE);
  jar.delete(CSRF_COOKIE);
}

export async function getCurrentUser() {
  if (!isDatabaseConfigured()) return null;
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await getDb().session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: { include: { role: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.isActive) return null;
  // Token rotation: sessions older than a day get a fresh token + expiry.
  // Best-effort — cookie writes are not allowed during RSC render, so this
  // succeeds in actions/route handlers and is skipped silently on pages.
  if (Date.now() - session.createdAt.getTime() > ROTATE_AFTER_MS) {
    try {
      const next = randomBytes(32).toString("base64url");
      await getDb().session.update({
        where: { id: session.id },
        data: { tokenHash: hashSessionToken(next), expiresAt: new Date(Date.now() + SESSION_DAYS * 864e5), createdAt: new Date() },
      });
      jar.set(SESSION_COOKIE, next, cookieOpts(SESSION_DAYS * 86400));
      jar.set(CSRF_COOKIE, generateCsrfToken(), { ...cookieOpts(SESSION_DAYS * 86400), httpOnly: false });
    } catch { /* read-only cookie context; next mutation rotates */ }
  }
  return session.user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireRole(...roles: RoleName[]) {
  const user = await getCurrentUser();
  if (!user || !roles.includes(user.role.name as RoleName)) throw new Error("FORBIDDEN");
  return user;
}
export async function requirePermission(permission: Permission) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.role.name, permission)) throw new Error("FORBIDDEN");
  return user;
}
export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a); const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
