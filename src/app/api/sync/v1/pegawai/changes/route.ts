import { NextRequest } from "next/server";
import { prisma } from "@/infrastructure/database/prisma/client";
import { requireApiClient } from "@/infrastructure/auth/api-client.middleware";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { ok } from "@/interface-adapters/http/api-response";
import { parseSyncCursor } from "@/core/services/pegawai-change-log";

const DEFAULT_LIMIT = 500;
const MAX_LIMIT = 1000;

/**
 * GET /api/sync/v1/pegawai/changes?since=<cursor>&limit=500
 *
 * Incremental sync: mengembalikan perubahan pegawai setelah cursor `since`,
 * terurut menaik. Konsumen menyimpan `nextCursor` dan memanggil ulang
 * sampai `hasMore` bernilai false.
 */
export async function GET(req: NextRequest) {
  return withErrorMapping(async () => {
  await requireApiClient(req, "pegawai:read");

  const { searchParams } = req.nextUrl;

  const since = parseSyncCursor(searchParams.get("since") ?? "0", "since");

  const rawLimit = Number(searchParams.get("limit") ?? DEFAULT_LIMIT);
  const limit = Number.isInteger(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), MAX_LIMIT)
    : DEFAULT_LIMIT;

  // Pengecualian sadar: read-projection change-log (cursor pagination),
  // bukan CRUD domain; query Prisma langsung dipertahankan di sini.
  const highWaterMark = await prisma.pegawaiChangeLog.findFirst({
    orderBy: { id: "desc" },
    select: { id: true },
  });
  if (since > (highWaterMark?.id ?? BigInt(0))) {
    throw new ValidationError(
      "Cursor since berada di depan high-water mark",
      { highWaterMark: (highWaterMark?.id ?? BigInt(0)).toString() },
    );
  }

  const rows = await prisma.pegawaiChangeLog.findMany({
    where: { id: { gt: since } },
    orderBy: { id: "asc" },
    take: limit + 1,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = page.length > 0 ? page[page.length - 1].id : since;

  return ok(
    page.map((row) => ({
      cursor: row.id.toString(),
      action: row.action,
      source: row.source,
      occurredAt: row.occurredAt.toISOString(),
      pegawai: row.payload,
    })),
    {
      nextCursor: nextCursor.toString(),
      hasMore,
    },
  );
  });
}
