// Role → permission matrix. Enforced server-side in every admin action/route
// (see lib/admin/guard.ts); hiding UI is never the authorization.
export type RoleName = "ADMIN" | "STAFF" | "CUSTOMER";

export const PERMISSIONS = [
  "dashboard.view",
  "menu.view", "menu.edit", "menu.availability",
  "categories.edit",
  "orders.view", "orders.update", "orders.payment",
  "reservations.view", "reservations.update",
  "customers.view",
  "gallery.edit",
  "content.edit",
  "coupons.edit",
  "reviews.moderate",
  "settings.edit",
  "users.manage",
  "audit.view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

// ADMIN: everything. STAFF: day-to-day operations only — orders,
// reservations, menu availability (not prices/structure), dashboard,
// customers (read), reviews moderation. CUSTOMER: no admin access.
const MATRIX: Record<RoleName, readonly Permission[]> = {
  ADMIN: PERMISSIONS,
  STAFF: [
    "dashboard.view",
    "menu.view", "menu.availability",
    "orders.view", "orders.update",
    "reservations.view", "reservations.update",
    "customers.view",
    "reviews.moderate",
  ],
  CUSTOMER: [],
};

export const hasPermission = (role: string | null | undefined, permission: Permission): boolean =>
  role === "ADMIN" || role === "STAFF" || role === "CUSTOMER"
    ? MATRIX[role as RoleName].includes(permission)
    : false;

export const permissionsFor = (role: RoleName): readonly Permission[] => MATRIX[role];
export const isAdminRole = (role: string | null | undefined) => role === "ADMIN" || role === "STAFF";
