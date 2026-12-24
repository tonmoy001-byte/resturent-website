import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { EntityManager } from "@/components/admin/entity-manager";
import { adminPage } from "@/lib/admin/page";
import { listCouponsAdmin } from "@/lib/admin/queries";
import { deleteCoupon, saveCoupon } from "@/lib/admin/actions-content";
import { formatBDT } from "@/lib/menu/filters";

export const metadata = { title: "Admin · Coupons", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  const { configured, user } = await adminPage("coupons.edit");
  if (!configured || !user) return <NotConfigured />;
  const rows = await listCouponsAdmin();
  return (
    <AdminShell user={user} active="/admin/coupons">
      <AdminHeader title="Coupons" sub="Discount codes validated server-side at checkout (caps, minimums, expiry, redemption limits). The seeded WELCOME10 is a sample — deactivate it before launch if not wanted." />
      <EntityManager
        title="Coupons" createLabel="Add coupon"
        columns={[
          { key: "code", label: "Code" }, { key: "value", label: "Discount" },
          { key: "redeemed", label: "Redeemed" }, { key: "active", label: "Status" },
        ]}
        rows={rows.map((c) => ({
          id: c.id,
          cells: {
            code: c.code,
            value: c.type === "PERCENT" ? `${c.value}%${c.maxDiscount ? ` up to ${formatBDT(c.maxDiscount)}` : ""}` : formatBDT(c.value),
            redeemed: `${c.redeemed}${c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}`,
            active: c.isActive ? "Active" : "Inactive",
          },
          values: { ...c },
          searchText: c.code,
        }))}
        fields={[
          { name: "code", label: "Code", type: "text", required: true, placeholder: "WELCOME10" },
          { name: "type", label: "Type", type: "select", options: [{ value: "PERCENT", label: "Percent %" }, { value: "FIXED", label: "Fixed BDT" }] },
          { name: "value", label: "Value (% or BDT)", type: "number", required: true },
          { name: "minSubtotal", label: "Minimum subtotal (BDT, optional)", type: "number" },
          { name: "maxDiscount", label: "Max discount cap (BDT, optional)", type: "number" },
          { name: "maxRedemptions", label: "Max redemptions (optional)", type: "number" },
          { name: "startsAt", label: "Starts", type: "date" },
          { name: "endsAt", label: "Ends", type: "date" },
          { name: "isActive", label: "Active", type: "checkbox" },
        ]}
        defaults={{ isActive: true, type: "PERCENT" }}
        saveAction={saveCoupon} deleteAction={deleteCoupon}
        emptyText="No coupons yet."
      />
    </AdminShell>
  );
}
