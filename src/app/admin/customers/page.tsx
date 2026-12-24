import Link from "next/link";
import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { FilterField, FilterForm, Pagination } from "@/components/admin/widgets";
import { filterInputCls } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, listCustomers } from "@/lib/admin/queries";
import { formatPaisa } from "@/lib/orders/pricing";

export const metadata = { title: "Admin · Customers", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminCustomersPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { configured, user } = await adminPage("customers.view");
  if (!configured || !user) return <NotConfigured />;
  const sp = await searchParams;
  const { rows, page, pages, total } = await listCustomers(sp);
  return (
    <AdminShell user={user} active="/admin/customers">
      <AdminHeader title="Customers" sub={`${total} customer(s) derived from order contacts. Privacy-minimal: name, phone, order history — no address book is kept.`} />
      <FilterForm>
        <FilterField label="Search">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Name or phone" className={filterInputCls} />
        </FilterField>
      </FilterForm>
      <section className="border border-charcoal/15 bg-ivory">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-charcoal/55">No customers yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-charcoal/10 text-[11px] uppercase tracking-[.16em] text-charcoal/55">
                  <th className="px-4 py-3 font-medium">Customer</th><th className="px-4 py-3 font-medium">Orders</th>
                  <th className="px-4 py-3 font-medium">Lifetime total</th><th className="px-4 py-3 font-medium">Last order</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.phone} className="border-b border-charcoal/5 hover:bg-cream/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/customers/${encodeURIComponent(c.phone)}`} className="font-medium text-olive hover:underline">{c.name}</Link>
                      <p className="text-xs text-charcoal/50">{c.phone}</p>
                    </td>
                    <td className="px-4 py-3">{c.orders}</td>
                    <td className="px-4 py-3">{formatPaisa(c.spentPaisa)}</td>
                    <td className="px-4 py-3 text-charcoal/60">{dhakaFmt(c.lastOrderAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Pagination base="/admin/customers" page={page} pages={pages} params={sp} />
    </AdminShell>
  );
}
