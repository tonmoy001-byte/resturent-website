import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { RowButton } from "@/components/admin/widgets";
import { badge } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, getSettingsAdmin, listInboxAdmin } from "@/lib/admin/queries";
import { deleteMessage, setMessageRead, setSubscriberActive } from "@/lib/admin/actions-content";

export const metadata = { title: "Admin · Content", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const { configured, user } = await adminPage("content.edit");
  if (!configured || !user) return <NotConfigured />;
  const [settings, inbox] = await Promise.all([getSettingsAdmin(), listInboxAdmin()]);
  const card = "border border-charcoal/15 bg-ivory p-5";
  return (
    <AdminShell user={user} active="/admin/content">
      <AdminHeader title="Content" sub="Homepage, about, contact and footer copy. Placeholders stay labelled on the storefront until real information replaces them. Featured dishes are chosen in Menu (Featured checkbox)." />
      <SettingsForm
        title="Homepage & brand copy"
        values={settings as unknown as Record<string, unknown>}
        fields={[
          { name: "hero_headline", label: "Hero headline", type: "text", placeholder: "An Artful Expression of Taste." },
          { name: "hero_subtext", label: "Hero subtext", type: "textarea" },
          { name: "about_story", label: "About / our story", type: "textarea" },
          { name: "footer_text", label: "Footer text", type: "textarea" },
        ]}
      />
      <SettingsForm
        title="Contact & socials"
        values={settings as unknown as Record<string, unknown>}
        fields={[
          { name: "restaurant_name", label: "Restaurant name", type: "text", required: true },
          { name: "address", label: "Address", type: "text", placeholder: "To be provided" },
          { name: "phone", label: "Phone", type: "text" },
          { name: "email", label: "Email", type: "text" },
          { name: "opening_hours", label: "Opening hours (display text)", type: "text" },
          { name: "map_embed_url", label: "Map embed URL (https, optional)", type: "text" },
          { name: "social_links", label: "Social links JSON", type: "textarea", help: '[{"label":"Facebook","url":"https://…"}]' },
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Contact messages</h2>
          {inbox.messages.length ? (
            <ul className="space-y-4 text-sm">
              {inbox.messages.map((m) => (
                <li key={m.id} className="border-b border-charcoal/5 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{m.subject}</span>
                    {badge(m.isRead ? "Read" : "Unread", m.isRead ? "grey" : "gold")}
                    <span className="ml-auto text-xs text-charcoal/45">{dhakaFmt(m.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-charcoal/60">{m.name} · {m.email}{m.phone ? ` · ${m.phone}` : ""}</p>
                  <p className="mt-1.5 leading-6 text-charcoal/75">{m.message}</p>
                  <div className="mt-2 flex gap-2">
                    <RowButton label={m.isRead ? "Mark unread" : "Mark read"}
                      action={async (csrf) => { "use server"; return setMessageRead(csrf, m.id, !m.isRead); }} />
                    <RowButton label="Delete" danger
                      action={async (csrf) => { "use server"; return deleteMessage(csrf, m.id); }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No contact messages yet.</p>}
        </section>
        <section className={card}>
          <h2 className="display mb-4 text-2xl">Newsletter subscribers</h2>
          {inbox.subscribers.length ? (
            <ul className="space-y-2.5 text-sm">
              {inbox.subscribers.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 border-b border-charcoal/5 pb-2">
                  <span>{s.email}</span>
                  {badge(s.isActive ? "Active" : "Inactive", s.isActive ? "olive" : "grey")}
                  <span className="text-xs text-charcoal/45">{dhakaFmt(s.createdAt)}</span>
                  <span className="ml-auto">
                    <RowButton label={s.isActive ? "Deactivate" : "Reactivate"}
                      action={async (csrf) => { "use server"; return setSubscriberActive(csrf, s.id, !s.isActive); }} />
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-charcoal/55">No subscribers yet.</p>}
        </section>
      </div>
    </AdminShell>
  );
}
