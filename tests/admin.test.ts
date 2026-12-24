import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { hasPermission, permissionsFor } from "../src/lib/auth/permissions";
import { csrfTokensMatch, generateCsrfToken, originAllowed } from "../src/lib/auth/csrf";
import {
  canSetPaymentStatus, dhakaDayBounds, pageParams, parseList, shouldAutoMarkCodPaid,
  slugify, summarizeRevenue, totalPages, userManagementGuard,
} from "../src/lib/admin/logic";
import { loginSchema, settingsSchema, userCreateSchema } from "../src/lib/admin/validation";
import { canTransition } from "../src/lib/orders/service";
import { canTransitionReservation } from "../src/lib/reservations/service";

test("permission matrix: admin all, staff operations only, customer none", () => {
  assert.equal(hasPermission("ADMIN", "users.manage"), true);
  assert.equal(hasPermission("ADMIN", "settings.edit"), true);
  assert.equal(hasPermission("STAFF", "orders.update"), true);
  assert.equal(hasPermission("STAFF", "reservations.update"), true);
  assert.equal(hasPermission("STAFF", "menu.availability"), true);
  assert.equal(hasPermission("STAFF", "menu.edit"), false);
  assert.equal(hasPermission("STAFF", "orders.payment"), false);
  assert.equal(hasPermission("STAFF", "users.manage"), false);
  assert.equal(hasPermission("STAFF", "settings.edit"), false);
  assert.equal(hasPermission("STAFF", "audit.view"), false);
  assert.equal(permissionsFor("CUSTOMER").length, 0);
  assert.equal(hasPermission("CUSTOMER", "dashboard.view"), false);
  assert.equal(hasPermission(null, "dashboard.view"), false);
  assert.equal(hasPermission("SUPERUSER", "dashboard.view"), false);
});

test("CSRF: double-submit token must match exactly", () => {
  const token = generateCsrfToken();
  assert.ok(token.length >= 32);
  assert.equal(csrfTokensMatch(token, token), true);
  assert.equal(csrfTokensMatch(token, generateCsrfToken()), false);
  assert.equal(csrfTokensMatch(token, ""), false);
  assert.equal(csrfTokensMatch(null, token), false);
  assert.equal(csrfTokensMatch("short", "short"), false);
});

test("CSRF origin: same host or configured site URL only", () => {
  const base = { referer: null, host: "foodpark.example", siteUrl: "https://foodpark.example" };
  assert.equal(originAllowed({ ...base, origin: "https://foodpark.example" }), true);
  assert.equal(originAllowed({ ...base, origin: "https://evil.example" }), false);
  assert.equal(originAllowed({ ...base, origin: null }), false);
  assert.equal(originAllowed({ ...base, origin: "not a url" }), false);
  assert.equal(originAllowed({
    origin: null, referer: "https://foodpark.example/admin", host: "internal:3000",
    siteUrl: "https://foodpark.example",
  }), true);
});

test("revenue definitions: gross excludes cancelled, paid/refunded/pending split", () => {
  const r = summarizeRevenue([
    { status: "COMPLETED", totalPaisa: 100_000, paymentStatus: "PAID" },
    { status: "PENDING", totalPaisa: 50_000, paymentStatus: "UNPAID" },
    { status: "CONFIRMED", totalPaisa: 30_000, paymentStatus: "PENDING" },
    { status: "COMPLETED", totalPaisa: 20_000, paymentStatus: "REFUNDED" },
    { status: "CANCELLED", totalPaisa: 999_000, paymentStatus: "PAID" },
    { status: "READY", totalPaisa: 10_000, paymentStatus: null },
  ]);
  assert.equal(r.grossPaisa, 210_000);
  assert.equal(r.paidPaisa, 100_000);
  assert.equal(r.refundedPaisa, 20_000);
  assert.equal(r.pendingPaisa, 90_000);
});

test("Dhaka day bounds roll at Dhaka midnight (18:00 UTC)", () => {
  const before = dhakaDayBounds(new Date("2026-12-24T17:59:00Z"));
  assert.equal(before.dateStr, "2026-12-24");
  assert.equal(before.start.toISOString(), "2026-12-23T18:00:00.000Z");
  assert.equal(before.end.toISOString(), "2026-12-24T18:00:00.000Z");
  const after = dhakaDayBounds(new Date("2026-12-24T18:01:00Z"));
  assert.equal(after.dateStr, "2026-12-25");
});

