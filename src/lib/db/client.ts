import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const isDatabaseConfigured = () => Boolean(process.env.DATABASE_URL);
export function getDb() {
  if (!isDatabaseConfigured()) throw new Error("DATABASE_URL is not configured");
  globalForPrisma.prisma ??= new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  return globalForPrisma.prisma;
}
