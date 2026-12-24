import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { EntityManager } from "@/components/admin/entity-manager";
import { adminPage } from "@/lib/admin/page";
import { listGalleryAdmin } from "@/lib/admin/queries";
import { deleteGalleryImage, moveGalleryImage, saveGalleryImage } from "@/lib/admin/actions-content";
import { cloudinaryConfigured } from "@/lib/integrations";

export const metadata = { title: "Admin · Gallery", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminGalleryPage() {
  const { configured, user } = await adminPage("gallery.edit");
  if (!configured || !user) return <NotConfigured />;
  const rows = await listGalleryAdmin();
  return (
    <AdminShell user={user} active="/admin/gallery">
      <AdminHeader title="Gallery" sub={`Storefront gallery images in display order. ${cloudinaryConfigured() ? "Cloudinary upload is configured." : "Cloudinary is not configured yet — paste image URLs, or set CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET to enable uploads."} Sample images should be replaced with real photography.`} />
      <EntityManager
        title="Gallery images" createLabel="Add image"
        columns={[
          { key: "caption", label: "Caption" }, { key: "category", label: "Category" },
          { key: "url", label: "Image" }, { key: "active", label: "Status" },
        ]}
        rows={rows.map((g) => ({
          id: g.id,
          cells: { caption: g.caption || g.alt || "—", category: g.category, url: g.url, active: g.isActive ? "Active" : "Inactive" },
          values: { ...g },
          searchText: `${g.caption} ${g.alt} ${g.category}`,
        }))}
        fields={[
          { name: "url", label: "Image", type: "image", required: true },
          { name: "category", label: "Category", type: "select", options: ["FOOD", "INTERIOR", "KITCHEN", "EVENTS", "DINING"].map((c) => ({ value: c, label: c })) },
          { name: "caption", label: "Caption", type: "text" },
          { name: "alt", label: "Alt text", type: "text" },
          { name: "sortOrder", label: "Sort order", type: "number" },
          { name: "isActive", label: "Active", type: "checkbox" },
        ]}
        defaults={{ isActive: true, sortOrder: rows.length, category: "FOOD" }}
        saveAction={saveGalleryImage} deleteAction={deleteGalleryImage} moveAction={moveGalleryImage}
        emptyText="No gallery images yet."
      />
    </AdminShell>
  );
}