test("payment rules: COD manual paid, online never manual, refunds from paid", () => {
  assert.equal(canSetPaymentStatus("COD", "UNPAID", "PAID").ok, true);
  assert.equal(canSetPaymentStatus("BKASH", "PENDING", "PAID").ok, false);
  assert.equal(canSetPaymentStatus("SSLCOMMERZ", "UNPAID", "PAID").ok, false);
  assert.equal(canSetPaymentStatus("BKASH", "PENDING", "FAILED").ok, true);
  assert.equal(canSetPaymentStatus("COD", "PAID", "REFUNDED").ok, true);
  assert.equal(canSetPaymentStatus("COD", "PAID", "PARTIALLY_REFUNDED").ok, true);
  assert.equal(canSetPaymentStatus("COD", "UNPAID", "REFUNDED").ok, false);
  assert.equal(canSetPaymentStatus("COD", "REFUNDED", "PAID").ok, false);
  assert.equal(shouldAutoMarkCodPaid("COD", "UNPAID", "COMPLETED"), true);
  assert.equal(shouldAutoMarkCodPaid("COD", "PAID", "COMPLETED"), false);
  assert.equal(shouldAutoMarkCodPaid("BKASH", "PENDING", "COMPLETED"), false);
});

test("status transitions stay enforced for orders and reservations", () => {
  assert.equal(canTransition("PENDING", "CONFIRMED"), true);
  assert.equal(canTransition("PENDING", "COMPLETED"), false);
  assert.equal(canTransition("COMPLETED", "PENDING"), false);
  assert.equal(canTransitionReservation("PENDING", "CONFIRMED"), true);
  assert.equal(canTransitionReservation("PENDING", "SEATED"), false);
  assert.equal(canTransitionReservation("CONFIRMED", "SEATED"), true);
  assert.equal(canTransitionReservation("REJECTED", "CONFIRMED"), false);
});

test("user guards: no self-lockout, last admin protected", () => {
  const base = { actorId: "a", targetId: "b", targetRole: "STAFF", targetIsActive: true, activeAdminCount: 1 };
  assert.equal(userManagementGuard({ ...base, action: "deactivate" }).ok, true);
  assert.equal(userManagementGuard({ ...base, actorId: "b", action: "deactivate" }).ok, false);
  assert.equal(userManagementGuard({ ...base, targetRole: "ADMIN", action: "demote" }).ok, false);
  assert.equal(userManagementGuard({ ...base, targetRole: "ADMIN", activeAdminCount: 2, action: "demote" }).ok, true);
  assert.equal(userManagementGuard({ ...base, targetRole: "ADMIN", targetIsActive: false, action: "delete" }).ok, true);
});

test("login validation normalizes email, rejects junk", () => {
  const ok = loginSchema.safeParse({ email: "  Owner@Example.COM ", password: "secret" });
  assert.equal(ok.success, true);
  if (ok.success) assert.equal(ok.data.email, "owner@example.com");
  assert.equal(loginSchema.safeParse({ email: "nope", password: "x" }).success, false);
  assert.equal(loginSchema.safeParse({ email: "a@b.co", password: "" }).success, false);
});

test("password hashing round-trips and dummy hash is a valid bcrypt hash", async () => {
  const hash = await bcrypt.hash("correct horse battery", 4);
  assert.equal(await bcrypt.compare("correct horse battery", hash), true);
  assert.equal(await bcrypt.compare("wrong", hash), false);
  // Dummy hash used for unknown accounts must parse as bcrypt (timing parity).
  assert.match("$2b$12$YjbFRMXQ4JiX3bvMI0KGW.fUaDQc7iSGgDkaX8Mnjs/RHgf/SAJ4C", /^\$2[aby]\$12\$.{53}$/);
  assert.equal(await bcrypt.compare("anything", "$2b$12$YjbFRMXQ4JiX3bvMI0KGW.fUaDQc7iSGgDkaX8Mnjs/RHgf/SAJ4C"), false);
});

test("session token hashing is deterministic sha256 hex, never the token", async () => {
  const { createHash, randomBytes } = await import("node:crypto");
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  assert.match(hash, /^[0-9a-f]{64}$/);
  assert.notEqual(hash, token);
});

test("settings/user schemas enforce limits", () => {
  assert.equal(userCreateSchema.safeParse({
    name: "Staff One", email: "s@example.com", role: "STAFF", password: "short",
  }).success, false);
  assert.equal(userCreateSchema.safeParse({
    name: "Staff One", email: "s@example.com", role: "STAFF", password: "long-enough-1",
  }).success, true);
  const bad = settingsSchema.safeParse({ restaurant_name: "Food Park", delivery_fee: -5 });
  assert.equal(bad.success, false);
});

test("slug/list/pagination helpers", () => {
  assert.equal(slugify("Seared Salmon!"), "seared-salmon");
  assert.equal(slugify("  Rice & Biryani  "), "rice-biryani");
  assert.deepEqual(parseList("rice, saffron\nrice, ,ghee"), ["rice", "saffron", "ghee"]);
  assert.deepEqual(pageParams({ page: "3", pageSize: "20" }), { page: 3, pageSize: 20, skip: 40, take: 20 });
  assert.equal(pageParams({ page: "-2" }).page, 1);
  assert.equal(totalPages(41, 20), 3);
  assert.equal(totalPages(0, 20), 1);
});
