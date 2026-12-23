import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is required");
  }

  // Vercel may run several function instances at once. Keep each instance's
  // pg pool small so concurrent dashboard requests do not exhaust Supabase
  // connections; the pooler can multiplex these connections upstream.
  const adapter = new PrismaPg({
    connectionString,
    // Workers must not reuse a pg pool across requests. Keep this connection
    // single-use; Cloudflare Hyperdrive is recommended for production pooling.
    max: 1,
    maxUses: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 10_000,
  });

  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
