import "server-only";
import { redirect } from "next/navigation";
import { isDatabaseConfigured } from "@/lib/db/client";
import type { Permission } from "@/lib/auth/permissions";
import { guardPage } from "./guard";

/**
 * Page gate: returns { configured:false } for the setup screen, redirects
 * unauthenticated/unauthorized users to login, else returns the user.
 * Authorization is server-side on every page (and again in every action).
 */
export async function adminPage(permission: Permission) {
  if (!isDatabaseConfigured()) return { configured: false as const, user: null };
  const user = await guardPage(permission);
  if (!user) redirect("/admin/login");
  return {
    configured: true as const,
    user: { id: user.id, email: user.email, name: user.name, role: user.role.name },
  };
}
