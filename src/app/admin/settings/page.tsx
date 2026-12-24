import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { badge } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { getSettingsAdmin } from "@/lib/admin/queries";
import {
  bkashConfigured, cloudinaryConfigured, emailConfigured, sslcommerzConfigured,
} from "@/lib/integrations";

export const metadata = { title: "Admin · Settings", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const { configured, user } = await adminPage("settings.edit");
  if (!configured || !user) return <NotConfigured />;
  const settings = await getSettingsAdmin();
  const values = settings as unknown as Record<string, unknown>;
  const integrations: [string, boolean, string][] = [
    ["Cloudinary images", cloudinaryConfigured(), "CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET"],
    ["Resend email", emailConfigured(), "RESEND_API_KEY / EMAIL_FROM"],
    ["bKash payments", bkashConfigured(), "BKASH_APP_KEY / APP_SECRET / USERNAME / PASSWORD"],
    ["SSLCommerz payments", sslcommerzConfigured(), "SSLCOMMERZ_STORE_ID / STORE_PASSWORD"],
  ];
  return (
    <AdminShell user={user} active="/admin/settings">
      <AdminHeader title="Settings" sub="Currency is BDT and timezone Asia/Dhaka throughout. Sample flags label placeholder values on the storefront — turn them off only when real values replace them." />
      <SettingsForm
        title="Ordering"
        values={values}
        fields={[
          { name: "delivery_fee", label: "Delivery fee (BDT)", type: "number", required: true },
          { name: "minimum_order", label: "Minimum order (BDT)", type: "number", required: true },
          { name: "cod_enabled", label: "Cash on Delivery enabled", type: "checkbox" },
          { name: "delivery_enabled", label: "Delivery enabled", type: "checkbox" },
          { name: "pickup_enabled", label: "Pickup enabled", type: "checkbox" },
          { name: "ordering_is_sample", label: "Ordering values are samples (label in UI)", type: "checkbox" },
          { name: "menu_is_sample", label: "Menu is sample (label in UI)", type: "checkbox" },
        ]}
      />
      <SettingsForm
        title="Reservations"
        values={values}
        fields={[
          { name: "reservation_capacity_per_slot", label: "Capacity per seating (covers)", type: "number", required: true },
          { name: "reservation_slot_interval", label: "Slot interval (minutes)", type: "number", required: true },
          { name: "reservation_seating_duration", label: "Seating duration (minutes)", type: "number", required: true },
          { name: "reservation_lead_time", label: "Lead time (minutes)", type: "number", required: true },
          { name: "reservation_advance_days", label: "Advance window (days)", type: "number", required: true },
          { name: "reservation_max_guests_online", label: "Max guests online", type: "number", required: true },
          { name: "auto_confirm_reservations", label: "Auto-confirm reservations", type: "checkbox", help: "Off = restaurant reviews every request (recommended)" },
          { name: "reservations_is_sample", label: "Hours/capacity are samples (label in UI)", type: "checkbox" },
        ]}
      />
      <section className="border border-charcoal/15 bg-ivory p-5 sm:p-6">
        <h2 className="display mb-2 text-2xl">Integrations</h2>
        <p className="mb-4 text-sm text-charcoal/60">
          Configuration status only — secret values are never shown. Set these
          in <code>.env.local</code> / hosting env, never in chat.
        </p>
        <ul className="space-y-3 text-sm">
          {integrations.map(([name, ok, env]) => (
            <li key={name} className="flex flex-wrap items-center gap-3 border-b border-charcoal/5 pb-2.5">
              <span className="font-medium">{name}</span>
              {badge(ok ? "Configured" : "Not configured", ok ? "olive" : "gold")}
              <code className="ml-auto text-xs text-charcoal/50">{env}</code>
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
