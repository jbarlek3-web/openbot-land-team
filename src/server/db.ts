import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@prisma/client";
import type { D1Database } from "@cloudflare/workers-types";

declare global {
  interface CloudflareEnv {
    DB?: D1Database;
  }
}

/**
 * Database access.
 *
 * Production (Cloudflare Workers via OpenNext): every access builds a fresh
 * Prisma client bound to the request's D1 binding. A global client must not
 * be reused across requests in Workers, so `db` is a proxy that resolves a
 * per-access client; a single call such as `db.$transaction(...)` or
 * `db.lead.upsert(...)` runs entirely on that one client.
 *
 * Local development, tests, and scripts: no D1 binding is used and the
 * shared SQLite client below (DATABASE_URL) is returned, exactly as before.
 * The NODE_ENV check keeps `next dev` on the local SQLite file even though
 * initOpenNextCloudflareForDev exposes a local D1 binding there.
 */

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function localClient(): PrismaClient {
  globalForPrisma.prisma ??= new PrismaClient({
    log: process.env.NODE_ENV === "production" ? ["error"] : ["warn", "error"],
  });
  return globalForPrisma.prisma;
}

function d1Binding(): D1Database | undefined {
  if (process.env.NODE_ENV !== "production") return undefined;
  try {
    return getCloudflareContext().env.DB;
  } catch {
    // Not running inside a Worker request (build, scripts, plain Node).
    return undefined;
  }
}

/** A Prisma client for the current request (D1 on Workers, SQLite locally). */
export function getDb(): PrismaClient {
  const binding = d1Binding();
  if (binding) {
    return new PrismaClient({
      adapter: new PrismaD1(binding),
      log: ["error"],
    });
  }
  return localClient();
}

export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getDb();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
  has(_target, prop) {
    return Reflect.has(getDb(), prop);
  },
  ownKeys() {
    return Reflect.ownKeys(getDb());
  },
  getOwnPropertyDescriptor(_target, prop) {
    const descriptor = Reflect.getOwnPropertyDescriptor(getDb(), prop);
    return descriptor ? { ...descriptor, configurable: true } : undefined;
  },
});

export type Db = PrismaClient;
