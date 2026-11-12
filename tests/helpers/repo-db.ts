/**
 * Klien Prisma untuk test repo di lane integration. Repo menerima `PrismaClient`
 * lewat konstruktor, jadi test membuat klien sendiri ke DB uji run ini dan
 * menginstansiasi repo langsung (tanpa route atau composition).
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { safeTestDatabaseUrl } from "./menara-test-db";

/** URL DB run ini, atau `null` bila bukan lane integration (suite harus skip). */
export const databaseUrlUji = safeTestDatabaseUrl();

export function bukaPrismaUji(): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrlUji! }) });
}
