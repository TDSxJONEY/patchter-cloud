/**
 * Prisma client singleton with the Neon serverless driver adapter.
 *
 * Prisma 7 requires a driver adapter at runtime (no Rust query engine); the
 * Neon adapter speaks Postgres over WebSockets, which is what works inside
 * Vercel's serverless functions against Neon's pooled endpoint.
 */

import { PrismaNeon } from "@prisma/adapter-neon";
// Prisma 7's new generator emits no index barrel — client.ts is the entry.
import { PrismaClient } from "@/generated/prisma/client";
import { requireEnv } from "./env";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const adapter = new PrismaNeon({ connectionString: requireEnv("DATABASE_URL") });
  return new PrismaClient({ adapter });
}

export const prisma: PrismaClient = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma; // survive dev hot-reload without exhausting connections
}