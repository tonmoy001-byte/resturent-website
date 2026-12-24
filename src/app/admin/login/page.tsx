import { redirect } from "next/navigation";
import { isDatabaseConfigured } from "@/lib/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/permissions";
import { NotConfigured } from "@/components/admin/admin-shell";
import { LoginForm } from "@/components/admin/widgets";

export const metadata = { title: "Admin sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  if (!isDatabaseConfigured()) return <NotConfigured />;
  const user = await getCurrentUser().catch(() => null);
  if (user && isAdminRole(user.role.name)) redirect("/admin");
  return (
    <section className="flex min-h-screen items-center justify-center bg-cream/50 px-4 py-16">
      <LoginForm />
    </section>
  );
}
