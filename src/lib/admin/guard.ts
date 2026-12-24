import "server-only";
import { cookies, headers } from "next/headers";
import { getDb, isDatabaseConfigured } from "@/lib/db/client";
import { CSRF_COOKIE, csrfTokensMatch, originAllowed } from "@/lib/auth/csrf";
import type { Permission } from "@/lib/auth/permissions";
import { requirePermission, type CurrentUser } from "@/lib/auth/session";

export class AdminError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

/**
 * Gate for every admin mutation: DB configured → session → permission →
 * CSRF (origin + double-submit token). Throws AdminError with a safe message.
 */
export async function guardMutation(permission: Permission, csrfToken: string): Promise<CurrentUser> {
  if (!isDatabaseConfigured())
    throw new AdminError("not_configured", "Database is not configured yet. Connect it first (see docs/phase-7-admin.md).");
  let user: CurrentUser;
  try {
    user = await requirePermission(permission);
  } catch {
    throw new AdminError("forbidden", "You do not have permission to do that. Sign in again if your session expired.");
  }
  const [h, jar] = await Promise.all([headers(), cookies()]);
  const originOk = originAllowed({
    origin: h.get("origin"), referer: h.get("referer"), host: h.get("host"),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  });
  if (!originOk || !csrfTokensMatch(jar.get(CSRF_COOKIE)?.value, csrfToken))
    throw new AdminError("csrf", "Security check failed. Refresh the page and try again.");
  return user;
}

/** Gate for admin page reads (no CSRF needed for GET). Returns null → redirect. */
export async function guardPage(permission: Permission): Promise<CurrentUser | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    return await requirePermission(permission);
  } catch {
    return null;
  }
}

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["$transaction"]>[0]>[0];

/** Audit-log a mutation inside the same transaction as the change. */
export async function audit(
  tx: Tx, userId: string, action: string, entity: string,
  entityId: string | null, metadata?: Record<string, unknown>,
) {
  await tx.auditLog.create({
    data: { userId, action, entity, entityId, metadata: (metadata ?? {}) as never },
  });
}

export type ActionResult = { ok: true; message: string; id?: string } | { ok: false; error: string };

/** Wrap a mutation: converts AdminError/Zod/known errors to safe results. */
export async function runAction(fn: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AdminError) return { ok: false, error: err.message };
    const msg = err instanceof Error ? err.message : String(err);
    if (/unique/i.test(msg)) return { ok: false, error: "That value is already in use (duplicate slug/code/email/label)." };
    console.error("[admin] action failed:", msg);
    return { ok: false, error: "Something went wrong saving that. Please try again." };
  }
}
