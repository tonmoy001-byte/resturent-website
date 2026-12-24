import { AdminHeader, AdminShell, NotConfigured } from "@/components/admin/admin-shell";
import { EntityManager } from "@/components/admin/entity-manager";
import { RowButton } from "@/components/admin/widgets";
import { badge } from "@/components/admin/ui";
import { adminPage } from "@/lib/admin/page";
import { dhakaFmt, listUsersAdmin } from "@/lib/admin/queries";
import { createUser, deleteUser, revokeUserSessions, updateUser } from "@/lib/admin/actions-content";

export const metadata = { title: "Admin · Users", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const { configured, user } = await adminPage("users.manage");
  if (!configured || !user) return <NotConfigured />;
  const rows = await listUsersAdmin();
  return (
    <AdminShell user={user} active="/admin/users">
      <AdminHeader title="Users" sub="Admins have full access; staff handle orders, reservations, availability and reviews; customers have no admin access. You cannot deactivate/demote/delete yourself or the last active admin. Role, password and deactivation changes revoke sessions." />
      <EntityManager
        title="Accounts" createLabel="Add user"
        columns={[
          { key: "name", label: "Name" }, { key: "email", label: "Email" },
          { key: "role", label: "Role" }, { key: "status", label: "Status" },
        ]}
        rows={rows.map((u) => ({
          id: u.id,
          cells: {
            name: u.name, email: u.email, role: u.role,
            status: `${u.isActive ? "Active" : "Inactive"} · ${u.sessions} session(s)`,
          },
          values: { name: u.name, email: u.email, phone: u.phone, role: u.role, isActive: u.isActive, password: "" },
          searchText: `${u.name} ${u.email} ${u.role}`,
        }))}
        fields={[
          { name: "name", label: "Name", type: "text", required: true },
          { name: "email", label: "Email (new users; ignored on edit)", type: "text", required: true },
          { name: "phone", label: "Phone", type: "text" },
          { name: "role", label: "Role", type: "select", options: [
            { value: "ADMIN", label: "Admin — full access" },
            { value: "STAFF", label: "Staff — operations" },
            { value: "CUSTOMER", label: "Customer — no admin" },
          ] },
          { name: "password", label: "Password (new user / reset; blank = keep)", type: "password", help: "At least 10 characters. Share securely." },
          { name: "isActive", label: "Active", type: "checkbox" },
        ]}
        defaults={{ role: "STAFF", isActive: true }}
        saveAction={async (csrf, id, values) => {
          "use server";
          return id ? updateUser(csrf, id, values) : createUser(csrf, values);
        }}
        deleteAction={deleteUser}
        emptyText="No users yet."
      />
      <section className="border border-charcoal/15 bg-ivory p-5">
        <h2 className="display mb-4 text-2xl">Sessions</h2>
        <ul className="space-y-2.5 text-sm">
          {rows.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-2 border-b border-charcoal/5 pb-2">
              <span className="font-medium">{u.email}</span>
              {badge(u.role, u.role === "ADMIN" ? "olive" : "grey")}
              <span className="text-charcoal/55">{u.sessions} active session(s) · joined {dhakaFmt(u.createdAt)}</span>
              <span className="ml-auto">
                <RowButton label="Revoke sessions"
                  action={async (csrf) => { "use server"; return revokeUserSessions(csrf, u.id); }} />
              </span>
            </li>
          ))}
        </ul>
      </section>
    </AdminShell>
  );
}
