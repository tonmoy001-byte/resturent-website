import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { EntityManager } from "@/components/admin/entity-manager";
import { FilterField, FilterForm, Pagination, StatusActions } from "@/components/admin/widgets";
import { badge, filterInputCls } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, getSettingsAdmin, listReservations } from "@/lib/admin/queries";
import { deleteTable, editReservation, saveHours, saveTable, updateReservationStatus } from "@/lib/admin/actions-ops";
import { hasPermission } from "@/lib/auth/permissions";
import { RESERVATION_STATUSES, RESERVATION_STATUS_LABELS, canTransitionReservation, type ReservationStatus } from "@/lib/reservations/service";
import { dhakaToday, formatTimeLabel } from "@/lib/reservations/availability";

export const metadata = { title: "Admin · Reservations", robots: { index: false } };
export const dynamic = "force-dynamic";
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function AdminReservationsPage({
  searchParams,
}: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { configured, user } = await adminPage("reservations.view");
  if (!configured || !user) return <NotConfigured />;
  const sp = await searchParams;
  const [{ rows, page, pages, total, tables, hours }, settings] = await Promise.all([
    listReservations(sp), getSettingsAdmin(),
  ]);
  const canSettings = hasPermission(user.role, "settings.edit");
  const scheduleDate = sp.date ?? dhakaToday();
  const dayRows = rows.filter((r) => r.date === scheduleDate && ["PENDING", "CONFIRMED", "SEATED"].includes(r.status));
  const covers = dayRows.reduce((s, r) => s + r.guests, 0);

  const optionsFor = (status: string) =>
    RESERVATION_STATUSES.filter((s) => canTransitionReservation(status as ReservationStatus, s)).map((s) => ({
      value: s,
      label: s === "CONFIRMED" ? "Approve" : s === "REJECTED" ? "Reject" : RESERVATION_STATUS_LABELS[s],
      needsReason: s === "REJECTED" || s === "CANCELLED",
      danger: s === "REJECTED" || s === "CANCELLED",
    }));

  return (
    <AdminShell user={user} active="/admin/reservations">
      <AdminHeader title="Reservations" sub={`${total} reservation(s). Requests arrive PENDING — approve or reject here. Auto-confirm is currently ${settings.auto_confirm_reservations ? "ON (change in Settings)" : "OFF"}. Capacity ${settings.reservation_capacity_per_slot} covers per seating${settings.reservations_is_sample ? " (sample values)" : ""}.`} />
      <FilterForm>
        <FilterField label="Search">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Reference, name, phone" className={filterInputCls} />
        </FilterField>
        <FilterField label="Status">
          <select name="status" defaultValue={sp.status ?? ""} className={filterInputCls}>
            <option value="">All statuses</option>
            {RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{RESERVATION_STATUS_LABELS[s]}</option>)}
          </select>
        </FilterField>
        <FilterField label="Date (daily schedule)">
          <input type="date" name="date" defaultValue={sp.date ?? ""} className={filterInputCls} />
        </FilterField>
      </FilterForm>

      <section className="mb-6 border border-charcoal/15 bg-ivory p-5">
        <h2 className="display text-2xl">Daily schedule — {scheduleDate}</h2>
        <p className="mt-1 text-sm text-charcoal/60">
          {dayRows.length} holding reservation(s) on this page · {covers} covers
          {sp.date ? "" : " (filter by date for a full day)"}
        </p>
        {dayRows.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm">
            {dayRows.map((r) => (
              <li key={r.id} className="flex flex-wrap gap-x-3 border-b border-charcoal/5 pb-1.5">
                <span className="font-medium">{formatTimeLabel(r.time)}</span>
                <span>{r.customerName} · {r.guests} guests</span>
                <span className="text-charcoal/50">{r.reference}{r.tableLabel ? ` · Table ${r.tableLabel}` : ""}</span>
                {badge(RESERVATION_STATUS_LABELS[r.status as ReservationStatus], r.status === "PENDING" ? "gold" : "olive")}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border border-charcoal/15 bg-ivory">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-charcoal/55">No reservations match.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr className="border-b border-charcoal/10 text-[11px] uppercase tracking-[.16em] text-charcoal/55">
                  <th className="px-4 py-3 font-medium">Reservation</th><th className="px-4 py-3 font-medium">Guest</th>
                  <th className="px-4 py-3 font-medium">When</th><th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-charcoal/5 hover:bg-cream/50">
                    <td className="px-4 py-3">
                      <span className="font-medium">{r.reference}</span>
                      <p className="text-xs text-charcoal/50">{r.occasion || "—"}{r.specialRequests ? ` · ${r.specialRequests}` : ""}</p>
                    </td>
                    <td className="px-4 py-3">{r.customerName}<p className="text-xs text-charcoal/50">{r.customerPhone}{r.customerEmail ? ` · ${r.customerEmail}` : ""}</p></td>
                    <td className="whitespace-nowrap px-4 py-3">{r.date} · {formatTimeLabel(r.time)}
                      <p className="text-xs text-charcoal/50">{r.guests} guests{r.tableLabel ? ` · Table ${r.tableLabel}` : ""}</p></td>
                    <td className="px-4 py-3">{badge(RESERVATION_STATUS_LABELS[r.status as ReservationStatus],
                      r.status === "PENDING" ? "gold" : r.status === "CONFIRMED" || r.status === "SEATED" ? "olive"
                      : r.status === "REJECTED" || r.status === "CANCELLED" ? "red" : "grey")}
                      <p className="mt-1 text-xs text-charcoal/45">{dhakaFmt(r.createdAt)}</p></td>
                    <td className="px-4 py-3"><StatusActions id={r.id} options={optionsFor(r.status)} action={updateReservationStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Pagination base="/admin/reservations" page={page} pages={pages} params={sp} />

      <div className="mt-8">
        <EntityManager
          title="Edit reservation (date / time / guests / table)" createLabel="Edit"
          columns={[
            { key: "ref", label: "Reference" }, { key: "guest", label: "Guest" },
            { key: "when", label: "When" }, { key: "status", label: "Status" },
          ]}
          rows={rows.filter((r) => ["PENDING", "CONFIRMED", "SEATED"].includes(r.status)).map((r) => ({
            id: r.id,
            cells: { ref: r.reference, guest: r.customerName, when: `${r.date} ${r.time} · ${r.guests} guests`, status: r.status },
            values: { date: r.date, time: r.time, guests: r.guests, occasion: r.occasion, specialRequests: r.specialRequests, tableId: r.tableId },
            searchText: `${r.reference} ${r.customerName}`,
          }))}
          fields={[
            { name: "date", label: "Date", type: "date", required: true },
            { name: "time", label: "Time (HH:MM, Dhaka)", type: "text", required: true, placeholder: "19:30" },
            { name: "guests", label: "Guests", type: "number", required: true },
            { name: "tableId", label: "Table", type: "select", options: [{ value: "", label: "No table assigned" }, ...tables.filter((t) => t.isActive).map((t) => ({ value: t.id, label: `${t.label} (seats ${t.capacity})` }))] },
            { name: "occasion", label: "Occasion", type: "text" },
            { name: "specialRequests", label: "Special requests", type: "textarea" },
          ]}
          saveAction={async (csrf, id, values) => {
            "use server";
            if (!id) return { ok: false as const, error: "Pick a reservation from the list to edit." };
            return editReservation(csrf, id, values);
          }}
          emptyText="No editable reservations on this page. Capacity is rechecked in a transaction when saving."
        />
      </div>

      {canSettings && (
        <>
          <EntityManager
            title="Tables" createLabel="Add table"
            columns={[
              { key: "label", label: "Table" }, { key: "capacity", label: "Seats" }, { key: "active", label: "Status" },
            ]}
            rows={tables.map((t) => ({
              id: t.id,
              cells: { label: t.label, capacity: String(t.capacity), active: t.isActive ? "Active" : "Inactive" },
              values: { ...t }, searchText: t.label,
            }))}
            fields={[
              { name: "label", label: "Table label", type: "text", required: true },
              { name: "capacity", label: "Seats", type: "number", required: true },
              { name: "isActive", label: "Active", type: "checkbox" },
            ]}
            defaults={{ isActive: true, capacity: 4 }}
            saveAction={saveTable} deleteAction={deleteTable}
            emptyText="No tables yet. Sample tables are seeded; replace with the real floor plan."
          />
          <EntityManager
            title="Opening hours (Asia/Dhaka)" createLabel="Edit day"
            columns={[
              { key: "day", label: "Day" }, { key: "hours", label: "Hours" },
            ]}
            rows={DAYS.map((day, i) => {
              const h = hours.find((x) => x.dayOfWeek === i);
              return {
                id: String(i),
                cells: { day, hours: !h || h.isClosed ? "Closed" : `${h.opensAt} – ${h.closesAt}` },
                values: { dayOfWeek: i, opensAt: h?.opensAt ?? "12:00", closesAt: h?.closesAt ?? "22:30", isClosed: h?.isClosed ?? false },
                searchText: day,
              };
            })}
            fields={[
              { name: "dayOfWeek", label: "Day (0 Sun – 6 Sat)", type: "number", required: true },
              { name: "opensAt", label: "Opens (HH:MM)", type: "text", placeholder: "12:00" },
              { name: "closesAt", label: "Closes (HH:MM)", type: "text", placeholder: "22:30" },
              { name: "isClosed", label: "Closed this day", type: "checkbox" },
            ]}
            saveAction={async (csrf, _id, values) => { "use server"; return saveHours(csrf, values); }}
            emptyText=""
          />
          <p className="text-sm text-charcoal/60">
            Slot interval, seating length, lead time, advance window, guest cap,
            capacity and auto-confirm live in <a href="/admin/settings" className="text-olive underline">Settings</a>.
          </p>
        </>
      )}
    </AdminShell>
  );
}
