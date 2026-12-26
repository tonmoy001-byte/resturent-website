import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { FilterField, FilterForm, Pagination, RowButton } from "@/components/admin/widgets";
import { badge, filterInputCls } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, listReviewsAdmin } from "@/lib/admin/queries";
import { deleteReview, moderateReview } from "@/lib/admin/actions-content";

export const metadata = { title: "Admin · Reviews", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminReviewsPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { configured, user } = await adminPage("reviews.moderate");
  if (!configured || !user) return <NotConfigured />;
  const sp = await searchParams;
  const { rows, page, pages, total } = await listReviewsAdmin(sp);
  return (
    <AdminShell user={user} active="/admin/reviews">
      <AdminHeader title="Reviews" sub={`${total} review(s). Only approved reviews appear on the homepage — nothing is published automatically, and no testimonials are ever fabricated.`} />
      <FilterForm>
        <FilterField label="Status">
          <select name="status" defaultValue={sp.status ?? ""} className={filterInputCls}>
            <option value="">All</option>
            <option value="pending">Pending moderation</option>
            <option value="approved">Approved</option>
          </select>
        </FilterField>
      </FilterForm>
      <section className="border border-charcoal/15 bg-ivory">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-charcoal/55">No reviews yet. Approved guest reviews will show on the homepage.</p>
        ) : (
          <ul className="divide-y divide-charcoal/5">
            {rows.map((r) => (
              <li key={r.id} className="px-5 py-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{r.authorName}</span>
                  <span aria-label={`${r.rating} of 5 stars`} className="text-gold-deep">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                  {badge(r.isApproved ? "Approved" : "Pending", r.isApproved ? "olive" : "gold")}
                  {r.dish && <span className="text-charcoal/50">on {r.dish}</span>}
                  <span className="ml-auto text-xs text-charcoal/45">{dhakaFmt(r.createdAt)}</span>
                </div>
                <p className="mt-2 leading-6 text-charcoal/75">{r.body}</p>
                <div className="mt-3 flex gap-2">
                  <RowButton label={r.isApproved ? "Hide" : "Approve"}
                    action={async (csrf) => { "use server"; return moderateReview(csrf, r.id, !r.isApproved); }} />
                  <RowButton label="Delete" danger
                    action={async (csrf) => { "use server"; return deleteReview(csrf, r.id); }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Pagination base="/admin/reviews" page={page} pages={pages} params={sp} />
    </AdminShell>
  );
}
