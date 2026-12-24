import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

declare global {
  interface CloudflareEnv {
    HYPERDRIVE?: { readonly connectionString: string };
  }
}

type RequestContext = object;

const clientsByRequest = new WeakMap<RequestContext, PrismaClient>();
let localClient: PrismaClient | undefined;

function createPrismaClient(connectionString: string) {
  const adapter = new PrismaPg({
    connectionString,
    // Hyperdrive owns the upstream pool. This client is scoped to one Worker
    // request so a pg promise is never resumed in a later request context.
    max: 1,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 10_000,
  });

  return new PrismaClient({ adapter });
}

function getClient() {
  try {
    const cloudflareContext = getCloudflareContext();
    const requestContext = cloudflareContext.ctx as unknown as RequestContext;
    const existing = clientsByRequest.get(requestContext);
    if (existing) return existing;

    const connectionString = cloudflareContext.env.HYPERDRIVE?.connectionString;
    if (!connectionString) {
      if (process.env.NODE_ENV !== "production") {
        const localConnectionString = process.env.DATABASE_URL;
        if (!localConnectionString) {
          throw new Error("DATABASE_URL is required");
        }
        localClient ??= createPrismaClient(localConnectionString);
        return localClient;
      }
      throw new Error("HYPERDRIVE binding is missing connectionString");
    }

    const client = createPrismaClient(connectionString);
    clientsByRequest.set(requestContext, client);
    return client;
  } catch (error) {
    // Keep `next dev` without the Cloudflare adapter using DATABASE_URL.
    if (
      !(error instanceof Error) ||
      !error.message.includes("getCloudflareContext")
    ) {
      throw error;
    }

    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is required");
    }

    localClient ??= createPrismaClient(connectionString);
    return localClient;
  }
}

// Repositories import this proxy once; each operation resolves the Prisma
// client from the current Cloudflare request.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getClient() as unknown as Record<PropertyKey, unknown>;
    const value = client[property];

    if (typeof value === "function") {
      return (...args: unknown[]) =>
        (value as (...items: unknown[]) => unknown).apply(client, args);
    }

    if (value && typeof value === "object") {
      return new Proxy(value, {
        get(model, method) {
          const operation = (model as Record<PropertyKey, unknown>)[method];
          if (typeof operation !== "function") return operation;
          return (...args: unknown[]) => operation.apply(model, args);
        },
      });
    }

    return value;
  },
});
