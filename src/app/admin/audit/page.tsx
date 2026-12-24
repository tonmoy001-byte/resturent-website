import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { FilterField, FilterForm, Pagination } from "@/components/admin/widgets";
import { filterInputCls } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, listAuditAdmin } from "@/lib/admin/queries";

export const metadata = { title: "Admin · Audit log", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminAuditPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { configured, user } = await adminPage("audit.view");
  if (!configured || !user) return <NotConfigured />;
  const sp = await searchParams;
  const { rows, page, pages, total } = await listAuditAdmin(sp);
  return (
    <AdminShell user={user} active="/admin/audit">
      <AdminHeader title="Audit log" sub={`${total} entr(ies). Every admin mutation, login and customer order/reservation event is recorded with its actor.`} />
      <FilterForm>
        <FilterField label="Search action / entity">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="order.status, MenuItem…" className={filterInputCls} />
        </FilterField>
      </FilterForm>
      <section className="border border-charcoal/15 bg-ivory">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-charcoal/55">No audit entries match.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-charcoal/10 text-[11px] uppercase tracking-[.16em] text-charcoal/55">
                  <th className="px-4 py-3 font-medium">Action</th><th className="px-4 py-3 font-medium">Entity</th>
                  <th className="px-4 py-3 font-medium">Actor</th><th className="px-4 py-3 font-medium">Details</th>
                  <th className="px-4 py-3 font-medium">When (Dhaka)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} className="border-b border-charcoal/5 hover:bg-cream/50">
                    <td className="px-4 py-3"><code className="text-olive">{a.action}</code></td>
                    <td className="px-4 py-3">{a.entity}{a.entityId ? <span className="block text-xs text-charcoal/45">{a.entityId}</span> : null}</td>
                    <td className="px-4 py-3">{a.actor}</td>
                    <td className="max-w-[320px] truncate px-4 py-3 text-xs text-charcoal/60" title={a.metadata}>{a.metadata || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-charcoal/60">{dhakaFmt(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Pagination base="/admin/audit" page={page} pages={pages} params={sp} />
    </AdminShell>
  );
}
