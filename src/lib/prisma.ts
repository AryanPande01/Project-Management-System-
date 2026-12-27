import { PrismaClient } from "@prisma/client";

/**
 * BigInt values (e.g. `Repository.githubId`) are not JSON-serializable by
 * default, so any API response that includes one would throw
 * "Do not know how to serialize a BigInt" and surface to the user as a 500.
 * Teaching BigInt to serialize as a string (once, here — this module is imported
 * by every route) makes every response safe without per-route special-casing.
 */
(BigInt.prototype as unknown as { toJSON: () => string }).toJSON = function () {
  return this.toString();
};

/**
 * Prisma client singleton.
 *
 * In development, Next.js hot-reloads modules which would otherwise create a
 * new PrismaClient (and a new DB connection pool) on every reload, exhausting
 * connections. We cache the instance on the global object to avoid that.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
