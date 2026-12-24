// Bootstrap the FIRST admin. Run locally with env set by the user —
// credentials never go in chat or code:
//   ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="…" ADMIN_NAME="Owner" \
//     npm run admin:create
// Refuses when an admin already exists, unless --force is passed
// (creates/resets that email as ADMIN; use only for lockout recovery).
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";

const force = process.argv.includes("--force");
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const name = process.env.ADMIN_NAME?.trim() || "Food Park Admin";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Fill .env.local yourself (never send secrets in chat), run db:deploy + db:seed, then re-run.");
  process.exit(1);
}
if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Set ADMIN_EMAIL to a valid email address.");
  process.exit(1);
}
if (!password || password.length < 10) {
  console.error("Set ADMIN_PASSWORD to at least 10 characters.");
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const role = await prisma.role.upsert({
    where: { name: "ADMIN" }, update: {}, create: { name: "ADMIN" },
  });
  const existingAdmins = await prisma.user.count({ where: { roleId: role.id } });
  if (existingAdmins > 0 && !force) {
    console.error(
      `An admin already exists (${existingAdmins}). Refusing to create another. ` +
      "Add admins from /admin/users, or re-run with --force only for lockout recovery.",
    );
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(password!, 12);
  const user = await prisma.user.upsert({
    where: { email: email! },
    update: { name, passwordHash, roleId: role.id, isActive: true },
    create: { name, email: email!, passwordHash, roleId: role.id },
  });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await prisma.auditLog.create({
    data: {
      userId: user.id, action: force ? "admin.bootstrap_force" : "admin.bootstrap",
      entity: "User", entityId: user.id, metadata: { email: user.email },
    },
  });
  console.log(`Admin ready: ${user.email}. Sign in at /admin/login.`);
}
main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); })
  .finally(() => prisma.$disconnect());
