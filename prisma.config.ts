import { defineConfig } from "prisma/config";

// DIRECT_URL is required for migrations/seed against a real database.
// The placeholder lets `prisma generate` (build/postinstall) run on CI/Vercel
// before the database is connected; it never connects anywhere.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: {
    url:
      process.env.DIRECT_URL ??
      "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
