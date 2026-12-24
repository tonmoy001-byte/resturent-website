import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { EntityManager, type EntityRow } from "@/components/admin/entity-manager";
import { RowButton } from "@/components/admin/widgets";
import { adminPage } from "@/lib/admin/page";
import { listMenuAdmin } from "@/lib/admin/queries";
import {
  deleteAddOn, deleteMenuItem, deleteVariant,
  saveAddOn, saveMenuItem, saveVariant, setMenuAvailability,
} from "@/lib/admin/actions-menu";
import { hasPermission } from "@/lib/auth/permissions";
import { formatBDT } from "@/lib/menu/filters";

export const metadata = { title: "Admin · Menu", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminMenuPage() {
  const { configured, user } = await adminPage("menu.view");
  if (!configured || !user) return <NotConfigured />;
  const canEdit = hasPermission(user.role, "menu.edit");
  const { categories, items, addOns } = await listMenuAdmin();
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));
  const itemOptions = items.map((i) => ({ value: i.id, label: i.name }));

  const itemRows: EntityRow[] = items.map((i) => ({
    id: i.id,
    cells: {
      name: i.name, category: i.categoryName, price: formatBDT(i.price),
      status: i.isArchived ? "Archived" : i.isAvailable ? (i.isFeatured ? "Available · Featured" : "Available") : "Unavailable",
      slug: i.slug,
    },
    values: { ...i },
    searchText: `${i.name} ${i.categoryName} ${i.slug} ${i.ingredients}`,
  }));
  const variantRows: EntityRow[] = items.flatMap((i) => i.variants.map((v) => ({
    id: v.id,
    cells: { dish: i.name, name: v.name, delta: `${v.priceDelta >= 0 ? "+" : ""}${formatBDT(v.priceDelta)}`, def: v.isDefault ? "Default" : "" },
    values: { ...v },
    searchText: `${i.name} ${v.name}`,
  })));
  const addOnRows: EntityRow[] = addOns.map((a) => ({
    id: a.id,
    cells: { name: a.name, price: formatBDT(a.price), attached: `${a.menuItemIds.length} dish(es)`, active: a.isActive ? "Active" : "Inactive" },
    values: { ...a },
    searchText: a.name,
  }));

  return (
    <AdminShell user={user} active="/admin/menu">
      <AdminHeader title="Menu" sub={canEdit
        ? "Create, edit, archive dishes; manage portions and add-ons. Changes refresh the storefront immediately. Sample dishes (sample- slugs) should be archived once the real menu is in."
        : "Staff view: you can toggle dish availability. Prices and structure need an admin."} />
      {!canEdit && (
        <section className="mb-10 border border-charcoal/15 bg-ivory">
          <h2 className="display border-b border-charcoal/10 px-5 py-3.5 text-2xl">Availability</h2>
          <ul className="divide-y divide-charcoal/5">
            {items.filter((i) => !i.isArchived).map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className="font-medium">{i.name}</span>
                <span className="text-charcoal/55">{i.categoryName} · {formatBDT(i.price)}</span>
                <span className="ml-auto">
                  <RowButton label={i.isAvailable ? "Mark unavailable" : "Mark available"}
                    action={async (csrf) => { "use server"; return setMenuAvailability(csrf, i.id, !i.isAvailable); }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <EntityManager
        title="Dishes" createLabel="Add dish" readOnly={!canEdit}
        columns={[
          { key: "name", label: "Dish" }, { key: "category", label: "Category" },
          { key: "price", label: "Price (BDT)" }, { key: "status", label: "Status" }, { key: "slug", label: "Slug" },
        ]}
        rows={itemRows}
        fields={[
          { name: "name", label: "Dish name", type: "text", required: true },
          { name: "categoryId", label: "Category", type: "select", options: categoryOptions, required: true },
          { name: "price", label: "Price (BDT)", type: "number", required: true },
          { name: "slug", label: "Slug (blank = from name)", type: "text" },
          { name: "shortDescription", label: "Short description", type: "text" },
          { name: "preparationInfo", label: "Preparation info", type: "text", placeholder: "20–25 minutes" },
          { name: "description", label: "Description", type: "textarea" },
          { name: "ingredients", label: "Ingredients (comma separated)", type: "textarea" },
          { name: "dietary", label: "Dietary (comma separated)", type: "text", placeholder: "vegetarian, gluten-free, spicy" },
          { name: "allergens", label: "Allergens (comma separated)", type: "text" },
          { name: "imageUrl", label: "Main image", type: "image" },
          { name: "imageAlt", label: "Image alt text", type: "text" },
          { name: "sortOrder", label: "Sort order", type: "number" },
          { name: "isAvailable", label: "Available", type: "checkbox" },
          { name: "isFeatured", label: "Featured (signature)", type: "checkbox" },
          { name: "isArchived", label: "Archived (hidden)", type: "checkbox" },
        ]}
        defaults={{ isAvailable: true, sortOrder: 0 }}
        saveAction={saveMenuItem} deleteAction={deleteMenuItem}
        emptyText="No dishes yet. Add the first dish, or run the seed for labelled samples."
      />
      {canEdit && (
        <>
          <EntityManager
            title="Portions / variants" createLabel="Add portion"
            columns={[
              { key: "dish", label: "Dish" }, { key: "name", label: "Portion" },
              { key: "delta", label: "Price difference" }, { key: "def", label: "" },
            ]}
            rows={variantRows}
            fields={[
              { name: "menuItemId", label: "Dish", type: "select", options: itemOptions, required: true },
              { name: "name", label: "Portion name", type: "text", required: true, placeholder: "Large" },
              { name: "priceDelta", label: "Price difference (BDT, can be negative)", type: "number", required: true },
              { name: "sortOrder", label: "Sort order", type: "number" },
              { name: "isDefault", label: "Default portion", type: "checkbox" },
            ]}
            defaults={{ sortOrder: 0, priceDelta: 0 }}
            saveAction={saveVariant} deleteAction={deleteVariant}
            emptyText="No portions yet."
          />
          <EntityManager
            title="Add-ons" createLabel="Add add-on"
            columns={[
              { key: "name", label: "Add-on" }, { key: "price", label: "Price" },
              { key: "attached", label: "Attached to" }, { key: "active", label: "Status" },
            ]}
            rows={addOnRows}
            fields={[
              { name: "name", label: "Add-on name", type: "text", required: true },
              { name: "price", label: "Price (BDT)", type: "number", required: true },
              { name: "menuItemIds", label: "Attach to dishes", type: "multiselect", options: itemOptions },
              { name: "isActive", label: "Active", type: "checkbox" },
            ]}
            defaults={{ isActive: true }}
            saveAction={saveAddOn} deleteAction={deleteAddOn}
            emptyText="No add-ons yet."
          />
          <p className="text-sm text-charcoal/60">
            Archive/restore: use the Archived checkbox in the dish form
            (dishes in past orders cannot be deleted — archive instead).
            Availability quick-toggle is on the staff view of this page.
          </p>
        </>
      )}
    </AdminShell>
  );
}
