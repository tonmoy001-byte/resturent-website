import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { EntityManager } from "@/components/admin/entity-manager";
import { adminPage } from "@/lib/admin/page";
import { listMenuAdmin } from "@/lib/admin/queries";
import { deleteCategory, moveCategory, saveCategory } from "@/lib/admin/actions-menu";
import { hasPermission } from "@/lib/auth/permissions";

export const metadata = { title: "Admin · Categories", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const { configured, user } = await adminPage("menu.view");
  if (!configured || !user) return <NotConfigured />;
  const canEdit = hasPermission(user.role, "categories.edit");
  const { categories } = await listMenuAdmin();
  return (
    <AdminShell user={user} active="/admin/categories">
      <AdminHeader title="Categories" sub="Menu chapters in display order. Use the arrows to reorder; inactive categories (and their dishes) disappear from the storefront." />
      <EntityManager
        title="Categories" createLabel="Add category" readOnly={!canEdit}
        columns={[
          { key: "name", label: "Category" }, { key: "slug", label: "Slug" },
          { key: "items", label: "Dishes" }, { key: "active", label: "Status" },
        ]}
        rows={categories.map((c) => ({
          id: c.id,
          cells: { name: c.name, slug: c.slug, items: String(c.itemCount), active: c.isActive ? "Active" : "Inactive" },
          values: { ...c },
          searchText: `${c.name} ${c.slug}`,
        }))}
        fields={[
          { name: "name", label: "Category name", type: "text", required: true },
          { name: "slug", label: "Slug (blank = from name)", type: "text" },
          { name: "description", label: "Description", type: "textarea" },
          { name: "imageUrl", label: "Image", type: "image" },
          { name: "sortOrder", label: "Sort order", type: "number" },
          { name: "isActive", label: "Active", type: "checkbox" },
        ]}
        defaults={{ isActive: true, sortOrder: categories.length }}
        saveAction={saveCategory} deleteAction={deleteCategory} moveAction={moveCategory}
        emptyText="No categories yet."
      />
    </AdminShell>
  );
}
